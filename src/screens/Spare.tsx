import { useMemo, useState } from 'react';
import type { Store } from '../lib/types';
import type { DrillPlan } from '../App';
import { candidates, reviewQueueCount, sumMinutes } from '../lib/sched';
import { today } from '../lib/dates';

const DURATIONS = [5, 15, 30];

/** 隙間時間：使える時間に合わせて、今やると良いものを選ぶ */
export function Spare({ store, onStart, onBack }: { store: Store; onStart: (p: DrillPlan) => void; onBack: () => void }) {
  const [duration, setDuration] = useState(5);
  const now = today();
  const cands = useMemo(() => candidates(store, duration, now), [store, duration, now]);
  const queue = reviewQueueCount(store, now);

  return (
    <main className="page has-tabs">
      <div className="topbar">
        <button className="btn ghost small" onClick={onBack} style={{ padding: 0 }}>
          ‹ メニュー
        </button>
        <div />
      </div>
      <div>
        <div className="sub">{store.settings.subject}</div>
        <h1 className="h1">隙間時間に解く</h1>
      </div>

      <div className="stack">
        <h2 className="h2">使える時間</h2>
        <div className="grid3">
          {DURATIONS.map((d) => (
            <button key={d} className="pick big" aria-pressed={duration === d} onClick={() => setDuration(d)}>
              {d}分
            </button>
          ))}
        </div>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <div className="between">
          <h2 className="h2">おすすめ</h2>
          {queue > 0 && <span className="sub small">復習待ち {queue}問</span>}
        </div>
        {cands.length === 0 && (
          <div className="box sub">
            {store.settings.subject}の問題がまだありません。設定の「カードを読み込む」から問題を追加してください。
          </div>
        )}
        {cands.map((c, i) => (
          <div key={c.kind} className={`cand${i === 0 ? ' first' : ''}`}>
            <div className="row">
              <span className={`tag ${c.kind}`}>{c.tag}</span>
              <span className="sub small">
                {c.lesson ? '解説・設例 → ' : ''}
                {c.cards.length}問 ・ 約{c.minutes}分
              </span>
            </div>
            <div className="title">{c.topic}</div>
            <div className="note">なぜ今これ？ {c.reason}</div>
            <button
              className={i === 0 ? 'btn' : 'btn line small'}
              onClick={() => onStart({ title: [...new Set(c.cards.map((x) => x.topic))].join('・'), cards: c.cards, plannedMinutes: Math.max(sumMinutes(c.cards), 1), lesson: c.lesson })}
            >
              これをやる（{c.minutes}分）
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
