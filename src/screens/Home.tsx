import { useMemo, useState } from 'react';
import type { Store, Subject } from '../lib/types';
import { SUBJECTS } from '../lib/types';
import type { DrillPlan, Update } from '../App';
import { candidates, reviewQueueCount, sumMinutes } from '../lib/sched';
import { daysBetween, formatMinutes, today, weekStart } from '../lib/dates';
import { IconPlus } from '../lib/icons';

const DURATIONS = [5, 15, 30];

export function Home({ store, update, onStart, onAdd }: { store: Store; update: Update; onStart: (p: DrillPlan) => void; onAdd: () => void }) {
  const setSubject = (subject: Subject) => update((s) => ({ ...s, settings: { ...s.settings, subject } }));
  const [duration, setDuration] = useState(5);
  const now = today();
  const cands = useMemo(() => candidates(store, duration, now), [store, duration, now]);
  const left = daysBetween(now, store.settings.examDate);

  const ws = weekStart(now);
  const weekMin = store.sessions.filter((s) => s.at.slice(0, 10) >= ws).reduce((a, s) => a + s.actualSeconds, 0) / 60;
  const target = store.settings.weeklyTargetMinutes;
  const pct = Math.min(100, Math.round((weekMin / target) * 100));
  const daysLeftInWeek = 7 - daysBetween(ws, now);
  const perDay = Math.max(0, Math.ceil((target - weekMin) / daysLeftInWeek));
  const queue = reviewQueueCount(store, now);

  return (
    <main className="page has-tabs">
      <div className="seg" role="group" aria-label="科目">
        {SUBJECTS.map((s) => (
          <button key={s} aria-pressed={store.settings.subject === s} onClick={() => setSubject(s)}>
            {s === '財務諸表論' ? '財表' : s}
          </button>
        ))}
      </div>
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div>
          <div className="sub">{store.settings.subject}</div>
          <h1 className="h1">今日もコツコツ</h1>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="sub small">本試験まで</div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>
            {left}
            <span style={{ fontSize: 14, fontWeight: 500 }}>日</span>
          </div>
        </div>
      </div>

      <div className="box stack">
        <div className="between" style={{ fontSize: 13 }}>
          <span style={{ fontWeight: 500 }}>今週の学習</span>
          <span className="sub">
            {formatMinutes(weekMin)} / 目標{formatMinutes(target)}
          </span>
        </div>
        <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="今週の達成率">
          <div style={{ width: `${pct}%` }} />
        </div>
        <div className="small" style={{ color: pct >= 100 ? 'var(--green-ink)' : 'var(--orange)' }}>
          {pct >= 100 ? '今週の目標を達成しました' : `目標まで残り${formatMinutes(target - weekMin)}。1日あと${formatMinutes(perDay)}`}
        </div>
      </div>

      <div className="stack">
        <h2 className="h2">今、何分ある？</h2>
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
          <h2 className="h2">次にやること</h2>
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

      <button className="btn ghost" onClick={onAdd}>
        <IconPlus />
        <span style={{ marginLeft: 6 }}>問題を追加</span>
      </button>
    </main>
  );
}
