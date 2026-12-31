import type { Card, Lesson, Store } from './types';
import { cardStates } from './sched';
import { lessonFor } from './lessons';

// 「テキストの順に学ぶ」コース。
// 教材の回（トレーニングの回・ポイントチェックのテーマ）を1つの単元とし、
// ①テキストの解説 → ②設例 → ③トレーニング（小問）→ ④本番形式 → ⑤過去問・演習で確かめる、の順に進む。

export type StepKind = 'text' | 'example' | 'training' | 'full' | 'apply' | 'exam';

export const STEP_LABEL: Record<StepKind, string> = {
  text: 'テキストの解説を読む',
  example: '設例を解く',
  training: 'トレーニング（小問）',
  full: 'トレーニング（本番形式）',
  apply: '過去問・演習で確かめる',
  exam: '本試験で確かめる',
};

export const STEP_GUIDE_KEY: Record<StepKind, 'text' | 'example' | 'training' | 'apply'> = {
  text: 'text',
  example: 'example',
  training: 'training',
  full: 'training',
  apply: 'apply',
  exam: 'apply',
};

export interface CourseStep {
  kind: StepKind;
  total: number;
  doneCount: number;
  done: boolean;
  lessons: Lesson[];
  cards: Card[];
  /** まだ解いていない（または解説をまだ読んでいない）もの */
  todoCards: Card[];
  todoLessons: Lesson[];
}

export interface CourseUnit {
  key: string;
  track: string;
  material: string;
  round: number;
  name: string;
  topics: string[];
  steps: CourseStep[];
  /** 解説・設例・トレーニング（小問・本番形式）が終わった。ここまでで次の単元へ進む */
  done: boolean;
  /** 過去問・演習と本試験まで全部終わった */
  allDone: boolean;
}

/** 次へ進むのに必要な段階。過去問・演習と本試験は、あとからでも解ける */
export const CORE_STEPS: StepKind[] = ['text', 'example', 'training', 'full'];
const isCore = (s: CourseStep) => CORE_STEPS.includes(s.kind);

export interface CourseTrack {
  name: string;
  units: CourseUnit[];
}

/** 教材の流れの柱になる教材か。トレーニングは「計算」、ポイントチェックは「理論」 */
function trackOf(c: Card): string | null {
  const m = c.material ?? '';
  if (!c.round) return null;
  if (m.includes('ポイントチェック')) return null; // 理論は「理論暗記」で扱う
  if (m.includes('トレーニング') && !m.includes('過去問')) return '計算';
  return null;
}

/** 本試験（国税庁の問題）のカードか */
export const isExamCard = (c: Card) => (c.material ?? '').includes('本試験');

export const textKey = (topic: string) => `text:${topic}`;

