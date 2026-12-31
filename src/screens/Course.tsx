import { useMemo, useState, type ReactNode } from 'react';
import type { Card, Lesson, Store } from '../lib/types';
import type { DrillPlan } from '../App';
import { buildCourse, CHUNK, nextStep, STEP_GUIDE_KEY, STEP_LABEL, unitTitle, type CourseStep, type CourseUnit } from '../lib/course';
import { STAGE_GUIDE } from '../lib/lessonTips';
import { sumMinutes } from '../lib/sched';
import { Tips } from './Tips';

/** 小問を先に、本番形式をあとに（教材の順番は保つ） */
function smallFirst(cards: Card[]): Card[] {
  return [...cards.filter((c) => c.format !== 'full'), ...cards.filter((c) => c.format === 'full')];
}

/** その段階を始めるための計画。lesson を渡すとその解説から */
export function planFor(unit: CourseUnit, step: CourseStep, lesson?: Lesson): DrillPlan | undefined {
  if (step.kind === 'text' || step.kind === 'example') {
    const l = lesson ?? step.todoLessons[0] ?? step.lessons[0];
    if (!l) return undefined;
    return { title: l.topic, cards: [], plannedMinutes: l.minutes, lesson: l, lessonStart: step.kind === 'example' ? 'examples' : 'read' };
  }
  const pool = step.todoCards.length ? step.todoCards : step.cards;
  // 本番形式は1問ずつ、それ以外は少しずつ
  // 本試験の問題は記述や計算が長いので1問ずつ
  const cards = step.kind === 'full' || step.kind === 'exam' ? pool.slice(0, 1) : smallFirst(pool).slice(0, CHUNK);
  return { title: `${unitTitle(unit)}（${STEP_LABEL[step.kind]}）`, cards, plannedMinutes: Math.max(1, sumMinutes(cards)) };
}

export function stepSummary(step: CourseStep): string {
  if (step.kind === 'text' || step.kind === 'example') return `${step.doneCount}/${step.total}論点`;
  return `${step.doneCount}/${step.total}問`;
}

const NUM = ['①', '②', '③', '④', '⑤', '⑥'];

export function Course({ store, onStart, onBack, top }: { store: Store; onStart: (p: DrillPlan) => void; onBack?: () => void; top?: ReactNode }) {
  const tracks = useMemo(() => buildCourse(store), [store]);
  const [track, setTrack] = useState(tracks[0]?.name ?? '計算');
  const current = tracks.find((t) => t.name === track) ?? tracks[0];
  const next = nextStep(tracks, current?.name);
  const [open, setOpen] = useState<string | null>(next?.unit.key ?? null);
  const [guide, setGuide] = useState<string | null>(null);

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
      {top}
      <div className="sub small">
        教材の回ごとに「①テキストの解説 → ②設例 → ③トレーニング → ④本番形式 → ⑤過去問・演習 → ⑥本試験」の順で進みます。①〜④が終わったら次の単元へ進み、⑤⑥はあとからでも解けます。各段階の「コツ」で、やり方と間違えやすい点を確認できます。
      </div>

      {tracks.length > 1 && (
        <div className="seg" role="group" aria-label="計算と理論">
          {tracks.map((t) => (
            <button key={t.name} aria-pressed={t.name === current?.name} onClick={() => setTrack(t.name)}>
              {t.name}
            </button>
          ))}
        </div>
      )}

      {!current && <div className="box sub">トレーニングやポイントチェックのカードを読み込むと、ここに教材の順番で並びます。</div>}

      {current?.units.map((u) => {
        const isNext = next?.unit.key === u.key;
        const isOpen = open === u.key;
        const doneSteps = u.steps.filter((s) => s.done).length;
        return (
          <div key={u.key} className={`course-unit${isNext ? ' next' : ''}`}>
            <button className="head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : u.key)}>
              <span className={`umark${u.done ? ' done' : ''}`} aria-hidden="true">
                {u.done ? '✓' : ''}
              </span>
              <span className="name">
                {unitTitle(u)}
                <span className="sub small" style={{ display: 'block', fontWeight: 400 }}>
                  {u.topics.slice(0, 4).join('・')}
                  {u.topics.length > 4 ? ` ほか${u.topics.length - 4}` : ''}
                </span>
              </span>
              {isNext && <span className="tag new">次はここ</span>}
              <span className="sub small">
                {doneSteps}/{u.steps.length}
              </span>
            </button>
            {isOpen && (
              <div className="stack" style={{ gap: 8 }}>
                {u.steps.map((s, i) => {
                  const gkey = `${u.key}|${s.kind}`;
                  const g = STAGE_GUIDE[STEP_GUIDE_KEY[s.kind]];
                  const plan = planFor(u, s);
                  const isNextStep = isNext && next?.step.kind === s.kind;
                  return (
                    <div key={s.kind} className="stack" style={{ gap: 6 }}>
                      <button className="stepbtn" onClick={() => plan && onStart(plan)} disabled={!plan} style={isNextStep ? { boxShadow: 'inset 0 0 0 2px var(--blue)' } : undefined}>
                        <span className={`mark${s.done ? ' done' : ''}`} aria-hidden="true">
                          {s.done ? '✓' : NUM[i]}
                        </span>
                        <span className="lbl">
                          {STEP_LABEL[s.kind]}
                          {s.kind === 'training' || s.kind === 'apply' ? (
                            <span className="meta" style={{ display: 'block' }}>
                              {s.todoCards.length ? `次の${Math.min(CHUNK, s.todoCards.length)}問を解く` : 'もう一度解く'}
                            </span>
                          ) : s.kind === 'exam' ? (
                            <span className="meta" style={{ display: 'block' }}>
                              {s.todoCards[0]?.source?.problem ?? s.cards[0]?.source?.problem}
                            </span>
                          ) : null}
                        </span>
                        <span className="meta">{stepSummary(s)}</span>
                      </button>
                      {(s.kind === 'text' || s.kind === 'example') && s.lessons.length > 1 && (
                        <div className="row" style={{ flexWrap: 'wrap', gap: 6, paddingLeft: 32 }}>
                          {s.lessons.map((l) => {
                            const done = !s.todoLessons.includes(l);
                            return (
                              <button key={l.id} className="chip" style={{ minHeight: 36, fontSize: 13, padding: '0 12px' }} onClick={() => onStart(planFor(u, s, l)!)}>
                                {l.topic}
                                {done ? ' ✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div style={{ paddingLeft: 32 }}>
                        {guide === gkey ? (
                          <Tips tips={g.how} pitfalls={g.pitfalls} title={`${g.title}のコツ`} />
                        ) : (
                          <button className="btn ghost small" style={{ padding: 0, minHeight: 32, fontSize: 13 }} onClick={() => setGuide(gkey)}>
                            {g.title}のコツ・間違えやすい点
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </main>
  );
}
