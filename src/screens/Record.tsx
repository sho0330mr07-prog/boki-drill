import { useState } from 'react';
import type { Attempt, Result, Session, StuckReason } from '../lib/types';
import { RESULT_LABEL, STUCK_LABEL, STUCK_REASONS } from '../lib/types';
import type { DrillPlan, Update } from '../App';
import type { CardResult } from './Drill';
import { newId } from '../lib/store';
import { addDays, formatMD, today } from '../lib/dates';

interface Props {
  plan: DrillPlan;
  results: CardResult[];
  seconds: number;
  update: Update;
  onDone: (msg: string) => void;
}

const SUB: Record<Result, string> = { ok: '次は7日後〜', partial: '次は3日後', miss: '次は明日' };
const STYLE: Record<Result, string> = { ok: 'ok', partial: 'partial', miss: 'miss' };

export function Record({ plan, results, seconds, update, onDone }: Props) {
  const okCount = results.filter((r) => r.result === 'ok').length;
  const partialCount = results.filter((r) => r.result === 'partial').length;
  const missCount = results.length - okCount - partialCount;
  const auto: Result = okCount === results.length ? 'ok' : okCount + partialCount * 0.5 >= results.length / 2 ? 'partial' : 'miss';
  const [result, setResult] = useState<Result>(auto);
  const [stuck, setStuck] = useState<StuckReason>(auto === 'ok' ? 'none' : 'calc');
  const [memo, setMemo] = useState('');
  const now = today();

  const save = () => {
    const sessionId = newId();
    const at = new Date().toISOString();
    const attempts: Attempt[] = results.map((r) => ({
      id: newId(),
      cardId: r.cardId,
      sessionId,
      at,
      result: r.result,
      seconds: r.seconds,
      stuck: r.result === 'ok' ? 'none' : stuck,
    }));
    const session: Session = {
      id: sessionId,
      at,
      plannedMinutes: plan.plannedMinutes,
      actualSeconds: seconds,
      cardIds: results.map((r) => r.cardId),
      result,
      stuck,
      memo: memo.trim(),
    };
    update((s) => ({ ...s, attempts: [...s.attempts, ...attempts], sessions: [...s.sessions, session] }));
    const firstReview = missCount ? addDays(now, 1) : partialCount ? addDays(now, 3) : addDays(now, 7);
    onDone(`記録しました。次の復習は${formatMD(firstReview)}から`);
  };

  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;

  return (
    <main className="page" style={{ gap: 18 }}>
      <div className="stack" style={{ gap: 4, paddingTop: 12 }}>
        <div className="sub">
          {plan.title} ・ {min}分{sec}秒
        </div>
        <h1 className="h1">おつかれさま！どうだった？</h1>
        <div className="sub">
          {results.length}問中 正解{okCount}・惜しい{partialCount}・不正解{missCount}
        </div>
      </div>

      <div className="grid3">
        {(['ok', 'partial', 'miss'] as Result[]).map((r) => (
          <button
            key={r}
            className={`fb ${result === r ? STYLE[r] : ''}`}
            aria-pressed={result === r}
            onClick={() => setResult(r)}
            style={{
              minHeight: 72,
              alignItems: 'center',
              justifyContent: 'center',
              border: `2px solid ${result === r ? 'currentColor' : 'var(--line)'}`,
              background: result === r ? undefined : 'var(--card)',
            }}
          >
            <span style={{ fontSize: 17, fontWeight: 700 }}>{RESULT_LABEL[r]}</span>
            <span style={{ fontSize: 11 }}>{SUB[r]}</span>
          </button>
        ))}
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <h2 className="h2">どこで止まった？</h2>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {STUCK_REASONS.map((r) => (
            <button key={r} className="chip" aria-pressed={stuck === r} onClick={() => setStuck(r)}>
              {STUCK_LABEL[r]}
            </button>
          ))}
        </div>
        <div className="sub small">不正解・惜しいだった問題にこの理由を付けて、苦手マップに反映します。</div>
      </div>

      <div className="field">
        <label htmlFor="memo" style={{ fontSize: 15 }}>
          ひとことメモ（任意）
        </label>
        <input id="memo" className="input" placeholder="例：利息の配分を定額にしてしまった" value={memo} onChange={(e) => setMemo(e.target.value)} />
      </div>

      <div className="note">
        次の復習日は問題ごとに自動で決まります（だめ→明日、惜しい→3日後、できた→7日後。続けてできると14日、30日、60日と伸びます）。
      </div>

      <div style={{ flex: 1 }} />
      <button className="btn" onClick={save}>
        記録してホームへ
      </button>
    </main>
  );
}