export function buildCourse(store: Store): CourseTrack[] {
  const states = cardStates(store);
  const tried = (c: Card) => !!states.get(c.id)?.last;
  const subject = store.settings.subject;
  const order = new Map(store.cards.map((c, i) => [c.id, i]));

  const units = new Map<string, { track: string; material: string; round: number; name: string; cards: Card[] }>();
  for (const c of store.cards) {
    const track = trackOf(c);
    if (!track) continue;
    const key = `${c.material}|${c.round}`;
    let u = units.get(key);
    if (!u) {
      u = { track, material: c.material ?? '', round: c.round!, name: c.unitName ?? `第${c.round}回`, cards: [] };
      units.set(key, u);
    }
    u.cards.push(c);
  }
  const backbone = new Set([...units.values()].flatMap((u) => u.cards.map((c) => c.id)));
  const others = store.cards.filter((c) => !backbone.has(c.id));

  const out = new Map<string, CourseUnit[]>();
  for (const [key, u] of [...units.entries()].sort((a, b) => a[1].material.localeCompare(b[1].material) || a[1].round - b[1].round)) {
    const topics = [...new Set(u.cards.map((c) => c.topic))];
    const lessons = [...new Set(topics.map((t) => lessonFor(t, subject)).filter((l): l is Lesson => !!l))];
    const lessonTopics = new Set(lessons.map((l) => l.topic));
    const small = u.cards.filter((c) => c.format !== 'full');
    const full = u.cards.filter((c) => c.format === 'full');
    // 他の教材（過去問・演習・ミニテスト）から、同じ論点の問題
    const related = others
      .filter((c) => topics.includes(c.topic) || lessonTopics.has(lessonFor(c.topic, subject)?.topic ?? ''))
      .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    // 本試験（国税庁の問題）は最後の段階に分ける。問ごとのカードを優先し、新しい回から
    const isExam = (c: Card) => isExamCard(c);
    const apply = related.filter((c) => !isExam(c));
    // 大問まるごとのカードは、問ごとのカードがあればそちらを使う。総合問題（第三問）は出題傾向の画面から解く
    const examAll = store.cards.filter(isExam);
    const split = (c: Card) => examAll.some((x) => x.round === c.round && x.subject === c.subject && x.source?.problem?.startsWith(`${c.source?.problem} `));
    const exam = related
      .filter((c) => isExam(c) && !c.source?.problem?.includes('第三問') && !(c.source?.part === '本番形式' && split(c)))
      .sort((a, b) => (b.round ?? 0) - (a.round ?? 0));

    const textRead = (l: Lesson) => !!store.lessonsRead[textKey(l.topic)] || !!store.lessonsRead[l.topic];
    const exDone = (l: Lesson) => !!store.lessonsRead[l.topic];
    const exLessons = lessons.filter((l) => l.examples.length > 0);

    const cardStep = (kind: StepKind, cards: Card[]): CourseStep => {
      const todo = cards.filter((c) => !tried(c));
      return { kind, total: cards.length, doneCount: cards.length - todo.length, done: todo.length === 0, lessons: [], cards, todoCards: todo, todoLessons: [] };
    };
    const lessonStep = (kind: StepKind, ls: Lesson[], isDone: (l: Lesson) => boolean): CourseStep => {
      const todo = ls.filter((l) => !isDone(l));
      return { kind, total: ls.length, doneCount: ls.length - todo.length, done: todo.length === 0, lessons: ls, cards: [], todoCards: [], todoLessons: todo };
    };

    const steps = [
      lessonStep('text', lessons, textRead),
      lessonStep('example', exLessons, exDone),
      cardStep('training', small),
      cardStep('full', full),
      cardStep('apply', apply),
      cardStep('exam', exam),
    ].filter((s) => s.total > 0);

    const unit: CourseUnit = {
      key,
      track: u.track,
      material: u.material,
      round: u.round,
      name: u.name,
      topics,
      steps,
      done: steps.filter(isCore).every((s) => s.done),
      allDone: steps.every((s) => s.done),
    };
    const list = out.get(u.track) ?? [];
    list.push(unit);
    out.set(u.track, list);
  }
  return ['計算', '理論'].filter((t) => out.has(t)).map((name) => ({ name, units: out.get(name)! }));
}

/** 次に進めるところ。解説・設例・トレーニングが終わっていない最初の単元へ。
 *  全単元で終わったら、残っている過去問・演習と本試験を前から */
export function nextStep(tracks: CourseTrack[], track?: string): { unit: CourseUnit; step: CourseStep } | undefined {
  const list = tracks.filter((t) => !track || t.name === track);
  for (const t of list)
    for (const unit of t.units) {
      const step = unit.steps.find((s) => isCore(s) && !s.done);
      if (step) return { unit, step };
    }
  for (const t of list)
    for (const unit of t.units) {
      const step = unit.steps.find((s) => !s.done);
      if (step) return { unit, step };
    }
  return undefined;
}

export function unitTitle(u: CourseUnit): string {
  return u.name.startsWith('第') || u.name.startsWith('テーマ') ? u.name : `第${u.round}回 ${u.name}`;
}

/** 1回に解く問題の数（途中でやめても記録が残るよう、少しずつ） */
export const CHUNK = 10;
