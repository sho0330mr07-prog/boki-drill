import { useState } from 'react';
import type { Example, Lesson } from '../lib/types';
import { IconClose } from '../lib/icons';
import { JournalTable } from './JournalTable';

interface Props {
  lesson: Lesson;
  /** 解説のあとに解く問題数（0なら読むだけ） */
  problemCount: number;
  onClose: () => void;
  onDone: () => void;
}

export function LessonView({ lesson, problemCount, onClose, onDone }: Props) {
  const [step, setStep] = useState<'read' | 'examples'>('read');
  const [shown, setShown] = useState<boolean[]>(lesson.examples.map(() => false));
  const allShown = shown.every(Boolean);

  return (
    <main className="page">
      <div className="topbar">
        <button className="iconbtn" aria-label="閉じる" onClick={onClose}>
          <IconClose />
        </button>
        <div style={{ fontSize: 13, color: 'var(--sub)' }} aria-label={step === 'read' ? '解説を読んでいます' : '設例を解いています'}>
          <b style={{ color: step === 'read' ? 'var(--blue)' : undefined }}>解説</b> → <b style={{ color: step === 'examples' ? 'var(--blue)' : undefined }}>設例</b>
          {problemCount > 0 ? ' → 問題' : ''}
        </div>
        <div style={{ width: 44 }} />
      </div>

      <div>
        <div className="sub">{lesson.subject} ・ 約{lesson.minutes}分</div>
        <h1 className="h1">{lesson.topic}</h1>
      </div>

      {step === 'read' && (
        <>
          <div className="box stack" style={{ gap: 16 }}>
            {lesson.sections.map((s, i) => (
              <section key={i} className="lesson-sec">
                <h2>{s.heading}</h2>
                <div className="pre" style={{ fontSize: 15 }}>{s.body}</div>
              </section>
            ))}
          </div>
          <div className="note">解説と設例はオリジナルです。細かい扱いはテキストでも確認してください。</div>
          <div style={{ flex: 1 }} />
          <button className="btn" onClick={() => { setStep('examples'); window.scrollTo(0, 0); }}>
            設例へ（{lesson.examples.length}問）
          </button>
        </>
      )}

      {step === 'examples' && (
        <>
          <div className="sub small">まず自分で考えてから「解答を見る」を押してください。</div>
          {lesson.examples.map((ex, i) => (
            <ExampleBox key={i} n={i + 1} ex={ex} shown={shown[i]} onShow={() => setShown((prev) => prev.map((v, k) => (k === i ? true : v)))} />
          ))}
          <div style={{ flex: 1 }} />
          <div className="stack">
            <button className="btn" disabled={!allShown} onClick={onDone}>
              {problemCount > 0 ? `問題を解く（${problemCount}問）` : '読み終わった'}
            </button>
            {!allShown && <div className="sub small" style={{ textAlign: 'center' }}>すべての設例の解答を見ると進めます</div>}
            <button className="btn ghost small" onClick={() => { setStep('read'); window.scrollTo(0, 0); }}>
              解説に戻る
            </button>
          </div>
        </>
      )}
    </main>
  );
}

function ExampleBox({ n, ex, shown, onShow }: { n: number; ex: Example; shown: boolean; onShow: () => void }) {
  return (
    <div className="box stack" style={{ gap: 10 }}>
      <span className="ex-num">設例{n}</span>
      <div className="pre" style={{ fontSize: 15 }}>{ex.prompt}</div>
      {!shown && (
        <button className="btn line small" onClick={onShow}>
          解答を見る
        </button>
      )}
      {shown && (
        <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--soft)', paddingTop: 10 }}>
          {ex.journal && <JournalTable lines={ex.journal} />}
          {ex.steps && (
            <ol className="steps">
              {ex.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
          {ex.explanation && <div className="note">{ex.explanation}</div>}
        </div>
      )}
    </div>
  );
}
