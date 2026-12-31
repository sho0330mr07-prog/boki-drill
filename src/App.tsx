import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Card, Lesson, Store } from './lib/types';
import { loadStore, requestPersist, saveStore } from './lib/store';
import { IconBook, IconChart, IconGear, IconHome, IconTarget } from './lib/icons';
import type { Attempt } from './lib/types';
import { Home, type HomePage } from './screens/Home';
import { Trends } from './screens/Trends';
import { Course } from './screens/Course';
import { Spare } from './screens/Spare';
import { Guide } from './screens/Guide';
import { lessonFor } from './lib/lessons';
import { textKey } from './lib/course';
import { Drill, type CardResult } from './screens/Drill';
import { Weak } from './screens/Weak';
import { Memo } from './screens/Memo';
import { MemoSession } from './screens/MemoSession';
import type { MemoItem } from './lib/memory';
import { newId } from './lib/store';
import { Settings } from './screens/Settings';
import { AddCard } from './screens/AddCard';
import { Units } from './screens/Units';
import { LessonView } from './screens/LessonView';
import { today } from './lib/dates';

type Tab = 'home' | 'memo' | 'units' | 'weak' | 'settings';

export interface DrillPlan {
  title: string;
  cards: Card[];
  /** 問題の目安時間（解説の時間は含めない） */
  plannedMinutes: number;
  /** 問題の前に読む解説 */
  lesson?: Lesson;
  /** 解説をどこから始めるか（設例から始めるとき 'examples'） */
  lessonStart?: 'read' | 'examples';
}

type View =
  | { name: 'tab' }
  | { name: 'lesson'; plan: DrillPlan; startedAt: number }
  | { name: 'drill'; plan: DrillPlan; startedAt: number }
  | { name: 'memo'; queue: MemoItem[]; title: string }
  | { name: 'add' };

export type Update = (fn: (s: Store) => Store) => void;

