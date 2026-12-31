import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Card, Lesson, Store } from './lib/types';
import { loadStore, requestPersist, saveStore } from './lib/store';
import { IconBook, IconChart, IconGear, IconHome, IconTarget } from './lib/icons';
import { Home } from './screens/Home';
import { Drill, type CardResult } from './screens/Drill';
import { Record } from './screens/Record';
import { Weak } from './screens/Weak';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import { AddCard } from './screens/AddCard';
import { Units } from './screens/Units';
import { LessonView } from './screens/LessonView';
import { today } from './lib/dates';

type Tab = 'home' | 'units' | 'weak' | 'history' | 'settings';

export interface DrillPlan {
  title: string;
  cards: Card[];
  /** 問題の目安時間（解説の時間は含めない） */
  plannedMinutes: number;
  /** 問題の前に読む解説 */
  lesson?: Lesson;
}

type View =
  | { name: 'tab' }
  | { name: 'lesson'; plan: DrillPlan; startedAt: number }
  | { name: 'drill'; plan: DrillPlan; startedAt: number }
  | { name: 'record'; plan: DrillPlan; results: CardResult[]; seconds: number }
  | { name: 'add' };

export type Update = (fn: (s: Store) => Store) => void;

export function App() {
  const [store, setStore] = useState<Store>(loadStore);
  const [tab, setTab] = useState<Tab>('home');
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
  const sub = useMemo(() => ({ ...store, cards: store.cards.filter((c) => c.subject === store.settings.subject) }), [store]);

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
          onClose={() => setView({ name: 'tab' })}
          onDone={() => {
            update((s) => ({ ...s, lessonsRead: { ...s.lessonsRead, [lesson.topic]: today() } }));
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
          onFinish={(results) =>
            setView({ name: 'record', plan: view.plan, results, seconds: Math.round((Date.now() - view.startedAt) / 1000) })
          }
        />
      </div>
    );
  }

  if (view.name === 'record') {
    return (
      <div className="app">
        <Record
          plan={view.plan}
          results={view.results}
          seconds={view.seconds}
          update={update}
          onDone={(msg) => {
            setView({ name: 'tab' });
            setTab('home');
            setToast(msg);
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
    { id: 'units', label: '単元', icon: <IconBook /> },
    { id: 'weak', label: '苦手', icon: <IconTarget /> },
    { id: 'history', label: '記録', icon: <IconChart /> },
    { id: 'settings', label: '設定', icon: <IconGear /> },
  ];

  return (
    <div className="app">
      {tab === 'home' && <Home store={sub} update={update} onStart={startDrill} onAdd={() => setView({ name: 'add' })} />}
      {tab === 'units' && <Units store={sub} onStart={startDrill} />}
      {tab === 'weak' && <Weak store={sub} onStart={startDrill} />}
      {tab === 'history' && <History store={sub} />}
      {tab === 'settings' && <Settings store={store} update={update} notify={setToast} onAdd={() => setView({ name: 'add' })} />}
      <nav className="tabs" aria-label="メニュー">
        <div>
          {tabs.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => { setTab(t.id); window.scrollTo(0, 0); }}>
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
