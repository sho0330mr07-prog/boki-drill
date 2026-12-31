import type { Attempt, Card, Lesson, Result, StuckReason, Store } from './types';
import { lessonFor, lessonRead } from './lessons';
import { RESULT_LABEL, STUCK_LABEL } from './types';
import { addDays, dayOf, daysBetween, formatMD, today } from './dates';

// ---- 1枚ごとの状態 ----

export interface CardState {
  card: Card;
  attempts: Attempt[]; // 古い順
  last?: Attempt;
  /** 連続で「できた」の回数 */
  okStreak: number;
  /** 次の復習日。未着手は undefined */
  due?: string;
}

const OK_INTERVALS = [7, 14, 30, 60];

export function nextInterval(result: Result, okStreak: number): number {
  if (result === 'miss') return 1;
  if (result === 'partial') return 3;
  return OK_INTERVALS[Math.min(Math.max(okStreak - 1, 0), OK_INTERVALS.length - 1)];
}

export function cardStates(store: Store): Map<string, CardState> {
  const byCard = new Map<string, Attempt[]>();
  for (const a of [...store.attempts].sort((x, y) => x.at.localeCompare(y.at))) {
    const list = byCard.get(a.cardId) ?? [];
    list.push(a);
    byCard.set(a.cardId, list);
  }
  const out = new Map<string, CardState>();
  for (const card of store.cards) {
    const attempts = byCard.get(card.id) ?? [];
    let okStreak = 0;
    for (let i = attempts.length - 1; i >= 0 && attempts[i].result === 'ok'; i--) okStreak++;
    const last = attempts[attempts.length - 1];
    const due = last ? addDays(dayOf(last.at), nextInterval(last.result, okStreak)) : undefined;
    out.set(card.id, { card, attempts, last, okStreak, due });
  }
  return out;
}

// ---- 論点ごとの成績 ----

export interface TopicStat {
  topic: string;
  total: number;
  ok: number;
  partial: number;
  miss: number;
  rate: number; // 正答率（％）。できた=1、惜しい=0.5
  stuck: Partial<Record<StuckReason, number>>;
  lastResult?: Result;
  cardCount: number;
  triedCards: number;
}

export function topicStats(store: Store, sinceDays = 30, now: string = today()): TopicStat[] {
  const since = addDays(now, -sinceDays);
  const cards = new Map(store.cards.map((c) => [c.id, c]));
  const m = new Map<string, TopicStat>();
  const ensure = (topic: string) => {
    let s = m.get(topic);
    if (!s) {
      s = { topic, total: 0, ok: 0, partial: 0, miss: 0, rate: 0, stuck: {}, cardCount: 0, triedCards: 0 };
      m.set(topic, s);
    }
    return s;
  };
  for (const c of store.cards) ensure(c.topic).cardCount++;
  const tried = new Set<string>();
  for (const a of [...store.attempts].sort((x, y) => x.at.localeCompare(y.at))) {
    const c = cards.get(a.cardId);
    if (!c) continue;
    if (!tried.has(c.id)) {
      tried.add(c.id);
      ensure(c.topic).triedCards++;
    }
    if (dayOf(a.at) < since) continue;
    const s = ensure(c.topic);
    s.total++;
    s[a.result]++;
    s.lastResult = a.result;
    if (a.result !== 'ok' && a.stuck !== 'none') s.stuck[a.stuck] = (s.stuck[a.stuck] ?? 0) + 1;
  }
  for (const s of m.values()) s.rate = s.total ? Math.round(((s.ok + s.partial * 0.5) / s.total) * 100) : 0;
  return [...m.values()];
}

// ---- 「次にやること」の候補 ----

export type CandidateKind = 'review' | 'weak' | 'new' | 'full' | 'learn';

export interface Candidate {
  kind: CandidateKind;
  tag: string;
  topic: string;
  cards: Card[];
  minutes: number;
  reason: string;
  /** 先に読む解説（新しい論点のとき） */
  lesson?: Lesson;
}