export function App() {
  const [store, setStore] = useState<Store>(loadStore);
  const [tab, setTab] = useState<Tab>('home');
  const [homePage, setHomePage] = useState<HomePage>('menu');
  const [openText, setOpenText] = useState<string | null>(null);
  const [view, setView] = useState<View>({ name: 'tab' });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void requestPersist();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const update: Update = useCallback((fn) => {
    setStore((prev) => {
      const next = fn(prev);
      try {
        saveStore(next);
      } catch {
        setToast('保存できませんでした。端末の空き容量を確認してください');
      }
      return next;
    });
  }, []);

  // 今選んでいる科目の問題だけを見せる（学習記録や設定は共通）
  const sub = useMemo(() => ({ ...store, cards: store.cards.filter((c) => c.subject === store.settings.subject && c.format !== 'recall') }), [store]);

  // 問題を解き終えたら、結果だけ保存する（学習時間などの記録はとらない）
  const saveResults = (results: CardResult[]) => {
    const at = new Date().toISOString();
    const attempts: Attempt[] = results.map((r) => ({ id: newId(), cardId: r.cardId, sessionId: 'drill', at, result: r.result, seconds: r.seconds, stuck: 'none' }));
    update((s) => ({ ...s, attempts: [...s.attempts, ...attempts] }));
    const ok = results.filter((r) => r.result === 'ok').length;
    setView({ name: 'tab' });
    setToast(`${results.length}問中 ${ok}問できました。次の復習日は自動で決めました`);
    window.scrollTo(0, 0);
  };

  const startDrill = (plan: DrillPlan) => {
    window.scrollTo(0, 0);
    if (plan.lesson) return setView({ name: 'lesson', plan, startedAt: Date.now() });
    if (plan.cards.length === 0) return;
    setView({ name: 'drill', plan, startedAt: Date.now() });
  };

  if (view.name === 'lesson') {
    const { plan, startedAt } = view;
    const lesson = plan.lesson!;
    return (
      <div className="app">
        <LessonView
          lesson={lesson}
          problemCount={plan.cards.length}
          startStep={plan.lessonStart}
          notes={store.notes.filter((n) => n.topic === lesson.topic || lesson.aliases?.includes(n.topic) || lessonFor(n.topic, lesson.subject)?.topic === lesson.topic)}
          onRead={() => update((s) => (s.lessonsRead[textKey(lesson.topic)] ? s : { ...s, lessonsRead: { ...s.lessonsRead, [textKey(lesson.topic)]: today() } }))}
          onClose={() => setView({ name: 'tab' })}
          onDone={() => {
            update((s) => ({ ...s, lessonsRead: { ...s.lessonsRead, [lesson.topic]: today(), [textKey(lesson.topic)]: s.lessonsRead[textKey(lesson.topic)] ?? today() } }));
            window.scrollTo(0, 0);
            if (plan.cards.length) setView({ name: 'drill', plan, startedAt });
            else {
              setView({ name: 'tab' });
              setToast(`「${lesson.topic}」の解説を読みました`);
            }
          }}
        />
      </div>
    );
  }

  if (view.name === 'drill') {
    return (
      <div className="app">
        <Drill
          plan={view.plan}
          store={store}
          update={update}
          onQuit={() => setView({ name: 'tab' })}
          onFinish={saveResults}
        />
      </div>
    );
  }

  if (view.name === 'memo') {
    return (
      <div className="app">
        <MemoSession
          store={store}
          update={update}
          queue={view.queue}
          title={view.title}
          onOpenText={(id) => { setOpenText(id); setTab('memo'); setView({ name: 'tab' }); }}
          onClose={(msg) => {
            setView({ name: 'tab' });
            if (msg) setToast(msg);
            window.scrollTo(0, 0);
          }}
        />
      </div>
    );
  }

  if (view.name === 'add') {
    return (
      <div className="app">
        <AddCard
          store={sub}
          update={update}
          onClose={(msg) => {
            setView({ name: 'tab' });
            if (msg) setToast(msg);
          }}
        />
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: 'home', label: 'ホーム', icon: <IconHome /> },
    ...(store.settings.subject === '財務諸表論' ? [{ id: 'memo' as Tab, label: '理論暗記', icon: <IconChart /> }] : []),
    { id: 'units', label: '単元', icon: <IconBook /> },
    { id: 'weak', label: '苦手', icon: <IconTarget /> },
    { id: 'settings', label: '設定', icon: <IconGear /> },
  ];

  return (
    <div className="app">
      {tab === 'home' && homePage === 'menu' && (
        <Home
          store={sub}
          update={update}
          onStart={startDrill}
          onAdd={() => setView({ name: 'add' })}
          onPage={(p) => { setHomePage(p); window.scrollTo(0, 0); }}
          onTab={(t) => { setTab(t); window.scrollTo(0, 0); }}
          onMemo={() => { setTab('memo'); window.scrollTo(0, 0); }}
        />
      )}
      {tab === 'home' && homePage === 'course' && <Course store={sub} onStart={startDrill} onBack={() => setHomePage('menu')} />}
      {tab === 'home' && homePage === 'spare' && <Spare store={sub} onStart={startDrill} onBack={() => setHomePage('menu')} />}
      {tab === 'home' && homePage === 'trends' && <Trends store={store} onStart={startDrill} onBack={() => setHomePage('menu')} />}
      {tab === 'home' && homePage === 'guide' && <Guide store={store} onBack={() => setHomePage('menu')} />}
      {tab === 'units' && <Units store={sub} onStart={startDrill} />}
      {tab === 'weak' && <Weak store={sub} onStart={startDrill} />}
      {tab === 'memo' && (
        <Memo
          store={store}
          update={update}
          openText={openText}
          setOpenText={(id) => { setOpenText(id); window.scrollTo(0, 0); }}
          onSession={(queue, title) => { if (queue.length) { window.scrollTo(0, 0); setView({ name: 'memo', queue, title }); } }}
        />
      )}
      {tab === 'settings' && <Settings store={store} update={update} notify={setToast} onAdd={() => setView({ name: 'add' })} />}
      <nav className="tabs" aria-label="メニュー">
        <div>
          {tabs.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => { if (t.id === 'home' && tab === 'home') setHomePage('menu'); setTab(t.id); window.scrollTo(0, 0); }}>
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
