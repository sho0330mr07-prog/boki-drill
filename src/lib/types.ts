// データの形。すべて端末内（localStorage）に保存し、外部には送らない。

export type Origin = 'tac' | 'original' | 'self';
export type CardFormat = 'journal' | 'number' | 'choice' | 'full' | 'blank' | 'essay';

export const SUBJECTS = ['簿記論', '財務諸表論'] as const;
export type Subject = (typeof SUBJECTS)[number];
export type Result = 'ok' | 'partial' | 'miss';
export type StuckReason = 'not_started' | 'slow' | 'calc' | 'time' | 'theory' | 'none';

export interface JournalLine {
  dr: string;
  drAmt: number;
  cr: string;
  crAmt: number;
}

export interface Source {
  problem?: string;
  part?: string;
  pages?: string;
  /** 問題の原本（国税庁の問題PDFなど） */
  url?: string;
}

interface CardBase {
  id: string;
  /** どのファイル（教材）から来たか。自作は "self" */
  deck: string;
  origin: Origin;
  subject: string;
  topic: string;
  sharedKey?: string;
  source?: Source;
  /** 教材名（出典表示用） */
  material?: string;
  /** 教材の回（第何回か） */
  round?: number;
  /** 単元の名前（「第N回」以外にしたいとき。例：テーマ１ 財務諸表論の全体構造Ⅰ） */
  unitName?: string;
  prompt: string;
  explanation: string;
  minutes: number;
  /** 解き方のコツ（この問題について） */
  tip?: string;
  /** 間違えやすいポイント（この問題について） */
  pitfall?: string;
  /** 重要度（理論テキストの A/B/C） */
  imp?: 'A' | 'B' | 'C';
  /** 理論テキストの項目（TheoryText.id） */
  textId?: string;
  /** 問題用紙と解答欄（本と同じ形で見せるため。文章・見出し・試算表・表） */
  sheet?: Sheet;
  /** 同じ問題の資料を持つカードのid（小問は本番形式のカードの資料を借りて見せる） */
  sheetRef?: string;
}

/** 試算表の片側の1行：[勘定科目, 金額]。金額が '' なら空欄（解答欄の記入欄） */
export type TbCell = [string, string] | null;
export type SheetBlock =
  | { t: 'p'; s: string; lv?: number; answer?: boolean }
  | { t: 'h'; s: string; answer?: boolean }
  | { t: 'tb'; title: string; unit?: string; rows: [TbCell, TbCell][]; answer?: boolean }
  | { t: 'g'; rows: string[][]; unit?: string; answer?: boolean }
  | { t: 'ans' };
export interface Sheet {
  blocks: SheetBlock[];
}

export interface JournalCard extends CardBase {
  format: 'journal';
  answer: JournalLine[];
  distractors: string[];
}
export interface NumberCard extends CardBase {
  format: 'number';
  answer: { value: number; unit: string };
}
export interface ChoiceCard extends CardBase {
  format: 'choice';
  options: string[];
  answer: { index: number };
}
export interface FullCard extends CardBase {
  format: 'full';
  answer: { type: 'fields'; items: { label: string; value: number | string }[] };
}
/** 穴埋め。prompt の {{1}} {{2}} … が空欄 */
export interface BlankCard extends CardBase {
  format: 'blank';
  answer: { blanks: string[] };
}
/** 記述。模範解答とキーワードで自己採点 */
export interface EssayCard extends CardBase {
  format: 'essay';
  answer: { model: string; keywords: string[] };
}
/** 暗記（理論テキストの要点）。«重要語» を含む文を、覚え具合に応じて段階的に隠す */
export interface RecallCard extends CardBase {
  format: 'recall';
  answer: { text: string };
}
export type Card = JournalCard | NumberCard | ChoiceCard | FullCard | BlankCard | EssayCard | RecallCard;

/** 理論テキストの1項目（学習内容）。端末内だけに保存 */
export interface TheoryText {
  id: string;
  theme: number;
  themeTitle: string;
  sub: string;
  subTitle: string;
  no: number;
  title: string;
  imp: 'A' | 'B' | 'C';
  pages: [number, number];
  blocks: { t: 'label' | 'h' | 'p' | 'fig'; text: string; lines?: string[] }[];
}

/** 論点ごとの解説と設例。問題の前に読む */
export interface Example {
  prompt: string;
  /** 正解の仕訳（仕訳の設例） */
  journal?: JournalLine[];
  /** 計算の過程（計算の設例） */
  steps?: string[];
  explanation?: string;
  tip?: string;
  pitfall?: string;
}

/** 出典（信頼できるものだけ） */
export interface Ref {
  title: string;
  url?: string;
}
export interface Lesson {
  id: string;
  subject: string;
  topic: string;
  /** この解説で扱う、カード側の論点名（topic と違う名前のとき） */
  aliases?: string[];
  origin: Origin;
  minutes: number;
  /** 解説。body は改行区切り */
  sections: { heading: string; body: string }[];
  examples: Example[];
  /** 解き方のコツ */
  tips?: string[];
  /** 受験生が間違えやすいポイント */
  pitfalls?: string[];
  refs?: Ref[];
}

/** 取り込んだファイルに入っている、論点ごとのメモ（講義録など。端末内だけ） */
export interface Note {
  id: string;
  deck: string;
  subject: string;
  topic: string;
  kind: 'tip' | 'pitfall';
  text: string;
  source?: string;
}

export interface Attempt {
  id: string;
  cardId: string;
  sessionId: string;
  /** ISO時刻 */
  at: string;
  result: Result;
  seconds: number;
  stuck: StuckReason;
  /** 暗記での自己評価 1=忘れた 2=あやふや 3=思い出せた 4=楽勝 */
  grade?: 1 | 2 | 3 | 4;
}

export interface Session {
  id: string;
  at: string;
  plannedMinutes: number;
  actualSeconds: number;
  cardIds: string[];
  result: Result;
  stuck: StuckReason;
  memo: string;
}

export interface Deck {
  id: string;
  name: string;
  origin: Origin;
  importedAt: string;
}

export interface Settings {
  /** 今表示している科目 */
  subject: Subject;
  examDate: string;
  weeklyTargetMinutes: number;
}

export interface Store {
  version: 1;
  settings: Settings;
  decks: Deck[];
  cards: Card[];
  attempts: Attempt[];
  sessions: Session[];
  /** cardId → 要確認メモ（下書きの誤りに気づいたとき） */
  flags: Record<string, string>;
  /** topic → 解説を読み終えた日 */
  lessonsRead: Record<string, string>;
  /** 取り込んだメモ（講義録など） */
  notes: Note[];
  /** 理論テキスト（取り込んだもの） */
  texts: TheoryText[];
}

export const RESULT_LABEL: Record<Result, string> = { ok: 'できた', partial: '惜しい', miss: 'だめ' };

export const STUCK_LABEL: Record<StuckReason, string> = {
  not_started: '未修',
  slow: '遅い',
  calc: '計算ミス',
  time: '時間配分',
  theory: '理論が書けない',
  none: 'なし',
};
export const STUCK_REASONS = Object.keys(STUCK_LABEL) as StuckReason[];

export const ORIGIN_LABEL: Record<Origin, string> = { tac: 'TAC', original: 'オリジナル', self: '自作' };
