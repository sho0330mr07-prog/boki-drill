import type { Store } from '../lib/types';
import { RESULT_LABEL, STUCK_LABEL } from '../lib/types';
import { addDays, dayOf, formatMD, formatMinutes, today, weekStart } from '../lib/dates';

export function History({ store }: { store: Store }) {
  const now = today();
  // 直近4週の学習時間
  const weeks = [0, 1, 2, 3].map((i) => {
    const start = addDays(weekStart(now), -7 * i);
    const end = addDays(start, 7);
    const min = store.sessions.filter((s) => dayOf(s.at) >= start && dayOf(s.at) < end).reduce((a, s) => a + s.actualSeconds, 0) / 60;
    return { start, min };
  });
  const max = Math.max(store.settings.weeklyTargetMinutes, ...weeks.map((w) => w.min));
  const cards = new Map(store.cards.map((c) => [c.id, c]));
  // この科目の問題を含む記録だけ
  const sessions = store.sessions.filter((s) => s.cardIds.some((id) => cards.has(id))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);

  return (
    <main className="page has-tabs">
      <div>
        <div className="sub">{store.settings.subject}</div>
        <h1 className="h1">学習の記録</h1>
      </div>

      <div className="box stack">
        <div style={{ fontSize: 14, fontWeight: 700 }}>週ごとの学習時間（全科目）</div>
        {weeks.map((w, i) => (
          <div key={w.start} className="stack" style={{ gap: 4 }}>
            <div className="between small">
              <span>{i === 0 ? '今週' : `${formatMD(w.start)}の週`}</span>
              <span className="sub">{formatMinutes(w.min)}</span>
            </div>
            <div className="bar">
              <div style={{ width: `${(w.min / max) * 100}%`, background: i === 0 ? 'var(--blue)' : '#8FA6E0' }} />
            </div>
          </div>
        ))}
        <div className="sub small">目標：週{formatMinutes(store.settings.weeklyTargetMinutes)}</div>
      </div>

      <h2 className="h2">最近の取り組み</h2>
      {sessions.length === 0 && <div className="box sub">まだ記録がありません。</div>}
      {sessions.length > 0 && (
        <div className="list">
          {sessions.map((s) => {
            const topics = [...new Set(s.cardIds.map((id) => cards.get(id)?.topic).filter(Boolean))].join('、');
            return (
              <div key={s.id} className="stack" style={{ gap: 2 }}>
                <div className="between">
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{topics || '（削除された問題）'}</span>
                  <span className={`tag ${s.result === 'ok' ? 'original' : s.result === 'partial' ? 'self' : 'review'}`}>{RESULT_LABEL[s.result]}</span>
                </div>
                <div className="sub small">
                  {formatMD(dayOf(s.at))} ・ {s.cardIds.length}問 ・ {formatMinutes(s.actualSeconds / 60)}
                  {s.stuck !== 'none' ? ` ・ ${STUCK_LABEL[s.stuck]}` : ''}
                </div>
                {s.memo && <div className="small">{s.memo}</div>}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
