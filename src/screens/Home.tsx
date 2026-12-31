import { useMemo } from 'react';
import type { Store, Subject } from '../lib/types';
import { SUBJECTS } from '../lib/types';
import type { DrillPlan, Update } from '../App';
import { cardStates, sumMinutes, weakDrill } from '../lib/sched';
import { daysBetween, today } from '../lib/dates';
import { memoPlan } from '../lib/memory';
import { buildCourse, nextStep, STEP_LABEL, unitTitle } from '../lib/course';
import { planFor, stepSummary } from './Course';
import { IconPlus } from '../lib/icons';

export type HomePage = 'menu' | 'course' | 'spare' | 'guide' | 'trends';

interface Props {
  store: Store;
  update: Update;
  onStart: (p: DrillPlan) => void;
  onAdd: () => void;
  onPage: (p: HomePage) => void;
  onTab: (t: 'units' | 'weak') => void;
  onMemo: () => void;
}

/** ホーム：全体メニュー */
export function Home({ store, update, onStart, onAdd, onPage, onTab, onMemo }: Props) {
  const setSubject = (subject: Subject) => update((s) => ({ ...s, settings: { ...s.settings, subject } }));
  const now = today();
  const left = daysBetween(now, store.settings.examDate);
  const isZaihyo = store.settings.subject === '財務諸表論';
  const memo = useMemo(() => (isZaihyo && store.texts.length ? memoPlan(store, now) : undefined), [store, now, isZaihyo]);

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

      {memo && (
        <div className="cand first">
          <div className="row">
            <span className="tag review">理論の暗記</span>
            <span className="sub small">
              復習 {memo.due.length}枚 ・ 新しい {memo.fresh.length}枚 ・ 未読 {memo.unread.length}項目
            </span>
          </div>
          <div className="title">{memo.due.length + memo.fresh.length > 0 ? `今日の暗記 ${Math.min(20, memo.due.length + memo.fresh.length)}枚` : memo.unread.length ? '次の項目を読む' : '今日の分は終わり'}</div>
          <button className="btn" onClick={onMemo}>
            暗記へ
          </button>
        </div>
      )}

      {next && nextPlan && (
        <div className={memo ? 'cand' : 'cand first'}>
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
          <span className="t">{isZaihyo ? 'テキストの順に学ぶ（計算）' : 'テキストの順に学ぶ'}</span>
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
        <button onClick={() => onPage('trends')}>
          <span className="t">本試験の出題傾向</span>
          <span className="d">第69〜76回で何がよく出たか</span>
        </button>
        <button onClick={() => onPage('guide')}>
          <span className="t">進め方と解き方</span>
          <span className="d">各段階のコツ・本試験の時間配分</span>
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
