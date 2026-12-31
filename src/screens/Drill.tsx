import { useEffect, useRef, useState } from 'react';
import type { Card, ChoiceCard, FullCard, JournalCard, NumberCard, Result, Store } from '../lib/types';
import { ORIGIN_LABEL, RESULT_LABEL } from '../lib/types';
import type { DrillPlan, Update } from '../App';
import { accountOptions, formatAmount, gradeChoice, gradeJournal, gradeNumber, type LineInput } from '../lib/grade';
import { JournalTable } from './JournalTable';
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
  const cardStart = useRef(Date.now());
  const left = useCountdown(plan.plannedMinutes * 60);
  const card = plan.cards[index];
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
          </div>
        )}
        <h1 className="pre" style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>
          {card.prompt}
        </h1>
      </div>

      {card.format === 'journal' && <JournalInput key={card.id} card={card} answered={answered} onSubmit={submit} />}
      {card.format === 'number' && <NumberInput key={card.id} card={card} answered={answered} onSubmit={submit} />}
      {card.format === 'choice' && <ChoiceInput key={card.id} card={card} answered={answered} onSubmit={submit} />}
      {card.format === 'full' && <FullInput key={card.id} card={card} answered={answered} onSubmit={submit} />}

      {answered && (
        <>
          <Feedback card={card} result={answered} />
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

function Feedback({ card, result }: { card: Card; result: Result }) {
  const title = result === 'ok' ? '正解' : result === 'partial' ? '惜しい！' : '不正解';
  let answer: string | null = null;
  if (card.format === 'number') answer = `${formatAmount(card.answer.value)}${card.answer.unit}`;
  if (card.format === 'choice') answer = card.options[card.answer.index];
  return (
    <div className={`fb ${result}`} role="status">
      <div className="t">{card.format === 'full' ? `自己採点：${RESULT_LABEL[result]}` : title}</div>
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
  return (
    <div className="stack">
      {card.options.map((o, i) => (
        <button
          key={i}
          className="pick"
          aria-pressed={picked === i}
          disabled={!!answered}
          style={{ textAlign: 'left', padding: '10px 14px', lineHeight: 1.5 }}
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
