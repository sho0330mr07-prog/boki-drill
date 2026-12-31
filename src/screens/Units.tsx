import { useMemo, useState } from 'react';
import type { Card, Store } from '../lib/types';
import type { DrillPlan } from '../App';
import { cardStates, sumMinutes } from '../lib/sched';
import { lessonFor } from '../lib/lessons';

interface Unit {
  key: string;
  /** 教材名（見出し） */
  group: string;
  name: string;
  round: number;
  cards: Card[];
  tried: number;
  ok: number;
  missed: Card[];
  fresh: Card[];
  full: Card[];
  topics: string[];
  problems: number[];
}

/** 小問を先に、本番形式をあとに（教材の順番は保つ） */
function smallFirst(cards: Card[]): Card[] {
  return [...cards.filter((c) => c.format !== 'full'), ...cards.filter((c) => c.format === 'full')];
}

function problemNo(c: Card): number | undefined {
  const m = c.source?.problem?.match(/^問題(\d+)/);
  return m ? Number(m[1]) : undefined;
}

export function Units({ store, onStart }: { store: Store; onStart: (p: DrillPlan) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const units = useMemo(() => {
    const states = cardStates(store);
    const decks = new Map(store.decks.map((d, i) => [d.id, { d, i }]));
    const m = new Map<string, Unit>();
    for (const c of store.cards) {
      // 回が分かる教材は「教材＋回」、それ以外（自作・サンプル）はファイルごと
      const key = c.round ? `${c.material ?? ''}|${c.round}|${c.unitName ?? ''}` : `deck|${c.deck}`;
      let u = m.get(key);
      if (!u) {
        const deck = decks.get(c.deck);
        u = {
          key,
          group: c.round ? c.material ?? '教材' : 'その他',
          name: c.unitName ?? (c.round ? `第${c.round}回` : undefined) ?? deck?.d.name ?? (c.deck === 'self' ? '自分で追加した問題' : c.deck),
          round: c.round ?? 1000 + (deck?.i ?? 0),
          cards: [],
          tried: 0,
          ok: 0,
          missed: [],
          fresh: [],
          full: [],
          topics: [],
          problems: [],
        };
        m.set(key, u);
      }
      const st = states.get(c.id)!;
      u.cards.push(c);
      if (!u.topics.includes(c.topic)) u.topics.push(c.topic);
      const no = problemNo(c);
      if (no !== undefined) u.problems.push(no);
      if (c.format === 'full') u.full.push(c);
      if (!st.last) u.fresh.push(c);
      else {
        u.tried++;
        if (st.last.result === 'ok') u.ok++;
        else u.missed.push(c);
      }
    }
    const list = [...m.values()].sort((a, b) => (a.group === 'その他' ? 1 : 0) - (b.group === 'その他' ? 1 : 0) || a.group.localeCompare(b.group) || a.round - b.round);
    const groups: { group: string; units: Unit[] }[] = [];
    for (const u of list) {
      const g = groups[groups.length - 1];
      if (g && g.group === u.group) g.units.push(u);
      else groups.push({ group: u.group, units: [u] });
    }
    return groups;
  }, [store]);

  const start = (u: Unit, label: string, cards: Card[]) =>
    onStart({ title: `${u.name}（${label}）`, cards: smallFirst(cards), plannedMinutes: Math.max(1, sumMinutes(cards)) });

  const small = { fontSize: 13, padding: '0 4px' };

  return (
    <main className="page has-tabs">
      <div>
        <div className="sub">{store.settings.subject}</div>
        <h1 className="h1">単元別に解く</h1>
      </div>
      <div className="sub small">教材の回（テーマ）を選んで、問題だけを続けて解けます。小問のあとに本番形式の問題が出ます。</div>

      {units.length === 0 && <div className="box sub">問題がありません。設定の「カードを読み込む」から追加してください。</div>}

      {units.map((g) => (
        <section key={g.group} className="stack">
          <h2 className="h2">{g.group}</h2>
          <div className="list">
            {g.units.map((u) => {
              const pct = Math.round((u.tried / u.cards.length) * 100);
              const isOpen = open === u.key;
              const range = u.problems.length ? `問題${Math.min(...u.problems)}〜${Math.max(...u.problems)}` : '';
              const lessons = [...new Set(u.topics.map((t) => lessonFor(t, store.settings.subject)).filter((l) => l !== undefined))];
              return (
                <div key={u.key} style={{ padding: 0 }}>
                  <button className="unit-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : u.key)}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 15 }}>{u.name}</span>
                        {range && <span className="sub small">{range}</span>}
                      </div>
                      <div className="sub small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {u.topics.join('・')}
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
                      <button className="btn small" onClick={() => start(u, '全問', u.cards)}>
                        全部解く（{u.cards.length}問・約{sumMinutes(u.cards)}分）
                      </button>
                      <div className="grid3">
                        <button className="btn line small" style={small} disabled={!u.fresh.length} onClick={() => start(u, '未着手', u.fresh)}>
                          未着手 {u.fresh.length}
                        </button>
                        <button className="btn line small" style={small} disabled={!u.missed.length} onClick={() => start(u, '要復習', u.missed)}>
                          要復習 {u.missed.length}
                        </button>
                        <button className="btn line small" style={small} disabled={!u.full.length} onClick={() => start(u, '本番形式', u.full)}>
                          本番形式 {u.full.length}
                        </button>
                      </div>
                      {lessons.length > 0 && (
                        <div className="stack" style={{ gap: 6, marginTop: 4 }}>
                          <div className="label">解説と設例を読む</div>
                          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                            {lessons.map((l) => (
                              <button
                                key={l.id}
                                className="chip"
                                style={{ minHeight: 36, fontSize: 13, padding: '0 12px' }}
                                onClick={() => onStart({ title: l.topic, cards: [], plannedMinutes: l.minutes, lesson: l })}
                              >
                                {l.topic}
                                {store.lessonsRead[l.topic] ? ' ✓' : ''}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
