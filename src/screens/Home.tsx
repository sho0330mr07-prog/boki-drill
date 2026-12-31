import { useMemo } from 'react';
import type { Store, Subject } from '../lib/types';
import { SUBJECTS } from '../lib/types';
import type { DrillPlan, Update } from '../App';
import { cardStates, sumMinutes, weakDrill } from '../lib/sched';
import { daysBetween, today } from '../lib/dates';
import { memoPlan } from '../lib/memory';
import { buildCourse, nextStep, STEP_LABEL, type CourseUnit, type StepKind } from '../lib/course';
import { isHot } from '../lib/examHistory';
import { planFor } from './Course';

export type HomePage = 'menu' | 'spare' | 'guide' | 'weak';

interface Props {
  store: Store;
  update: Update;
  onStart: (p: DrillPlan) => void;
  onPage: (p: HomePage) => void;
  onLearn: () => void;
  onMemo: () => void;
}

const STEP_SHORT: Record<StepKind, string> = { text: '解説', example: '設例', training: '小問', full: '本番', apply: '過去問', exam: '本試験' };
const ALL_STEPS: StepKind[] = ['text', 'example', 'training', 'full', 'apply', 'exam'];

/** ホーム：いまテキストのどこにいるか（コース地図）を主役にする */
export function Home({ store, update, onStart, onPage, onLearn, onMemo }: Props) {
  const setSubject = (subject: Subject) => update((s) => ({ ...s, settings: { ...s.settings, subject } }));
  const now = today();
  const left = daysBetween(now, store.settings.examDate);
  const subject = store.settings.subject;
  const isZaihyo = subject === '財務諸表論';
  const memo = useMemo(() => (isZaihyo && store.texts.length ? memoPlan(store, now) : undefined), [store, now, isZaihyo]);

  const tracks = useMemo(() => buildCourse(store), [store]);
  const next = nextStep(tracks);
  const nextPlan = next && planFor(next.unit, next.step);
  const units = tracks.find((t) => t.name === next?.unit.track)?.units ?? tracks[0]?.units ?? [];
  const at = Math.max(0, units.findIndex((u) => u.key === next?.unit.key));
  // 今の単元の前後だけを見せる（前2つ・後ろ3つ）
  const around = units.slice(Math.max(0, at - 2), at + 4);
  const doneUnits = units.filter((u) => u.done).length;

  // 復習日が来た問題（本番形式以外）
  const due = useMemo(
    () =>
      [...cardStates(store).values()]
        .filter((s) => s.due && s.due <= now && s.card.format !== 'full')
        .sort((a, b) => a.due!.localeCompare(b.due!))
        .map((s) => s.card),
    [store, now],
  );
  const weak = useMemo(() => weakDrill(store, 5, now), [store, now]);
  const weakTopics = new Set(weak.map((c) => c.topic)).size;
  const memoN = memo ? Math.min(20, memo.due.length + memo.fresh.length) : 0;

  const startDue = () => {
    const cards = due.slice(0, 10);
    if (cards.length) onStart({ title: '復習', cards, plannedMinutes: Math.max(1, sumMinutes(cards)) });
  };

  return (
    <main className="page has-tabs">
      <div className="between">
        <div className="seg" role="group" aria-label="科目" style={{ width: 168 }}>
          {SUBJECTS.map((s) => (
            <button key={s} aria-pressed={subject === s} onClick={() => setSubject(s)} style={{ minHeight: 34, fontSize: 14 }}>
              {s === '財務諸表論' ? '財表' : s}
            </button>
          ))}
        </div>
        <div className="sub" style={{ fontSize: 13 }}>
          本試験まで <b style={{ fontSize: 22, color: 'var(--ink)' }}>{left}</b>日
        </div>
      </div>

      <div className="pills">
        {isZaihyo && memo && (
          <button className="pill p-blue" onClick={onMemo}>
            <span className="l">暗記</span>
            <span className="v">{memoN ? `${memoN}枚` : memo.unread.length ? '次を読む' : '済'}</span>
          </button>
        )}
        <button className="pill p-orange" onClick={startDue} disabled={!due.length}>
          <span className="l">復習</span>
          <span className="v">{due.length ? `${due.length}問` : 'なし'}</span>
        </button>
        <button className="pill p-amber" onClick={() => onPage('weak')}>
          <span className="l">苦手</span>
          <span className="v">{weakTopics ? `${weakTopics}論点` : 'なし'}</span>
        </button>
        <button className="pill p-green" onClick={() => onPage('spare')}>
          <span className="l">すきま</span>
          <span className="v">5分〜</span>
        </button>
      </div>

      {next && nextPlan ? (
        <section className="here">
          <div className="k">いまここ ・ {next.unit.material || next.unit.track}</div>
          <h1>{unitName(next.unit)}</h1>
          <div className="steps" aria-hidden="true">
            {ALL_STEPS.map((k) => {
              const s = next.unit.steps.find((x) => x.kind === k);
              const state = !s ? 'none' : s.done ? 'done' : s === next.step ? 'now' : 'todo';
              return (
                <div key={k} className={`st ${state}`}>
                  <span />
                  {STEP_SHORT[k]}
                </div>
              );
            })}
          </div>
          <div className="nx">
            次は {STEP_LABEL[next.step.kind]}
            {nextPlan.lesson ? `「${nextPlan.lesson.topic}」` : ` ${next.step.doneCount}/${next.step.total}問`}
          </div>
          <button onClick={() => onStart(nextPlan)}>
            続きを始める ・ 約{nextPlan.cards.length ? sumMinutes(nextPlan.cards) : nextPlan.lesson?.minutes ?? 5}分
          </button>
        </section>
      ) : (
        <section className="here">
          <div className="k">いまここ</div>
          <h1>{units.length ? 'コースは全部終わりました' : '教材を取り込むと始まります'}</h1>
          <div className="nx">{units.length ? '復習と本試験で仕上げましょう。' : '設定からトレーニングのファイルを取り込んでください。'}</div>
        </section>
      )}

      {around.length > 0 && (
        <section className="route">
          <div className="between">
            <span className="rt">テキストの順番</span>
            <span className="sub small">
              {doneUnits}/{units.length}単元
            </span>
          </div>
          {around.map((u) => {
            const isNow = u.key === next?.unit.key;
            const hot = u.topics.some((t) => isHot(t, subject));
            return (
              <button key={u.key} className={`ru${isNow ? ' now' : ''}${u.done ? ' done' : ''}`} onClick={onLearn}>
                <span className="m" aria-hidden="true">
                  {u.done ? '✓' : u.round}
                </span>
                <span className="n">{unitName(u)}</span>
                <span className="sub small">{isNow ? 'いまここ' : u.allDone ? '完了' : u.done ? '演習・本試験が残り' : hot ? '本試験 頻出' : ''}</span>
              </button>
            );
          })}
          <button className="btn ghost small" onClick={onLearn} style={{ alignSelf: 'center' }}>
            すべての単元を見る
          </button>
        </section>
      )}

      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn ghost small" onClick={() => onPage('guide')}>
          進め方と解き方
        </button>
      </div>
    </main>
  );
}

/** 「第5回 有価証券」のように、回と主な論点で呼ぶ */
function unitName(u: CourseUnit): string {
  const base = u.name.startsWith('第') || u.name.startsWith('テーマ') ? u.name : `第${u.round}回 ${u.name}`;
  return u.topics[0] && !base.includes(u.topics[0]) ? `${base} ${u.topics[0]}${u.topics.length > 1 ? 'ほか' : ''}` : base;
}
