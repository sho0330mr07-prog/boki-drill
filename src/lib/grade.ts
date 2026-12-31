import type { ChoiceCard, JournalCard, JournalLine, NumberCard, Result } from './types';

export interface LineInput {
  dr: string;
  drAmt: string;
  cr: string;
  crAmt: string;
}

/** "1,200" や全角数字も数値にする。空や不正は NaN */
export function parseAmount(s: string): number {
  const t = s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s円]/g, '');
  if (t === '') return NaN;
  // 「△」「▲」や全角のマイナスもマイナスとして読む
  return Number(t.replace(/^[△▲－ー−]/, '-'));
}

/** 勘定科目ごとに借方・貸方の合計をまとめる（行の順番や分け方は問わない） */
function totals(lines: { dr: string; drAmt: number; cr: string; crAmt: number }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of lines) {
    if (l.dr && l.drAmt) m.set(`借:${l.dr}`, (m.get(`借:${l.dr}`) ?? 0) + l.drAmt);
    if (l.cr && l.crAmt) m.set(`貸:${l.cr}`, (m.get(`貸:${l.cr}`) ?? 0) + l.crAmt);
  }
  return m;
}

export function gradeJournal(card: JournalCard, input: LineInput[]): Result {
  const given = totals(
    input.map((l) => ({ dr: l.dr, drAmt: parseAmount(l.drAmt) || 0, cr: l.cr, crAmt: parseAmount(l.crAmt) || 0 })),
  );
  const want = totals(card.answer);
  const keys = new Set([...given.keys(), ...want.keys()]);
  let sameKey = 0;
  let sameAmt = 0;
  for (const k of want.keys()) {
    if (given.has(k)) {
      sameKey++;
      if (given.get(k) === want.get(k)) sameAmt++;
    }
  }
  if (sameAmt === want.size && keys.size === want.size) return 'ok';
  // 科目はすべて合っている、または半分以上が金額まで合っている
  if ((sameKey === want.size && keys.size === want.size) || sameAmt * 2 >= want.size) return 'partial';
  return 'miss';
}

export function gradeNumber(card: NumberCard, input: string): Result {
  return parseAmount(input) === card.answer.value ? 'ok' : 'miss';
}

export function gradeChoice(card: ChoiceCard, index: number): Result {
  return index === card.answer.index ? 'ok' : 'miss';
}

/** 選択肢に出す勘定科目（正解＋紛らわしい科目）。カードごとに順番を固定してシャッフル */
export function accountOptions(card: JournalCard): string[] {
  const set = new Set<string>();
  for (const l of card.answer) {
    if (l.dr) set.add(l.dr);
    if (l.cr) set.add(l.cr);
  }
  for (const d of card.distractors) set.add(d);
  const list = [...set];
  let seed = [...card.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  for (let i = list.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function formatAmount(n: number): string {
  return n.toLocaleString('ja-JP');
}

export function journalText(lines: JournalLine[]): string {
  const dr = lines.filter((l) => l.dr).map((l) => `${l.dr} ${formatAmount(l.drAmt)}`).join('・');
  const cr = lines.filter((l) => l.cr).map((l) => `${l.cr} ${formatAmount(l.crAmt)}`).join('・');
  return `${dr} ／ ${cr}`;
}
