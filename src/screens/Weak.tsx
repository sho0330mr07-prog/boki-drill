import { useMemo } from 'react';
import type { StuckReason, Store } from '../lib/types';
import { STUCK_LABEL } from '../lib/types';
import type { DrillPlan } from '../App';
import { topicStats, weakDrill } from '../lib/sched';
import { addDays, dayOf, today } from '../lib/dates';

const COLORS: Partial<Record<StuckReason, string>> = {
  calc: '#A8481A',
  slow: '#2450C8',
  time: '#8FA6E0',
  theory: '#7A3FB0',
  not_started: '#C9CED8',
};

const ADVICE: Partial<Record<StuckReason, string>> = {
  calc: '計算ミスが一番多い。答え合わせの前に、検算（借方と貸方の合計、端数処理）を1回はさむ。',
  slow: '「遅い」が一番多い。同じ論点の細かい問題を続けて解き、手順を体に覚えさせる。',
  time: '時間配分が課題。本番形式の問題で、目安時間を決めてから解く。',
  theory: '理論が書けない。キーワードだけでも声に出して再現する。',
  not_started: '未修の論点が多い。まずはテキストで全体像をつかむ。',
};

export function Weak({ store, onStart, onBack }: { store: Store; onStart: (p: DrillPlan) => void; onBack?: () => void }) {
  const now = today();
  const stats = useMemo(() => topicStats(store, 30, now), [store, now]);
  const tried = stats.filter((s) => s.total > 0).sort((a, b) => a.rate - b.rate);

  const since = addDays(now, -30);
  const stuckCount = new Map<StuckReason, number>();
  for (const a of store.attempts) {
    if (a.result === 'ok' || a.stuck === 'none' || dayOf(a.at) < since) continue;
    stuckCount.set(a.stuck, (stuckCount.get(a.stuck) ?? 0) + 1);
  }
  const stuckTotal = [...stuckCount.values()].reduce((a, b) => a + b, 0);
  const stuckList = [...stuckCount.entries()].sort((a, b) => b[1] - a[1]);
  const drill = useMemo(() => weakDrill(store, 5, now), [store, now]);

  return (
    <main className="page has-tabs">
      {onBack && (
        <div className="topbar">
          <button className="btn ghost small" onClick={onBack} style={{ padding: 0 }}>
            ‹ ホーム
          </button>
          <div />
        </div>
      )}
      <div>
        <div className="sub">{store.settings.subject} ・ 直近30日</div>
        <h1 className="h1">苦手マップ</h1>
      </div>

      {stuckTotal === 0 && tried.length === 0 && (
        <div className="box sub">まだ記録がありません。問題を解いて記録すると、ここに苦手な論点と止まった理由が出ます。</div>
      )}

      {stuckTotal > 0 && (
        <div className="box stack" style={{ gap: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>止まった理由の内訳</div>
          <div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }} aria-hidden="true">
            {stuckList.map(([r, n]) => (
              <div key={r} style={{ width: `${(n / stuckTotal) * 100}%`, background: COLORS[r] ?? '#C9CED8' }} />
            ))}
          </div>
          <div className="grid2 small">
            {stuckList.map(([r, n]) => (
              <div key={r} className="row" style={{ gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: COLORS[r] ?? '#C9CED8', flex: 'none' }} />
                {STUCK_LABEL[r]} {Math.round((n / stuckTotal) * 100)}％（{n}回）
              </div>
            ))}
          </div>
          {ADVICE[stuckList[0][0]] && <div className="warn">{ADVICE[stuckList[0][0]]}</div>}
        </div>
      )}

      {tried.length > 0 && (
        <>
          <div className="between">
            <h2 className="h2">論点ごとの正答率</h2>
            <span className="sub small">苦手な順</span>
          </div>
          <div className="list">
            {tried.map((s) => {
              const cls = s.rate < 60 ? 'bad' : s.rate < 80 ? 'mid' : 'good';
              const top = Object.entries(s.stuck).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
              return (
                <div key={s.topic} className="row" style={{ gap: 12 }}>
                  <div className={`rate ${cls}`}>{s.rate}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{s.topic}</div>
                    <div className="sub small">
                      {s.total}回 ・ 着手 {s.triedCards}/{s.cardCount}問
                      {top ? ` ・ ${STUCK_LABEL[top[0] as StuckReason]}×${top[1]}` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="sub small">左の数字は正答率（％、惜しいは半分で計算）</div>
        </>
      )}

      <button
        className="btn dark"
        disabled={drill.length === 0}
        onClick={() => onStart({ title: '苦手だけ集中', cards: drill, plannedMinutes: Math.max(5, drill.reduce((a, c) => a + c.minutes, 0)) })}
      >
        苦手だけ集中モード（{drill.length}問）
      </button>
    </main>
  );
}