const TAG: Record<CandidateKind, string> = { review: '復習日', weak: '苦手', new: '未着手', full: '本番形式', learn: '新しい論点' };

/** 合計時間が duration 以内になるよう、優先順に並んだカードから詰める（最低1枚） */
export function fill(list: Card[], duration: number): Card[] {
  const out: Card[] = [];
  let sum = 0;
  for (const c of list) {
    if (c.format === 'full') continue;
    if (out.length > 0 && sum + c.minutes > duration) continue;
    out.push(c);
    sum += c.minutes;
    if (sum >= duration) break;
  }
  return out;
}

export function sumMinutes(cards: Card[]): number {
  return cards.reduce((a, c) => a + c.minutes, 0);
}

/** 同じ論点を先に、足りなければ他の論点で埋める */
function topicFirst(list: Card[], topic: string): Card[] {
  return [...list.filter((c) => c.topic === topic), ...list.filter((c) => c.topic !== topic)];
}

export function candidates(store: Store, duration: number, now: string = today()): Candidate[] {
  const states = [...cardStates(store).values()];
  const order = new Map(store.cards.map((c, i) => [c.id, i]));
  const out: Candidate[] = [];
  const used = new Set<string>();

  // 1. 復習日が来ている
  const due = states
    .filter((s) => s.due && s.due <= now)
    .sort((a, b) => a.due!.localeCompare(b.due!) || order.get(a.card.id)! - order.get(b.card.id)!);
  if (due.length) {
    const topic = due[0].card.topic;
    const cards = fill(topicFirst(due.map((s) => s.card), topic), duration);
    const over = daysBetween(due[0].due!, now);
    const reason =
      over > 0
        ? `前回「${RESULT_LABEL[due[0].last!.result]}」で、復習日（${formatMD(due[0].due!)}）を${over}日過ぎているため。復習待ちは全部で${due.length}問。`
        : `今日が復習日の問題があるため。復習待ちは全部で${due.length}問。`;
    out.push({ kind: 'review', tag: TAG.review, topic, cards, minutes: sumMinutes(cards), reason });
    cards.forEach((c) => used.add(c.id));
  }

  // 2. 苦手（直近30日の正答率が低い論点、または同じ理由で2回以上止まっている）
  const stats = topicStats(store, 30, now).filter((s) => s.total >= 2);
  const weakTopic = stats
    .filter((s) => s.rate < 70 || Object.values(s.stuck).some((n) => (n ?? 0) >= 2))
    .sort((a, b) => a.rate - b.rate)[0];
  if (weakTopic) {
    const pool = states
      .filter((s) => s.card.topic === weakTopic.topic && s.last && s.last.result !== 'ok' && !used.has(s.card.id))
      .map((s) => s.card);
    const cards = fill(pool, duration);
    if (cards.length) {
      const top = Object.entries(weakTopic.stuck).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
      const reason = top
        ? `直近30日の正答率が${weakTopic.rate}％で、「${STUCK_LABEL[top[0] as StuckReason]}」で${top[1]}回止まっているため。`
        : `直近30日の正答率が${weakTopic.rate}％と低いため。`;
      out.push({ kind: 'weak', tag: TAG.weak, topic: weakTopic.topic, cards, minutes: sumMinutes(cards), reason });
      cards.forEach((c) => used.add(c.id));
    }
  }

  // 3. 30分なら本番形式（元の問題に近い大きさ）を1問
  if (duration >= 15) {
    const fulls = states
      .filter((s) => s.card.format === 'full' && s.card.minutes <= duration && !used.has(s.card.id))
      .filter((s) => !s.due || s.due <= now)
      .sort((a, b) => {
        // 復習日が来ているもの → 未着手（教材順）の順
        const ka = a.due ? 0 : 1;
        const kb = b.due ? 0 : 1;
        return ka - kb || order.get(a.card.id)! - order.get(b.card.id)!;
      });
    // まだ細かい問題を一度も解いていない論点の本番形式は後回し
    const triedTopics = new Set(states.filter((s) => s.last).map((s) => s.card.topic));
    const studied = (t: string) => triedTopics.has(t) || lessonRead(store.lessonsRead, t, store.settings.subject);
    const pick = fulls.find((s) => s.due || triedTopics.has(s.card.topic)) ?? (duration >= 30 ? fulls.find((s) => studied(s.card.topic)) : undefined);
    if (pick) {
      const reason = pick.due
        ? `本番形式の問題で、復習日（${formatMD(pick.due)}）が来ているため。`
        : triedTopics.has(pick.card.topic)
          ? `細かい問題で練習した論点を、元の問題に近い形で通して解くため（目安${pick.card.minutes}分）。`
          : `教材の順番で次の論点を、元の問題に近い形で解いてみるため（目安${pick.card.minutes}分）。`;
      out.push({ kind: 'full', tag: TAG.full, topic: pick.card.topic, cards: [pick.card], minutes: pick.card.minutes, reason });
      used.add(pick.card.id);
    }
  }

  // 4. 未着手（教材の順番どおり）。まだ解説を読んでいない論点は「解説→設例→問題」
  const fresh = states
    .filter((s) => !s.last && s.card.format !== 'full' && !used.has(s.card.id))
    .sort((a, b) => order.get(a.card.id)! - order.get(b.card.id)!);
  if (fresh.length) {
    const topic = fresh[0].card.topic;
    const lesson = lessonFor(topic, store.settings.subject);
    const left = fresh.filter((s) => s.card.topic === topic).length;
    if (lesson && !store.lessonsRead[lesson.topic]) {
      const cards = fill(fresh.filter((s) => s.card.topic === topic).map((s) => s.card), Math.max(duration - lesson.minutes, 1));
      out.push({
        kind: 'learn',
        tag: TAG.learn,
        topic,
        cards,
        lesson,
        minutes: lesson.minutes + sumMinutes(cards),
        reason: `教材の順番で次の論点。まず解説と設例（約${lesson.minutes}分）で要点をつかんでから、問題を${cards.length}問解く。`,
      });
    } else {
      // 解説をまだ読んでいない論点の問題は混ぜない
      const ready = fresh.map((s) => s.card).filter((c) => c.topic === topic || !lessonFor(c.topic, store.settings.subject) || lessonRead(store.lessonsRead, c.topic, store.settings.subject));
      const cards = fill(topicFirst(ready, topic), duration);
      out.push({
        kind: 'new',
        tag: TAG.new,
        topic,
        cards,
        minutes: sumMinutes(cards),
        reason: `教材の順番で次の論点。「${topic}」の未着手はあと${left}問。`,
      });
    }
  }

  // 時間に合うものを先に。15分以上は本番形式を前に出す
  const rank: Record<CandidateKind, number> =
    duration >= 30 ? { full: 0, review: 1, weak: 2, learn: 3, new: 3 } : { review: 0, weak: 1, full: 2, learn: 3, new: 3 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]).slice(0, 3);
}

/** 苦手だけ集中モード：直近で落とした・惜しかった問題を苦手な論点から */
export function weakDrill(store: Store, count = 5, now: string = today()): Card[] {
  const stats = new Map(topicStats(store, 30, now).map((s) => [s.topic, s.rate]));
  return [...cardStates(store).values()]
    .filter((s) => s.last && s.last.result !== 'ok' && s.card.format !== 'full')
    .sort((a, b) => (stats.get(a.card.topic) ?? 100) - (stats.get(b.card.topic) ?? 100) || b.last!.at.localeCompare(a.last!.at))
    .slice(0, count)
    .map((s) => s.card);
}

export function reviewQueueCount(store: Store, now: string = today()): number {
  return [...cardStates(store).values()].filter((s) => s.due && s.due <= now).length;
}
