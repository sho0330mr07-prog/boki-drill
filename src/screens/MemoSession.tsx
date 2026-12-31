import { useMemo, useRef, useState } from 'react';
import type { Attempt, Store } from '../lib/types';
import type { Update } from '../App';
import { GRADE_LABEL, hotText, memories, preview, type Grade, type MemoItem } from '../lib/memory';
import { blanks, fade, FADE_LABEL, fadeLevel, hint, type Seg } from '../lib/fade';
import { newId } from '../lib/store';
import { today } from '../lib/dates';
import { IconClose } from '../lib/icons';

interface Props {
  store: Store;
  update: Update;
  queue: MemoItem[];
  title: string;
  onClose: (msg?: string) => void;
  onOpenText: (textId: string) => void;
}

/** 忘れたカードは、数枚あとにもう一度出す（その日のうちに思い出せるまで） */
const RETRY_GAP = 3;
const MAX_RETRY = 3;

export function MemoSession({ store, update, queue: initial, title, onClose }: Props) {
  const [queue, setQueue] = useState<MemoItem[]>(initial);
  const [pos, setPos] = useState(0);
  const [done, setDone] = useState<Record<Grade, number>>({ 1: 0, 2: 0, 3: 0, 4: 0 });
  const retries = useRef(new Map<string, number>());
  const started = useRef(Date.now());
  const item = queue[pos];

  if (!item) {
    const total = done[1] + done[2] + done[3] + done[4];
    return (
      <main className="page" style={{ gap: 18 }}>
        <div className="stack" style={{ paddingTop: 24, gap: 6 }}>
          <h1 className="h1">おつかれさま</h1>
          <div className="sub">
            {total}回思い出しました（思い出せた・楽勝 {done[3] + done[4]}／あやふや {done[2]}／忘れた {done[1]}）
          </div>
        </div>
        <div className="note">
          次に出す日は1枚ずつ自動で決めています。忘れかけた頃にもう一度思い出すと、記憶が長持ちします。寝る前に少し復習して、翌朝にもう一度思い出すのも効果的です。
        </div>
        <div style={{ flex: 1 }} />
        <button className="btn" onClick={() => onClose()}>
          暗記のトップへ
        </button>
      </main>
    );
  }

  const rate = (g: Grade) => {
    const a: Attempt = {
      id: newId(),
      cardId: item.card.id,
      sessionId: 'memo',
      at: new Date().toISOString(),
      result: g >= 3 ? 'ok' : g === 2 ? 'partial' : 'miss',
      seconds: Math.round((Date.now() - started.current) / 1000),
      stuck: 'none',
      grade: g,
    };
    started.current = Date.now();
    update((s) => ({ ...s, attempts: [...s.attempts, a] }));
    setDone((d) => ({ ...d, [g]: d[g] + 1 }));
    if (g === 1) {
      const n = retries.current.get(item.card.id) ?? 0;
      if (n < MAX_RETRY) {
        retries.current.set(item.card.id, n + 1);
        setQueue((q) => {
          const next = [...q];
          next.splice(Math.min(pos + 1 + RETRY_GAP, next.length), 0, item);
          return next;
        });
      }
    }
    setPos((p) => p + 1);
    window.scrollTo(0, 0);
  };

  return (
    <main className="page">
      <div className="topbar">
        <button className="iconbtn" aria-label="やめる" onClick={() => onClose(done[1] + done[2] + done[3] + done[4] ? 'ここまでの結果は保存しました' : undefined)}>
          <IconClose />
        </button>
        <div style={{ fontSize: 13, color: 'var(--sub)' }}>
          {title} ・ {pos + 1} / {queue.length}
        </div>
        <div style={{ width: 44 }} />
      </div>
      <div className="bar" style={{ height: 6 }}>
        <div style={{ width: `${(pos / queue.length) * 100}%` }} />
      </div>
      <CardView key={`${item.card.id}-${pos}`} item={item} store={store} onRate={rate} />
    </main>
  );
}

