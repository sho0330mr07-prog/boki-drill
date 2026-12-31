import type { Card, Deck, Note, Origin, Store, TheoryText } from './types';
import { SAMPLE_CARDS } from './sampleCards';

// 端末内だけに保存する。サーバーには何も送らない。
const KEY = 'zeirishi-study/v1';

export function emptyStore(): Store {
  return {
    version: 1,
    settings: { subject: '簿記論', examDate: '2027-08-10', weeklyTargetMinutes: 600 },
    decks: [{ id: 'original-sample', name: 'オリジナル問題（サンプル）', origin: 'original', importedAt: new Date().toISOString() }],
    cards: SAMPLE_CARDS,
    attempts: [],
    sessions: [],
    flags: {},
    lessonsRead: {},
    notes: [],
    texts: [],
  };
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyStore();
    const s = JSON.parse(raw) as Store;
    if (s.version !== 1) return emptyStore();
    return normalize(s);
  } catch {
    return emptyStore();
  }
}

/** 古い版で保存したデータに、新しく増えた項目を補う */
function normalize(s: Store): Store {
  const e = emptyStore();
  return { ...e, ...s, settings: { ...e.settings, ...s.settings }, flags: s.flags ?? {}, lessonsRead: s.lessonsRead ?? {}, notes: s.notes ?? [], texts: s.texts ?? [] };
}

export function saveStore(s: Store): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** ホーム画面に追加したアプリのデータを消されにくくする（対応端末のみ） */
export async function requestPersist(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* 未対応 */
  }
  return false;
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---- カードファイルの取り込み ----

interface CardFile {
  version?: number;
  subject?: string;
  origin?: Origin;
  material?: string;
  round?: number;
  unitName?: string;
  cards?: Record<string, unknown>[];
  /** 論点ごとのメモ（講義録など） */
  notes?: { topic?: string; kind?: string; text?: string; source?: string }[];
  texts?: TheoryText[];
}

export interface ImportResult {
  deck: Deck;
  added: number;
  updated: number;
  notes: number;
}

const FORMATS = ['journal', 'number', 'choice', 'full', 'blank', 'essay', 'recall'];
function isFormat(v: unknown): v is Card['format'] {
  return typeof v === 'string' && FORMATS.includes(v);
}

/** JSONのカードファイルを読み、同じidは中身だけ更新する（学習記録は残る） */
export function importCardFile(store: Store, fileName: string, text: string): { store: Store; result: ImportResult } {
  const data = JSON.parse(text) as CardFile;
  if (!data || (!Array.isArray(data.cards) && !Array.isArray(data.notes) && !Array.isArray(data.texts))) throw new Error('カードの一覧（cards）が見つかりません');
  const origin: Origin = data.origin === 'tac' || data.origin === 'self' ? data.origin : 'original';
  const deckId = fileName.replace(/\.json$/i, '');
  const name = [data.material, data.round ? `第${data.round}回` : ''].filter(Boolean).join(' ') || deckId;
  const deck: Deck = { id: deckId, name, origin, importedAt: new Date().toISOString() };

  const incoming: Card[] = [];
  for (const raw of data.cards ?? []) {
    if (typeof raw.id !== 'string' || !isFormat(raw.format) || typeof raw.prompt !== 'string') continue;
    incoming.push({
      ...(raw as unknown as Card),
      deck: deckId,
      origin,
      subject: (raw.subject as string) ?? data.subject ?? '簿記論',
      material: data.material,
      round: typeof raw.round === 'number' ? raw.round : data.round,
      unitName: (raw.unitName as string) ?? data.unitName,
      distractors: (raw.distractors as string[]) ?? [],
      minutes: typeof raw.minutes === 'number' ? raw.minutes : 1,
      explanation: (raw.explanation as string) ?? '',
    } as Card);
  }
  const notes: Note[] = [];
  (data.notes ?? []).forEach((n, i) => {
    if (typeof n.topic !== 'string' || typeof n.text !== 'string') return;
    notes.push({ id: `${deckId}-${i}`, deck: deckId, subject: data.subject ?? '簿記論', topic: n.topic, kind: n.kind === 'pitfall' ? 'pitfall' : 'tip', text: n.text, source: n.source });
  });
  const texts = Array.isArray(data.texts) ? data.texts : [];
  if (incoming.length === 0 && notes.length === 0 && texts.length === 0) throw new Error('読み込めるカードがありませんでした');

  const byId = new Map(store.cards.map((c) => [c.id, c]));
  let added = 0;
  let updated = 0;
  for (const c of incoming) {
    if (byId.has(c.id)) updated++;
    else added++;
    byId.set(c.id, c);
  }
  const decks = [...store.decks.filter((d) => d.id !== deckId), deck];
  const allNotes = [...store.notes.filter((n) => n.deck !== deckId), ...notes];
  const textIds = new Set(texts.map((t) => t.id));
  const allTexts = [...store.texts.filter((t) => !textIds.has(t.id)), ...texts];
  return { store: { ...store, decks, cards: [...byId.values()], notes: allNotes, texts: allTexts }, result: { deck, added, updated, notes: notes.length } };
}

export function removeDeck(store: Store, deckId: string): Store {
  const ids = new Set(store.cards.filter((c) => c.deck === deckId).map((c) => c.id));
  return {
    ...store,
    decks: store.decks.filter((d) => d.id !== deckId),
    cards: store.cards.filter((c) => !ids.has(c.id)),
    notes: store.notes.filter((n) => n.deck !== deckId),
    // どのカードからも使われなくなった理論テキストは消す
    texts: store.texts.filter((t) => store.cards.some((c) => !ids.has(c.id) && c.textId === t.id)),
  };
}

// ---- バックアップ ----

export function exportBackup(store: Store): Blob {
  return new Blob([JSON.stringify({ ...store, exportedAt: new Date().toISOString() })], { type: 'application/json' });
}

export function importBackup(text: string): Store {
  const s = JSON.parse(text) as Store;
  if (s.version !== 1 || !Array.isArray(s.cards) || !Array.isArray(s.attempts)) {
    throw new Error('このアプリのバックアップファイルではありません');
  }
  return normalize(s);
}
