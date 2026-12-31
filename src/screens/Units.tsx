import { useMemo, useState } from 'react';
import type { Card, Store } from '../lib/types';
import type { DrillPlan } from '../App';
import { cardStates, sumMinutes } from '../lib/sched';
import { lessonFor } from '../lib/lessons';

interface Unit {
  topic: string;
  cards: Card[];
  tried: number;
  ok: number;
  missed: Card[];
  fresh: Card[];
  full: Card[];
}

/** 小問を先に、本番形式をあとに（教材の順番は保つ） */
function smallFirst(cards: Card[]): Card[] {
  return [...cards.filter((c) => c.format !== 'full'), ...cards.filter((c) => c.format === 'full')];
}

export function Units({ store, onStart }: { store: Store; onStart: (p: DrillPlan) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const units = useMemo(() => {
    const states = cardStates(store);
    const m = new Map<string, Unit>();
    for (const c of store.cards) {
      let u = m.get(c.topic);
      if (!u) {
        u = { topic: c.topic, cards: [], tried: 0, ok: 0, missed: [], fresh: [], full: [] };
        m.set(c.topic, u);
      }
      const st = states.get(c.id)!;
      u.cards.push(c);
      if (c.format === 'full') u.full.push(c);
      if (!st.last) u.fresh.push(c);
      else {
        u.tried++;
        if (st.last.result === 'ok') u.ok++;
        else u.missed.push(c);
      }
    }
    return [...m.values()];
  }, [store]);

  const start = (topic: string, label: string, cards: Card[]) =>
    onStart({ title: `${topic}（${label}）`, cards: smallFirst(cards), plannedMinutes: Math.max(1, sumMinutes(cards)) });

  return (
    <main className="page has-tabs">
      <div>
        <div className="sub">簿記論</div>
        <h1 className="h1">単元別に解く</h1>
      </div>
      <div className="sub small">単元を選んで、問題だけを続けて解けます。小問のあとに本番形式の問題が出ます。</div>

      {units.length === 0 && <div className="box sub">問題がありません。設定の「カードを読み込む」から追加してください。</div>}

      <div className="list">
        {units.map((u) => {
          const pct = Math.round((u.tried / u.cards.length) * 100);
          const isOpen = open === u.topic;
          const lesson = lessonFor(u.topic);
          return (
            <div key={u.topic} style={{ padding: 0 }}>
              <button className="unit-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : u.topic)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{u.topic}</span>
                    {store.lessonsRead[u.topic] && <span className="sub small">解説済</span>}
                  </div>
                  <div className="sub small">
                    {u.cards.length}問 ・ 着手{u.tried} ・ できた{u.ok}
                    {u.missed.length ? ` ・ 要復習${u.missed.length}` : ''}
                  </div>
                  <div className="bar" style={{ height: 4, marginTop: 6 }}>
                    <div style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <span aria-hidden="true" style={{ color: 'var(--sub)', fontSize: 18 }}>{isOpen ? '−' : '＋'}</span>
              </button>
              {isOpen && (
                <div className="stack" style={{ padding: '0 16px 14px' }}>
                  <button className="btn small" onClick={() => start(u.topic, '全問', u.cards)}>
                    全部解く（{u.cards.length}問・約{sumMinutes(u.cards)}分）
                  </button>
                  <div className="grid3">
                    <button className="btn line small" style={{ fontSize: 13, padding: "0 4px" }} disabled={!u.fresh.length} onClick={() => start(u.topic, '未着手', u.fresh)}>
                      未着手 {u.fresh.length}
                    </button>
                    <button className="btn line small" style={{ fontSize: 13, padding: "0 4px" }} disabled={!u.missed.length} onClick={() => start(u.topic, '要復習', u.missed)}>
                      要復習 {u.missed.length}
                    </button>
                    <button className="btn line small" style={{ fontSize: 13, padding: "0 4px" }} disabled={!u.full.length} onClick={() => start(u.topic, '本番形式', u.full)}>
                      本番形式 {u.full.length}
                    </button>
                  </div>
                  {lesson && (
                    <button className="btn ghost small" style={{ color: 'var(--blue)' }} onClick={() => onStart({ title: u.topic, cards: [], plannedMinutes: lesson.minutes, lesson })}>
                      解説と設例を読む（約{lesson.minutes}分）
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