function CardView({ item, store, onRate }: { item: MemoItem; store: Store; onRate: (g: Grade) => void }) {
  const { card, text } = item;
  // 開いた時点の記憶（同じセッション中に評価しても、表示の段階は変えない）
  const mem = useMemo(() => memories(store).get(card.id), [card.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const level = fadeLevel(mem?.s);
  const seed = `${card.id}:${mem?.reps ?? 0}`;
  const segs: Seg[] = useMemo(() => {
    if (card.format === 'recall') return fade(card.answer.text, level, seed);
    if (card.format === 'blank') return blanks(card.prompt, card.answer.blanks);
    return [];
  }, [card, level, seed]);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [shown, setShown] = useState(false);
  const [hints, setHints] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const exam = store.settings.examDate;
  const pv = preview(mem, card.imp ?? text?.imp, exam, today(), hotText(text));
  const hiddenCount = segs.filter((s) => s.hidden).length;
  const allOpen = shown || (hiddenCount > 0 && segs.every((s, i) => !s.hidden || open.has(i)));

  const reveal = () => setShown(true);
  const canRate = card.format === 'choice' ? picked !== null : card.format === 'essay' ? shown : allOpen || hiddenCount === 0;

  return (
    <>
      <div className="box stack" style={{ gap: 10 }}>
        <div className="row small sub" style={{ flexWrap: 'wrap', gap: 6 }}>
          {(card.imp ?? text?.imp) && <span className={`imp imp-${card.imp ?? text?.imp}`}>{card.imp ?? text?.imp}</span>}
          <span>{text ? `テーマ${text.theme} › ${text.title}` : card.topic}</span>
          {card.source?.part && <span>・{card.source.part}</span>}
          {!mem && <span className="tag new">はじめて</span>}
        </div>

        {card.format === 'recall' && (
          <>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 700, lineHeight: 1.5 }}>{card.prompt}</h1>
            <div className="sub small">
              {FADE_LABEL[level]}：{level === 3 ? '何も見ずに、声に出すか書いてから開く' : '隠れたところを思い出してからタップ'}
            </div>
            <Cloze segs={segs} open={open} shown={shown} hints={hints} onTap={(i) => setOpen((o) => new Set(o).add(i))} />
          </>
        )}

        {card.format === 'blank' && (
          <>
            <div className="sub small">空欄を思い出してからタップ</div>
            <Cloze segs={segs} open={open} shown={shown} hints={hints} onTap={(i) => setOpen((o) => new Set(o).add(i))} />
          </>
        )}

        {card.format === 'essay' && (
          <>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 700, lineHeight: 1.5 }} className="pre">
              {card.prompt}
            </h1>
            {!shown && <div className="sub small">答えを声に出すか書いてから、開いてください。</div>}
            {shown && (
              <div className="answer pre">
                {card.answer.model}
                {card.answer.keywords.length > 0 && <div className="sub small" style={{ marginTop: 6 }}>キーワード：{card.answer.keywords.join('／')}</div>}
              </div>
            )}
          </>
        )}

        {card.format === 'choice' && (
          <>
            <div className="pre" style={{ fontSize: 16, lineHeight: 1.7 }}>
              {card.prompt}
            </div>
            <div className="grid3" style={{ gridTemplateColumns: `repeat(${card.options.length}, minmax(0,1fr))` }}>
              {card.options.map((o, i) => (
                <button
                  key={i}
                  className="pick big"
                  disabled={picked !== null}
                  aria-pressed={picked === i}
                  style={picked !== null && i === card.answer.index ? { borderColor: 'var(--green)', background: 'var(--green-soft)' } : undefined}
                  onClick={() => setPicked(i)}
                >
                  {o}
                </button>
              ))}
            </div>
            {picked !== null && (
              <div className={`fb ${picked === card.answer.index ? 'ok' : 'miss'}`}>
                <div className="t">{picked === card.answer.index ? '正解' : `不正解（正解は ${card.options[card.answer.index]}）`}</div>
                {card.explanation && <div>{card.explanation}</div>}
              </div>
            )}
          </>
        )}
        {(card.format === 'recall' || card.format === 'blank' || card.format === 'essay') && card.explanation && shown && <div className="note">{card.explanation}</div>}
      </div>

      {!canRate && (
        <div className="row" style={{ gap: 8 }}>
          {hiddenCount > 0 && !hints && card.format !== 'essay' && (
            <button className="btn line small" style={{ flex: 1 }} onClick={() => setHints(true)}>
              ヒント
            </button>
          )}
          <button className="btn" style={{ flex: 2 }} onClick={reveal}>
            答えを見る
          </button>
        </div>
      )}

      {canRate && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="sub small">どのくらい思い出せた？{hints ? '（ヒントを見たときは「あやふや」以下が目安）' : ''}</div>
          <div className="grades">
            {([1, 2, 3, 4] as Grade[]).map((g) => (
              <button key={g} className={`grade g${g}`} onClick={() => onRate(g)}>
                <span className="t">{GRADE_LABEL[g]}</span>
                <span className="d">{pv[g]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {text && (
        <details className="note">
          <summary>テキストの該当箇所（P{text.pages[0]}〜{text.pages[1]}）</summary>
          <TextMini textId={text.id} store={store} />
        </details>
      )}
    </>
  );
}

function Cloze({ segs, open, shown, hints, onTap }: { segs: Seg[]; open: Set<number>; shown: boolean; hints: boolean; onTap: (i: number) => void }) {
  return (
    <div className="cloze pre">
      {segs.map((s, i) => {
        if (!s.hidden) return <span key={i} className={s.key ? 'kw' : undefined}>{s.text}</span>;
        const isOpen = shown || open.has(i);
        if (isOpen) return <span key={i} className={`revealed${s.key ? ' kw' : ''}`}>{s.text}</span>;
        return (
          <button key={i} className="hole" onClick={() => onTap(i)} aria-label="隠れている部分。タップで表示">
            {hints ? hint(s.text) : '　'.repeat(Math.min(Math.max(2, Math.ceil(s.text.replace(/[、。\s]/g, '').length * 0.6)), 10))}
          </button>
        );
      })}
    </div>
  );
}

function TextMini({ textId, store }: { textId: string; store: Store }) {
  const t = store.texts.find((x) => x.id === textId);
  if (!t) return null;
  return (
    <div className="stack" style={{ gap: 6, marginTop: 8, color: 'var(--ink)' }}>
      {t.blocks
        .filter((b) => b.t !== 'fig')
        .map((b, i) =>
          b.t === 'p' ? (
            <p key={i} style={{ margin: 0, fontSize: 13, lineHeight: 1.7 }}>
              <Marked text={b.text} />
            </p>
          ) : (
            <div key={i} style={{ fontWeight: 700, fontSize: 13 }}>
              {b.text}
            </div>
          ),
        )}
    </div>
  );
}

/** «重要語» を太字で表示 */
export function Marked({ text }: { text: string }) {
  return (
    <>
      {text.split(/(«[^»]*»)/).map((p, i) => (p.startsWith('«') ? <b key={i} className="kw">{p.slice(1, -1)}</b> : <span key={i}>{p}</span>))}
    </>
  );
}
