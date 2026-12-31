import { useState } from 'react';
import type { Store, TheoryText } from '../lib/types';
import type { Update } from '../App';
import { readKey } from '../lib/memory';
import { today } from '../lib/dates';
import { lessonFor } from '../lib/lessons';
import { Marked } from './MemoSession';

interface Props {
  store: Store;
  update: Update;
  text: TheoryText;
  /** この項目のカード数（まだ解いていないもの） */
  freshCount: number;
  onBack: () => void;
  onStartNow: (textId: string) => void;
  onNext?: () => void;
}

/** 理論テキストの1項目を読む。読み終えたら、すぐに思い出す練習へ */
export function Reader({ store, update, text, freshCount, onBack, onStartNow, onNext }: Props) {
  const read = !!store.lessonsRead[readKey(text.id)];
  const [showDetail, setShowDetail] = useState(true);
  const overview = lessonFor(text.title, '財務諸表論') ?? lessonFor(text.subTitle, '財務諸表論');

  const markRead = () => update((s) => ({ ...s, lessonsRead: { ...s.lessonsRead, [readKey(text.id)]: today() } }));

  let part = '';
  return (
    <main className="page has-tabs">
      <div className="topbar">
        <button className="btn ghost small" onClick={onBack} style={{ padding: 0 }}>
          ‹ 戻る
        </button>
        <span className="sub small">
          P{text.pages[0]}〜{text.pages[1]}
        </span>
      </div>
      <div>
        <div className="sub">
          テーマ{text.theme} {text.themeTitle} › {text.subTitle}
        </div>
        <h1 className="h1" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={`imp imp-${text.imp}`}>{text.imp}</span>
          {text.title}
        </h1>
      </div>
      {!read && (
        <div className="note">
          まず意味をつかむつもりで通して読みます（暗記はまだしなくてよい）。太字は試験で問われやすい重要語です。読み終えたら、すぐに思い出す練習をすると記憶に残りやすくなります。
          {overview && <> 全体像は解説「{overview.topic}」でも確認できます。</>}
        </div>
      )}
      <label className="row small sub" style={{ gap: 6 }}>
        <input type="checkbox" checked={showDetail} onChange={(e) => setShowDetail(e.target.checked)} />
        「詳解」も表示する（理由や背景。理解のために読む）
      </label>

      <div className="box stack reader" style={{ gap: 10 }}>
        {text.blocks.map((b, i) => {
          if (b.t === 'label') part = b.text;
          if (!showDetail && part === '詳解') return null;
          if (b.t === 'label') return <div key={i} className={`part part-${b.text}`}>{b.text}</div>;
          if (b.t === 'h') return <h2 key={i}>{b.text}</h2>;
          if (b.t === 'fig')
            return (
              <details key={i} className="fig">
                <summary>{b.text}（図表はテキストで確認）</summary>
                <div className="sub small pre">{(b.lines ?? []).join('\n')}</div>
              </details>
            );
          return (
            <p key={i}>
              <Marked text={b.text} />
            </p>
          );
        })}
      </div>

      <div className="stack">
        {!read ? (
          <button className="btn" onClick={() => { markRead(); if (freshCount) onStartNow(text.id); }}>
            読み終えた → すぐに思い出す（{freshCount}枚）
          </button>
        ) : (
          freshCount > 0 && (
            <button className="btn" onClick={() => onStartNow(text.id)}>
              この項目のまだ解いていない{freshCount}枚を解く
            </button>
          )
        )}
        {!read && (
          <button className="btn ghost small" onClick={markRead}>
            読み終えた（練習は後で）
          </button>
        )}
        {onNext && (
          <button className="btn line small" onClick={onNext}>
            次の項目へ
          </button>
        )}
      </div>
    </main>
  );
}
