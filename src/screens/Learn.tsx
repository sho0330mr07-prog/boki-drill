import { useState } from 'react';
import type { Store } from '../lib/types';
import type { DrillPlan } from '../App';
import { Course } from './Course';
import { Units } from './Units';

/** 学ぶ：テキストの順に進むか、教材の回を選んで解くか */
export function Learn({ store, onStart }: { store: Store; onStart: (p: DrillPlan) => void }) {
  const [mode, setMode] = useState<'course' | 'units'>('course');
  const top = (
    <>
      <div>
        <div className="sub">{store.settings.subject}</div>
        <h1 className="h1">学ぶ</h1>
      </div>
      <div className="seg" role="group" aria-label="学び方">
        <button aria-pressed={mode === 'course'} onClick={() => setMode('course')}>
          テキストの順に
        </button>
        <button aria-pressed={mode === 'units'} onClick={() => setMode('units')}>
          教材の回から選ぶ
        </button>
      </div>
    </>
  );
  return mode === 'course' ? <Course store={store} onStart={onStart} top={top} /> : <Units store={store} onStart={onStart} top={top} />;
}
