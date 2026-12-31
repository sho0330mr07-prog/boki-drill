import { isHot } from './examHistory';
import type { Attempt, Card, Store, TheoryText } from './types';
import { addDays, dayOf, daysBetween, today } from './dates';

// 暗記の記憶モデル（FSRS-4.5 の式を簡略化して使う）。
// 1枚ごとに「記憶の安定度 S（日）」と「難しさ D（1〜10）」を持ち、
// 経過日数 t のときに思い出せる確率 R = (1 + F·t/S)^-0.5 で忘れ方を表す。
// R が目標（重要度ごと）まで下がる日を次の復習日にする。
// 出典：open-spaced-repetition / FSRS（https://github.com/open-spaced-repetition/fsrs4anki）

const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81;

export type Grade = 1 | 2 | 3 | 4;
export const GRADE_LABEL: Record<Grade, string> = { 1: '忘れた', 2: 'あやふや', 3: '思い出せた', 4: '楽勝' };

export interface Memory {
  /** 安定度（日）。思い出せる確率が90%に下がるまでのおおよその日数 */
  s: number;
  d: number;
  last: string; // 最後に評価した日（YYYY-MM-DD）
  reps: number;
  lapses: number;
}

const clampD = (d: number) => Math.min(10, Math.max(1, d));
const d0 = (g: Grade) => clampD(W[4] - (g - 3) * W[5]);

export function retrievability(m: Memory, on: string): number {
  const t = Math.max(0, daysBetween(m.last, on));
  return Math.pow(1 + (FACTOR * t) / m.s, DECAY);
}

