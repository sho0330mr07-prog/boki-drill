import { useState } from 'react';
import type { Note, Ref } from '../lib/types';

interface Props {
  tips?: string[];
  pitfalls?: string[];
  refs?: Ref[];
  /** 端末に取り込んだメモ（講義録など） */
  notes?: Note[];
  /** 最初は閉じておく（問題を解いた後など） */
  collapsible?: boolean;
  title?: string;
}

/** 解き方のコツ・間違えやすいポイント・出典をまとめて表示する */
export function Tips({ tips = [], pitfalls = [], refs = [], notes = [], collapsible, title = '解き方のコツと間違えやすい点' }: Props) {
  const [open, setOpen] = useState(!collapsible);
  const noteTips = notes.filter((n) => n.kind === 'tip');
  const notePits = notes.filter((n) => n.kind === 'pitfall');
  if (tips.length + pitfalls.length + notes.length === 0) return null;

  if (!open) {
    return (
      <button className="btn line small" onClick={() => setOpen(true)} aria-expanded={false}>
        {title}を見る
      </button>
    );
  }
  return (
    <div className="stack" style={{ gap: 10 }}>
      {(tips.length > 0 || noteTips.length > 0) && (
        <section className="tipbox tip" aria-label="解き方のコツ">
          <h2>解き方のコツ</h2>
          <ul>
            {tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
            {noteTips.map((n) => (
              <li key={n.id}>
                {n.text}
                <span className="from">{n.source ?? '講義録より'}（端末内のみ）</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(pitfalls.length > 0 || notePits.length > 0) && (
        <section className="tipbox pit" aria-label="間違えやすいポイント">
          <h2>間違えやすいポイント</h2>
          <ul>
            {pitfalls.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
            {notePits.map((n) => (
              <li key={n.id}>
                {n.text}
                <span className="from">{n.source ?? '講義録より'}（端末内のみ）</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {refs.length > 0 && (
        <div className="note">
          出典・確認先：
          {refs.map((r, i) => (
            <span key={i}>
              {i > 0 && ' ／ '}
              {r.url ? (
                <a href={r.url} target="_blank" rel="noreferrer">
                  {r.title}
                </a>
              ) : (
                r.title
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
