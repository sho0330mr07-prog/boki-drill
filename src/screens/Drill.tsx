import { useEffect, useRef, useState } from 'react';
import type { BlankCard, Card, ChoiceCard, EssayCard, FullCard, JournalCard, NumberCard, Result, Store } from '../lib/types';
import { ORIGIN_LABEL, RESULT_LABEL } from '../lib/types';
import type { DrillPlan, Update } from '../App';
import { accountOptions, formatAmount, gradeChoice, gradeJournal, gradeNumber, type LineInput } from '../lib/grade';
import { SheetAnswer, SheetView } from './Sheet';
import { JournalTable } from './JournalTable';
import { Tips } from './Tips';
import { lessonFor } from '../lib/lessons';
import { IconClose, IconFlag } from '../lib/icons';

export interface CardResult {
  cardId: string;
  result: Result;
  seconds: number;
}

interface Props {
  plan: DrillPlan;
  store: Store;
  update: Update;
  onQuit: () => void;
  onFinish: (results: CardResult[]) => void;
}

function useCountdown(totalSec: number) {
  const [left, setLeft] = useState(totalSec);
  useEffect(() => {
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, []);
  return left;
}

function clock(sec: number): string {
  const s = Math.abs(sec);
  return `${sec < 0 ? '+' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function Drill({ plan, store, update, onQuit, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<CardResult[]>([]);
  const [answered, setAnswered] = useState<Result | null>(null);
  // 小問の資料の開け閉め（次の問題に進んでも同じ状態のまま）
  const [showSheet, setShowSheet] = useState(false);
  const cardStart = useRef(Date.now());
  const left = useCountdown(plan.plannedMinutes * 60);
  const card = plan.cards[index];
  // 小問は、同じ問題の資料（前T/Bなど）を本番形式のカードから借りて見せる
  const sheet = card.sheet ?? (card.sheetRef ? store.cards.find((c) => c.id === card.sheetRef)?.sheet : undefined);
  const isLast = index === plan.cards.length - 1;

  const submit = (r: Result) => setAnswered(r);

  const next = () => {
    if (!answered) return;
    const done = [...results, { cardId: card.id, result: answered, seconds: Math.round((Date.now() - cardStart.current) / 1000) }];
    if (isLast) {
      onFinish(done);
      return;
    }
    setResults(done);
    setAnswered(null);
    setIndex(index + 1);
    cardStart.current = Date.now();
    window.scrollTo(0, 0);
  };

  const quit = () => {
    if (results.length === 0 && !answered) return onQuit();
    if (confirm('ここまでの結果を記録して終わりますか？\n（キャンセルで中断せずに続けます）')) {
      const done = answered
        ? [...results, { cardId: card.id, result: answered, seconds: Math.round((Date.now() - cardStart.current) / 1000) }]
        : results;
      if (done.length) onFinish(done);
      else onQuit();
    }
  };

  const flagged = store.flags[card.id];
  const toggleFlag = () => {
    if (flagged !== undefined) {
      update((s) => {
        const flags = { ...s.flags };
        delete flags[card.id];
        return { ...s, flags };
      });
      return;
    }
    const memo = prompt('この問題のどこがおかしいですか？（あとで設定画面から一覧で見られます）', '');
    if (memo === null) return;
    update((s) => ({ ...s, flags: { ...s.flags, [card.id]: memo } }));
  };

  return (
    <main className="page">
      <div className="topbar">
        <button className="iconbtn" aria-label="終わる" onClick={quit}>
          <IconClose />
        </button>
        <div style={{ fontWeight: 700, fontSize: 14 }}>
          {index + 1} / {plan.cards.length}問
        </div>
        <div
          style={{ width: 64, textAlign: 'right', fontWeight: 700, fontSize: 14, fontVariantNumeric: 'tabular-nums', color: left < 0 ? 'var(--orange)' : 'var(--ink)' }}
          aria-label="残り時間"
        >
          {clock(left)}
        </div>
      </div>
      <div className="bar" style={{ height: 6 }}>
        <div style={{ width: `${((index + (answered ? 1 : 0)) / plan.cards.length) * 100}%` }} />
      </div>

      <div className="box stack">
        <div className="row small sub" style={{ flexWrap: 'wrap' }}>
          <span className={`tag ${card.origin}`}>{ORIGIN_LABEL[card.origin]}</span>
          <span>{card.topic}</span>
          {card.format === 'full' && <span>・本番形式 目安{card.minutes}分</span>}
        </div>
        {card.source && (
          <div className="note">
            出典：{[card.material, card.source.problem, card.source.part, card.source.pages].filter(Boolean).join(' ・ ')}
            {card.source.url && (
              <>
                {' '}
                <a href={card.source.url} target="_blank" rel="noreferrer">
                  問題PDFを開く
                </a>
              </>
            )}
          </div>
        )}
        {sheet && card.format === 'full' && <SheetView key={card.id} blocks={sheet.blocks} />}
        {sheet && card.format !== 'full' && (
          <div className="sheet-toggle">
            <button className="btn line small" aria-expanded={showSheet} onClick={() => setShowSheet(!showSheet)}>
              {showSheet ? '資料を閉じる' : '資料を開く（前T/B・決算整理事項など）'}
            </button>
            {showSheet && <SheetView key={card.id} blocks={sheet.blocks} />}
          </div>
        )}
        {card.format !== 'blank' && !(card.format === 'full' && card.sheet) && (
          <h1 className={`pre${sheet ? ' ask' : ''}`} style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>
            {sheet && <span className="ask-k">設問</span>}
            {card.prompt}
          </h1>
        )}
        {card.format === 'blank' && <div className="sub small">空欄をタップすると答えが出ます。間違えた空欄はもう一度タップ。</div>}
      </div>

      {card.format === 'journal' && <JournalInput key={card.id} card={card} answered={answered} onSubmit={submit} />}
      {card.format === 'number' && <NumberInput key={card.id} card={card} answered={answered} onSubmit={submit} />}
      {card.format === 'choice' && <ChoiceInput key={card.id} card={card} answered={answered} onSubmit={submit} />}
      {card.format === 'full' &&
        (card.sheet ? (
          <SheetAnswer key={card.id} card={card} answered={answered} onSubmit={submit} fallback={<FullInput card={card} answered={answered} onSubmit={submit} />} />
        ) : (
          <FullInput key={card.id} card={card} answered={answered} onSubmit={submit} />
        ))}
      {card.format === 'blank' && <BlankInput key={card.id} card={card} answered={answered} onSubmit={submit} />}
      {card.format === 'essay' && <EssayInput key={card.id} card={card} answered={answered} onSubmit={submit} />}

      {answered && (
        <>
          <Feedback card={card} result={answered} />
          <CardTips key={card.id} card={card} store={store} wrong={answered !== 'ok'} />
          <button className="btn ghost small" onClick={toggleFlag} style={{ alignSelf: 'flex-start', padding: 0 }}>
            <IconFlag />
            <span style={{ marginLeft: 6 }}>{flagged !== undefined ? '「要確認」を外す' : 'この問題がおかしい（要確認にする）'}</span>
          </button>
          <div style={{ flex: 1 }} />
          <button className="btn" onClick={next}>
            {isLast ? '終わって記録する' : '次の問題へ'}
          </button>
        </>
      )}
    </main>
  );
}

/** 解いた後のコツ。間違えたときは開いた状態で出す */
function CardTips({ card, store, wrong }: { card: Card; store: Store; wrong: boolean }) {
  const lesson = lessonFor(card.topic, card.subject);
  const notes = store.notes.filter((n) => n.topic === card.topic || n.topic === lesson?.topic);
  const tips = [...(card.tip ? [card.tip] : []), ...(lesson?.tips ?? [])];
  const pitfalls = [...(card.pitfall ? [card.pitfall] : []), ...(lesson?.pitfalls ?? [])];
  return <Tips tips={tips} pitfalls={pitfalls} notes={notes} refs={lesson?.refs} collapsible={!wrong} title={`「${lesson?.topic ?? card.topic}」のコツと間違えやすい点`} />;
}

function Feedback({ card, result }: { card: Card; result: Result }) {
  const title = result === 'ok' ? '正解' : result === 'partial' ? '惜しい！' : '不正解';
  let answer: string | null = null;
  if (card.format === 'number') answer = `${formatAmount(card.answer.value)}${card.answer.unit}`;
  if (card.format === 'choice') answer = card.options[card.answer.index];
  return (
    <div className={`fb ${result}`} role="status">
      <div className="t">{card.format === 'full' || card.format === 'essay' || card.format === 'blank' ? `自己採点：${RESULT_LABEL[result]}` : title}</div>
      {card.format === 'journal' && (
        <div className="box tight" style={{ color: 'var(--ink)', marginTop: 4 }}>
          <JournalTable lines={card.answer} />
        </div>
      )}
      {answer && <div>正解：{answer}</div>}
      {card.explanation && <div>{card.explanation}</div>}
    </div>
  );
}

type InputProps<C> = { card: C; answered: Result | null; onSubmit: (r: Result) => void };

function emptyLine(): LineInput {
  return { dr: '', drAmt: '', cr: '', crAmt: '' };
}

function JournalInput({ card, answered, onSubmit }: InputProps<JournalCard>) {
  const options = accountOptions(card);
  const [lines, setLines] = useState<LineInput[]>([emptyLine(), emptyLine()]);
  const set = (i: number, k: keyof LineInput, v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const filled = lines.some((l) => (l.dr && l.drAmt) || (l.cr && l.crAmt));

  const accountSelect = (i: number, k: 'dr' | 'cr', label: string) => (
    <select className={`input${k === 'cr' ? ' jcr' : ''}${lines[i][k] ? '' : ' empty'}`} aria-label={`${i + 1}行目 ${label}`} value={lines[i][k]} disabled={!!answered} onChange={(e) => set(i, k, e.target.value)}>
      <option value="">科目 ▾</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  const amount = (i: number, k: 'drAmt' | 'crAmt', label: string) => (
    <input className="input" aria-label={`${i + 1}行目 ${label}`} inputMode="numeric" placeholder="金額" value={lines[i][k]} disabled={!!answered} onChange={(e) => set(i, k, e.target.value)} />
  );

  return (
    <div className="stack">
      <div className="jinput">
        <div className="jrow jhead">
          <span style={{ gridColumn: 'span 2' }}>借方</span>
          <span className="jcr" style={{ gridColumn: 'span 2' }}>貸方</span>
        </div>
        {lines.map((_, i) => (
          <div key={i} className="jrow">
            {accountSelect(i, 'dr', '借方科目')}
            {amount(i, 'drAmt', '借方金額')}
            {accountSelect(i, 'cr', '貸方科目')}
            {amount(i, 'crAmt', '貸方金額')}
          </div>
        ))}
      </div>
      {!answered && (
        <>
          <button className="btn ghost small" style={{ alignSelf: 'flex-start', color: 'var(--blue)', padding: 0 }} onClick={() => setLines([...lines, emptyLine()])}>
            ＋ 行を追加
          </button>
          <button className="btn" disabled={!filled} onClick={() => onSubmit(gradeJournal(card, lines))}>
            答え合わせ
          </button>
        </>
      )}
    </div>
  );
}

function NumberInput({ card, answered, onSubmit }: InputProps<NumberCard>) {
  const [v, setV] = useState('');
  return (
    <div className="stack">
      <div className="field">
        <label htmlFor="num">答え（{card.answer.unit}）</label>
        <input id="num" className="input" inputMode="numeric" value={v} disabled={!!answered} onChange={(e) => setV(e.target.value)} style={{ fontSize: 20, fontWeight: 700 }} />
      </div>
      {!answered && (
        <button className="btn" disabled={v.trim() === ''} onClick={() => onSubmit(gradeNumber(card, v))}>
          答え合わせ
        </button>
      )}
    </div>
  );
}

function ChoiceInput({ card, answered, onSubmit }: InputProps<ChoiceCard>) {
  const [picked, setPicked] = useState<number | null>(null);
  const short = card.options.every((o) => o.length <= 2);
  return (
    <div className={short ? 'grid2' : 'stack'}>
      {card.options.map((o, i) => (
        <button
          key={i}
          className="pick"
          aria-pressed={picked === i}
          disabled={!!answered}
          style={short ? { fontSize: 24, fontWeight: 700, minHeight: 64 } : { textAlign: 'left', padding: '10px 14px', lineHeight: 1.5 }}
          onClick={() => {
            setPicked(i);
            onSubmit(gradeChoice(card, i));
          }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function FullInput({ card, answered, onSubmit }: InputProps<FullCard>) {
  const [shown, setShown] = useState(false);
  return (
    <div className="stack">
      {!shown && (
        <>
          <div className="note">紙やノートに解いてから「解答を見る」を押してください。</div>
          <button className="btn" onClick={() => setShown(true)}>
            解答を見る
          </button>
        </>
      )}
      {shown && (
        <div className="box">
          <table className="ans">
            <tbody>
              {card.answer.items.map((it, i) => (
                <tr key={i}>
                  <td>{it.label}</td>
                  <td style={{ whiteSpace: typeof it.value === 'number' ? 'nowrap' : 'normal' }}>
                    {typeof it.value === 'number' ? formatAmount(it.value) : it.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown && !answered && (
        <div className="stack">
          <div className="label">自己採点</div>
          <div className="grid3">
            {(['ok', 'partial', 'miss'] as Result[]).map((r) => (
              <button key={r} className="pick" onClick={() => onSubmit(r)}>
                {RESULT_LABEL[r]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** 自己採点の結果：全部できた→できた、半分以上→惜しい */
function ratioResult(good: number, total: number): Result {
  if (total === 0 || good === total) return 'ok';
  return good * 2 >= total ? 'partial' : 'miss';
}

function BlankInput({ card, answered, onSubmit }: InputProps<BlankCard>) {
  const n = card.answer.blanks.length;
  // 0=未表示 1=表示（できた） 2=間違えた
  const [state, setState] = useState<number[]>(() => Array(n).fill(0));
  const parts = card.prompt.split(/\{\{(\d+)\}\}/);
  const tap = (i: number) => {
    if (answered) return;
    setState((prev) => prev.map((v, k) => (k === i ? (v === 0 ? 1 : v === 1 ? 2 : 1) : v)));
  };
  const allOpen = state.every((v) => v > 0);
  const wrong = state.filter((v) => v === 2).length;
  return (
    <div className="stack">
      <div className="box pre" style={{ fontSize: 16, lineHeight: 2.1 }}>
        {parts.map((p, k) => {
          if (k % 2 === 0) return <span key={k}>{p}</span>;
          const i = Number(p) - 1;
          const st = state[i] ?? 0;
          const mark = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'[i] ?? String(i + 1);
          return (
            <button key={k} className={`blank${st === 1 ? ' open' : st === 2 ? ' open wrong' : ''}`} onClick={() => tap(i)} aria-label={st ? `${mark} ${card.answer.blanks[i]}` : `${mark} 答えを見る`}>
              {st ? card.answer.blanks[i] : mark}
            </button>
          );
        })}
      </div>
      {!answered && (
        <>
          {!allOpen && (
            <button className="btn line small" onClick={() => setState((prev) => prev.map((v) => (v === 0 ? 1 : v)))}>
              全部の答えを見る
            </button>
          )}
          {allOpen && <div className="sub small">間違えた空欄をタップしてオレンジにしてから、採点してください（間違い {wrong}／{n}）。</div>}
          <button className="btn" disabled={!allOpen} onClick={() => onSubmit(ratioResult(n - wrong, n))}>
            採点する
          </button>
        </>
      )}
    </div>
  );
}

function EssayInput({ card, answered, onSubmit }: InputProps<EssayCard>) {
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  const [got, setGot] = useState<boolean[]>(() => card.answer.keywords.map(() => false));
  const n = card.answer.keywords.length;
  return (
    <div className="stack">
      {!shown && (
        <>
          <textarea className="input" placeholder="ここに書く（頭の中で答えるだけでもOK）" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn" onClick={() => setShown(true)}>
            模範解答を見る
          </button>
        </>
      )}
      {shown && (
        <>
          {text && (
            <div className="note">
              <div className="label">自分の答え</div>
              <div className="pre">{text}</div>
            </div>
          )}
          <div className="box stack">
            <div className="label">模範解答</div>
            <div className="pre" style={{ fontSize: 15 }}>{card.answer.model}</div>
          </div>
          {n > 0 && (
            <div className="stack">
              <div className="label">書けたキーワードをタップ（{got.filter(Boolean).length}／{n}）</div>
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                {card.answer.keywords.map((k, i) => (
                  <button key={i} className="kw" aria-pressed={got[i]} disabled={!!answered} onClick={() => setGot((prev) => prev.map((v, j) => (j === i ? !v : v)))}>
                    {k}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!answered && (
            n > 0 ? (
              <button className="btn" onClick={() => onSubmit(ratioResult(got.filter(Boolean).length, n))}>
                採点する
              </button>
            ) : (
              <div className="grid3">
                {(['ok', 'partial', 'miss'] as Result[]).map((r) => (
                  <button key={r} className="pick" onClick={() => onSubmit(r)}>
                    {RESULT_LABEL[r]}
                  </button>
                ))}
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
