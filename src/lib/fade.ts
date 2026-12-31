// 段階的に隠す（フェーディング）。覚えるほど隠す部分を増やし、最後は見出しだけで全文を思い出す。
// L1：太字の重要語だけ隠す（重要語がない文は3割ほど）
// L2：重要語＋残りの半分ほど
// L3：全部隠す

export interface Seg {
  text: string;
  hidden: boolean;
  key: boolean;
}

export type FadeLevel = 1 | 2 | 3;
export const FADE_LABEL: Record<FadeLevel, string> = { 1: '重要語を隠す', 2: '半分を隠す', 3: '全文を思い出す' };

export function fadeLevel(s: number | undefined): FadeLevel {
  if (s === undefined || s < 3) return 1;
  if (s < 14) return 2;
  return 3;
}

const CONNECT = /^(すなわち|また|なお|ただし|したがって|つまり|さらに|そこで|それゆえ|このため|一方|ここに)[、，]?$/;

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** «重要語» の印が付いた文章を、句読点ごとの小さなかたまりに分ける */
export function segments(marked: string): Seg[] {
  const out: Seg[] = [];
  for (const part of marked.split(/(«[^»]*»)/)) {
    if (!part) continue;
    if (part.startsWith('«')) {
      out.push({ text: part.slice(1, -1), hidden: false, key: true });
      continue;
    }
    for (const p of part.split(/(?<=[、。\n])/)) if (p) out.push({ text: p, hidden: false, key: false });
  }
  return out;
}

/** 隠す場所は復習のたびに少しずつ変える（同じ穴の位置を覚えてしまわないように） */
export function fade(marked: string, level: FadeLevel, seed: string): Seg[] {
  const segs = segments(marked);
  const hasKey = segs.some((s) => s.key);
  const ratio = level === 1 ? (hasKey ? 0 : 0.3) : level === 2 ? 0.5 : 1;
  return segs.map((s, i) => {
    const core = s.text.replace(/[、。\s]/g, '');
    if (!core) return s;
    if (s.key) return { ...s, hidden: true };
    if (level === 3) return { ...s, hidden: true };
    if (core.length < 4 || CONNECT.test(core)) return s;
    const r = (hash(`${seed}:${i}`) % 1000) / 1000;
    return { ...s, hidden: r < ratio };
  });
}

/** 穴埋めカードの {{n}} を答えに置き換えて隠す */
export function blanks(prompt: string, answers: string[]): Seg[] {
  const out: Seg[] = [];
  for (const part of prompt.split(/(\{\{\d+\}\})/)) {
    const m = part.match(/^\{\{(\d+)\}\}$/);
    if (m) out.push({ text: answers[Number(m[1]) - 1] ?? '？', hidden: true, key: true });
    else if (part) out.push({ text: part, hidden: false, key: false });
  }
  return out;
}

/** 隠した部分のヒント（最初の1文字＋文字数） */
export function hint(text: string): string {
  const t = text.replace(/[、。\s]/g, '');
  return t.slice(0, 1) + '○'.repeat(Math.max(0, Math.min(t.length - 1, 12)));
}
