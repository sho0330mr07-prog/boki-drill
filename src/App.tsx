import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Card, Store } from './lib/types';
import { loadStore, requestPersist, saveStore } from './lib/store';
import { IconChart, IconGear, IconHome, IconTarget } from './lib/icons';
import { Home } from './screens/Home';
import { Drill, type CardResult } from './screens/Drill';
import { Record } from './screens/Record';
import { Weak } from './screens/Weak';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import { AddCard } from './screens/AddCard';

type Tab = 'home' | 'weak' | 'history' | 'settings';

export interface DrillPlan {
  title: string;
  cards: Card[];
  plannedMinutes: number;
}

type View =
  | { name: 'tab' }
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

  const startDrill = (plan: DrillPlan) => {
    if (plan.cards.length === 0) return;
    window.scrollTo(0, 0);
    setView({ name: 'drill', plan, startedAt: Date.now() });
  };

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
          store={store}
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
    { id: 'weak', label: '苦手', icon: <IconTarget /> },
    { id: 'history', label: '記録', icon: <IconChart /> },
    { id: 'settings', label: '設定', icon: <IconGear /> },
  ];

  return (
    <div className="app">
      {tab === 'home' && <Home store={store} onStart={startDrill} onAdd={() => setView({ name: 'add' })} />}
      {tab === 'weak' && <Weak store={store} onStart={startDrill} />}
      {tab === 'history' && <History store={store} />}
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
