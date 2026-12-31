import { useMemo } from 'react';
import type { Store, Subject } from '../lib/types';
import { SUBJECTS } from '../lib/types';
import type { DrillPlan, Update } from '../App';
import { cardStates, sumMinutes, weakDrill } from '../lib/sched';
import { daysBetween, formatMinutes, today, weekStart } from '../lib/dates';
import { buildCourse, nextStep, STEP_LABEL, unitTitle } from '../lib/course';
import { planFor, stepSummary } from './Course';
import { IconPlus } from '../lib/icons';

export type HomePage = 'menu' | 'course' | 'spare' | 'guide';

interface Props {
  store: Store;
  update: Update;
  onStart: (p: DrillPlan) => void;
  onAdd: () => void;
  onPage: (p: HomePage) => void;
  onTab: (t: 'units' | 'weak' | 'history') => void;
}

/** ホーム：全体メニュー */
export function Home({ store, update, onStart, onAdd, onPage, onTab }: Props) {
  const setSubject = (subject: Subject) => update((s) => ({ ...s, settings: { ...s.settings, subject } }));
  const now = today();
  const left = daysBetween(now, store.settings.examDate);

  const ws = weekStart(now);
  const weekMin = store.sessions.filter((s) => s.at.slice(0, 10) >= ws).reduce((a, s) => a + s.actualSeconds, 0) / 60;
  const target = store.settings.weeklyTargetMinutes;
  const pct = Math.min(100, Math.round((weekMin / target) * 100));

  const tracks = useMemo(() => buildCourse(store), [store]);
  const next = nextStep(tracks);
  const nextPlan = next && planFor(next.unit, next.step);

  // 今日の復習：復習日が来た問題（本番形式以外）を古い順に10問まで
  const due = useMemo(
    () =>
      [...cardStates(store).values()]
        .filter((s) => s.due && s.due <= now && s.card.format !== 'full')
        .sort((a, b) => a.due!.localeCompare(b.due!))
        .map((s) => s.card),
    [store, now],
  );
  const weak = useMemo(() => weakDrill(store, 5, now), [store, now]);
  const courseDone = tracks.reduce((a, t) => a + t.units.filter((u) => u.done).length, 0);
  const courseAll = tracks.reduce((a, t) => a + t.units.length, 0);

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
          <h1 className="h1">メニュー</h1>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="sub small">本試験まで</div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>
            {left}
            <span style={{ fontSize: 14, fontWeight: 500 }}>日</span>
          </div>
        </div>
      </div>

      <div className="box stack" style={{ gap: 6 }}>
        <div className="between" style={{ fontSize: 13 }}>
          <span style={{ fontWeight: 500 }}>今週の学習</span>
          <span className="sub">
            {formatMinutes(weekMin)} / 目標{formatMinutes(target)}
          </span>
        </div>
        <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="今週の達成率">
          <div style={{ width: `${pct}%` }} />
        </div>
      </div>

      {next && nextPlan && (
        <div className="cand first">
          <div className="row">
            <span className="tag learn">続きから</span>
            <span className="sub small">
              {next.unit.track}・{unitTitle(next.unit)}
            </span>
          </div>
          <div className="title">
            {STEP_LABEL[next.step.kind]}
            {nextPlan.lesson ? `「${nextPlan.lesson.topic}」` : ''}
          </div>
          <div className="sub small">
            {stepSummary(next.step)}
            {nextPlan.cards.length ? ` ・ 今回${nextPlan.cards.length}問・約${sumMinutes(nextPlan.cards)}分` : nextPlan.lesson ? ` ・ 約${nextPlan.lesson.minutes}分` : ''}
          </div>
          <button className="btn" onClick={() => onStart(nextPlan)}>
            始める
          </button>
        </div>
      )}

      <div className="menu">
        <button onClick={() => onPage('course')}>
          <span className="t">テキストの順に学ぶ</span>
          <span className="d">解説 → 設例 → トレーニング → 過去問</span>
          {courseAll > 0 && <span className="d">{courseDone}/{courseAll}単元 完了</span>}
        </button>
        <button
          disabled={due.length === 0}
          onClick={() => {
            const cards = due.slice(0, 10);
            onStart({ title: '今日の復習', cards, plannedMinutes: Math.max(1, sumMinutes(cards)) });
          }}
        >
          <span className="t">今日の復習</span>
          <span className="d">復習日が来た問題</span>
          <span className="n">{due.length ? `${due.length}問` : 'なし'}</span>
        </button>
        <button onClick={() => onPage('spare')}>
          <span className="t">隙間時間</span>
          <span className="d">5・15・30分に合わせておすすめ</span>
        </button>
        <button onClick={() => onTab('weak')}>
          <span className="t">苦手対策</span>
          <span className="d">落とした論点を集中して</span>
          {weak.length > 0 && <span className="n">{weak.length}問あり</span>}
        </button>
        <button onClick={() => onTab('units')}>
          <span className="t">教材・単元から選ぶ</span>
          <span className="d">回ごとに全問・未着手・本番形式</span>
        </button>
        <button onClick={() => onPage('guide')}>
          <span className="t">進め方と解き方</span>
          <span className="d">各段階のコツ・本試験の時間配分</span>
        </button>
        <button onClick={() => onTab('history')}>
          <span className="t">記録</span>
          <span className="d">学習時間と正答率</span>
        </button>
        <button onClick={onAdd}>
          <span className="t">
            <IconPlus /> 問題を追加
          </span>
          <span className="d">自分で問題を作る</span>
        </button>
      </div>
    </main>
  );
}