export function step(m: Memory | undefined, g: Grade, on: string): Memory {
  if (!m) return { s: W[g - 1], d: d0(g), last: on, reps: 1, lapses: g === 1 ? 1 : 0 };
  const r = retrievability(m, on);
  const d = clampD(W[7] * d0(3) + (1 - W[7]) * (m.d - W[6] * (g - 3)));
  let s: number;
  if (g === 1) {
    s = W[11] * Math.pow(m.d, -W[12]) * (Math.pow(m.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
    s = Math.min(s, m.s);
  } else {
    const hard = g === 2 ? W[15] : 1;
    const easy = g === 4 ? W[16] : 1;
    s = m.s * (Math.exp(W[8]) * (11 - m.d) * Math.pow(m.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
  }
  return { s: Math.max(0.1, s), d, last: on, reps: m.reps + 1, lapses: m.lapses + (g === 1 ? 1 : 0) };
}

export function gradeOf(a: Attempt): Grade {
  if (a.grade) return a.grade;
  return a.result === 'ok' ? 3 : a.result === 'partial' ? 2 : 1;
}

/** 同じ日に何度解いても、記憶の更新に使うのはその日の最初の評価（本当に思い出せたかのテスト）だけ */
export function memories(store: Store): Map<string, Memory> {
  const byCard = new Map<string, Attempt[]>();
  for (const a of store.attempts) {
    const l = byCard.get(a.cardId) ?? [];
    l.push(a);
    byCard.set(a.cardId, l);
  }
  const out = new Map<string, Memory>();
  for (const [id, list] of byCard) {
    list.sort((x, y) => x.at.localeCompare(y.at));
    let m: Memory | undefined;
    let lastDay = '';
    for (const a of list) {
      const day = dayOf(a.at);
      if (day === lastDay) continue;
      lastDay = day;
      m = step(m, gradeOf(a), day);
    }
    if (m) out.set(id, m);
  }
  return out;
}

/** 重要度ごとの目標（思い出せる確率）。試験の30日前からは引き上げる */
export function targetRetention(imp: Card['imp'], on: string, exam: string, hot = false): number {
  // 本試験の頻出テーマは、少し高い記憶率を目標にする（復習の間隔が短くなる）
  const base = (imp === 'A' ? 0.92 : imp === 'C' ? 0.82 : 0.88) + (hot ? 0.02 : 0);
  return Math.min(0.95, daysBetween(on, exam) <= 30 ? base + 0.03 : base);
}

export function intervalDays(s: number, r: number): number {
  return Math.max(1, Math.round((s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1)));
}

/** 次の復習日。試験日を越える場合は、試験の3日前に最後の確認を入れる */
export function dueDate(m: Memory, imp: Card['imp'], exam: string, hot = false): string {
  const due = addDays(m.last, intervalDays(m.s, targetRetention(imp, m.last, exam, hot)));
  const lastCheck = addDays(exam, -3);
  if (due > lastCheck && m.last < lastCheck) return lastCheck;
  return due;
}

/** 評価ボタンの下に出す「次は◯日後」 */
export function preview(m: Memory | undefined, imp: Card['imp'], exam: string, on: string = today(), hot = false): Record<Grade, string> {
  const out = {} as Record<Grade, string>;
  for (const g of [1, 2, 3, 4] as Grade[]) {
    if (g === 1) {
      out[g] = 'もう一度';
      continue;
    }
    const n = step(m, g, on);
    const days = daysBetween(on, dueDate(n, imp, exam, hot));
    out[g] = days >= 60 ? `${Math.round(days / 30)}か月後` : `${days}日後`;
  }
  return out;
}

// ---- 暗記の対象と、今日やること ----

export const isMemoCard = (c: Card) =>
  c.subject === '財務諸表論' && (c.format === 'recall' || (c.material ?? '').includes('ポイントチェック'));

/** ポイントチェックのカードを、ページ番号から理論テキストの項目に結びつける */
export function textOf(c: Card, texts: TheoryText[]): TheoryText | undefined {
  if (c.textId) return texts.find((t) => t.id === c.textId);
  const p = Number(c.source?.pages?.match(/P(\d+)/)?.[1]);
  if (!p) return undefined;
  return texts.find((t) => t.theme === c.round && p >= t.pages[0] && p <= t.pages[1]) ?? texts.find((t) => p >= t.pages[0] && p <= t.pages[1]);
}

/** 理論テキストの項目が、本試験の頻出テーマに入っているか */
export const hotText = (t?: TheoryText) => !!t && isHot(t.themeTitle, '財務諸表論');

export const readKey = (textId: string) => `tt:${textId}`;

export type Level = 'new' | 'learning' | 'young' | 'mature';
export function levelOf(m: Memory | undefined): Level {
  if (!m) return 'new';
  if (m.s < 3) return 'learning';
  if (m.s < 21) return 'young';
  return 'mature';
}
export const LEVEL_LABEL: Record<Level, string> = { new: '未学習', learning: '覚えはじめ', young: '定着中', mature: '定着' };

export interface MemoItem {
  card: Card;
  text?: TheoryText;
  mem?: Memory;
  due?: string;
  r?: number;
}

export interface MemoPlan {
  items: MemoItem[];
  /** 復習日が来ているもの（思い出せる確率が低い順） */
  due: MemoItem[];
  /** 読み終えた項目の、まだ一度も解いていないもの（テキストの順） */
  fresh: MemoItem[];
  /** まだ読んでいない項目（テキストの順） */
  unread: TheoryText[];
  /** 今日読むとよい項目の数（試験の45日前までに全項目を読み終えるペース） */
  readPerDay: number;
  counts: Record<Level, number>;
}

export function memoPlan(store: Store, now: string = today()): MemoPlan {
  const exam = store.settings.examDate;
  const mems = memories(store);
  const texts = [...store.texts].sort((a, b) => a.theme - b.theme || a.sub.localeCompare(b.sub, 'ja', { numeric: true }) || a.no - b.no);
  const order = new Map(texts.map((t, i) => [t.id, i]));
  const items: MemoItem[] = store.cards.filter(isMemoCard).map((card) => {
    const text = textOf(card, store.texts);
    const mem = mems.get(card.id);
    const imp = card.imp ?? text?.imp;
    const due = mem ? dueDate(mem, imp, exam, hotText(text)) : undefined;
    return { card: imp && !card.imp ? { ...card, imp } : card, text, mem, due, r: mem ? retrievability(mem, now) : undefined };
  });
  const isRead = (t?: TheoryText) => !t || !!store.lessonsRead[readKey(t.id)];
  // テキストの順。同じ項目の中では、要点（recall）→穴埋め→記述→○×
  const fmtRank: Record<string, number> = { recall: 0, blank: 1, essay: 2, choice: 3 };
  const pos = (i: MemoItem) => (i.text ? order.get(i.text.id)! : 9999) * 10 + (fmtRank[i.card.format] ?? 5);

  const due = items.filter((i) => i.due && i.due <= now).sort((a, b) => a.r! - b.r!);
  const fresh = items.filter((i) => !i.mem && isRead(i.text) && i.text).sort((a, b) => pos(a) - pos(b));
  const unread = texts.filter((t) => !store.lessonsRead[readKey(t.id)]);
  const learnBy = addDays(exam, -45);
  const days = Math.max(1, daysBetween(now, learnBy));
  const counts: Record<Level, number> = { new: 0, learning: 0, young: 0, mature: 0 };
  for (const i of items) counts[levelOf(i.mem)]++;
  return { items, due, fresh, unread, readPerDay: Math.max(1, Math.ceil(unread.length / days)), counts };
}

/** 今日のセッション：復習を先に、新しいものを後に。テーマが偏らないよう混ぜる */
export function sessionQueue(plan: MemoPlan, size = 20, newMax = 10): MemoItem[] {
  const rev = interleave(plan.due).slice(0, size);
  const fresh = plan.fresh.slice(0, Math.min(newMax, Math.max(0, size - rev.length) || 0));
  return [...rev, ...fresh];
}

/** 同じテーマが続かないように並べ替える（交互学習） */
function interleave(list: MemoItem[]): MemoItem[] {
  const out: MemoItem[] = [];
  const rest = [...list];
  while (rest.length) {
    const prev = out[out.length - 1]?.text?.theme;
    const i = rest.findIndex((x) => x.text?.theme !== prev);
    out.push(rest.splice(i >= 0 ? i : 0, 1)[0]);
  }
  return out;
}
