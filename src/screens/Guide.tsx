import type { Store } from '../lib/types';
import { EXAM_STRATEGY, STAGE_GUIDE } from '../lib/lessonTips';
import { Tips } from './Tips';

/** 勉強の進め方と試験の解き方 */
export function Guide({ store, onBack }: { store: Store; onBack: () => void }) {
  const myNotes = store.notes.filter((n) => n.subject === store.settings.subject && n.topic === '学習の進め方');
  return (
    <main className="page has-tabs">
      <div className="topbar">
        <button className="btn ghost small" onClick={onBack} style={{ padding: 0 }}>
          ‹ メニュー
        </button>
        <div />
      </div>
      <div>
        <div className="sub">{store.settings.subject}</div>
        <h1 className="h1">勉強の進め方と解き方</h1>
      </div>

      {myNotes.length > 0 && (
        <section className="stack">
          <h2 className="h2">講師からのアドバイス</h2>
          <Tips notes={myNotes} />
        </section>
      )}

      {(['text', 'example', 'training', 'apply'] as const).map((k) => (
        <section key={k} className="stack">
          <h2 className="h2">{STAGE_GUIDE[k].title}</h2>
          <Tips tips={STAGE_GUIDE[k].how} pitfalls={STAGE_GUIDE[k].pitfalls} />
        </section>
      ))}

      <section className="stack">
        <h2 className="h2">本試験の解き方</h2>
        <Tips tips={EXAM_STRATEGY.tips} pitfalls={EXAM_STRATEGY.pitfalls} refs={EXAM_STRATEGY.refs} />
      </section>
      <div className="note">文章はオリジナルです。出典を付けたものは、公開されている記事や基準をもとに要約しています。</div>
    </main>
  );
}
