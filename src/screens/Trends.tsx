import { useState } from 'react';
import type { Card, Store, Subject } from '../lib/types';
import { isExamCard } from '../lib/course';
import { sumMinutes } from '../lib/sched';
import type { DrillPlan } from '../App';
import { CALC_KAI, EXAM_HISTORY, EXAM_KAI, EXAM_SOURCE, qLabel, topicFreq, type TopicFreq } from '../lib/examHistory';
import { lessonFor } from '../lib/lessons';

// 自分の分析（本試験の問題文は含めない）。科目ごとの読み取り
const INSIGHT: Record<Subject, string[]> = {
  財務諸表論: [
    '概念フレームワークは8回中7回。第一問か第二問のどちらかで、ほぼ毎年出ている。定義・質的特性・認識と測定を言葉で説明できるようにしておく。',
    '減損・資産除去債務は8回中3回ずつ。どちらも「なぜその処理をするのか（理由）」と簡単な計算をセットで問われやすい。',
    '引当金・社債などの負債会計、減価償却・繰延資産などの資産会計（企業会計原則の分野）も8回中3回。基準だけでなく企業会計原則の文言も押さえる。',
    '収益認識・会計上の変更は直近でくり返し出ている。新しめの基準は要注意。',
    '計算（第三問）は、貸倒引当金・有価証券・法人税等（税効果を含む）・純資産・退職給付が集計した6回すべてで出ている。消費税・減価償却・借入金や社債（金銭債務）も6回中5回。',
  ],
  簿記論: [
    '第一問・第二問は「1つの論点を深く」問う形。固定資産が8回中4回で最多。企業結合・外貨建取引・新株予約権・有価証券・連結が8回中3回。',
    '本支店会計・退職給付・リース・減損・社債・株主資本・帳簿組織・特殊商品売買が8回中2回。出る論点が散らばっているので、どれが来ても大崩れしない準備が必要。',
    '第三問（総合問題）は、税効果と法人税等が集計した7回すべて、外貨建取引と商品売買が7回中6回、有価証券・貸倒引当金・固定資産・消費税が7回中5回。',
    '本支店（第71回）・建設業（第72回）・製造業（第73回）のように、総合問題の業種や形式が変わる回がある。形式に慣れておく。',
    'アプリにまだレッスンがない論点（本支店・連結・リース・減損・企業結合・CF計算書など）は、テキストとトレーニングで補う。',
  ],
};

/** 本試験の出題傾向 */
export function Trends({ store, onBack, onStart }: { store: Store; onBack: () => void; onStart: (p: DrillPlan) => void }) {
  const subject = store.settings.subject;
  const isZ = subject === '財務諸表論';
  const indiv = topicFreq(subject, [1, 2]);
  const calc = topicFreq(subject, [3]);
  const calcN = CALC_KAI[subject].length;
  // 取り込んだ本試験のカード（国税庁の問題＋TACの解答速報）
  const examCards = store.cards.filter((c) => isExamCard(c) && c.subject === subject);
  const solve = (title: string, cards: Card[]) => onStart({ title, cards, plannedMinutes: Math.max(1, sumMinutes(cards)) });

  return (
    <main className="page has-tabs">
      <div className="topbar">
        <button className="btn ghost small" onClick={onBack} style={{ padding: 0 }}>
          ‹ メニュー
        </button>
        <div />
      </div>
      <div>
        <div className="sub">{subject}</div>
        <h1 className="h1">本試験の出題傾向</h1>
        <p className="sub small">第69回〜第76回（2019〜2026年）の本試験を読んで、論点ごとに何回出たかを数えました。頻出の論点は、暗記カードの復習間隔も少し短くしています。</p>
      </div>

      <section className="stack">
        <h2 className="h2">読み取れること</h2>
        <div className="box stack" style={{ gap: 8 }}>
          {INSIGHT[subject].map((t, i) => (
            <p key={i} style={{ margin: 0 }}>
              ・{t}
            </p>
          ))}
        </div>
      </section>

      <section className="stack">
        <h2 className="h2">{isZ ? '理論（第一問・第二問）' : '個別問題（第一問・第二問）'}</h2>
        <div className="list">
          {indiv.map((f) => (
            <FreqRow key={f.topic} f={f} total={EXAM_KAI.length} subject={subject} onStart={onStart} cards={examCards} />
          ))}
        </div>
      </section>

      <section className="stack">
        <h2 className="h2">{isZ ? '計算（第三問）に入っていた項目' : '総合問題（第三問）に入っていた項目'}</h2>
        <p className="sub small">第{CALC_KAI[subject].join('・')}回の{calcN}回分で数えています（{isZ ? '第69回・第72回' : '第69回'}は未集計）。</p>
        <div className="list">
          {calc.map((f) => (
            <FreqRow key={f.topic} f={f} total={calcN} subject={subject} onStart={onStart} cards={examCards} />
          ))}
        </div>
      </section>

      <section className="stack">
        <h2 className="h2">回ごとの出題</h2>
        {examCards.length > 0 ? (
          <p className="sub small">第74〜76回は、問題（国税庁）とTACの解答速報を取り込み済み。本番形式で解いて自己採点できます。</p>
        ) : (
          <p className="sub small">本試験の問題カード（honshiken_*.json）を取り込むと、ここから本番形式で解けます。</p>
        )}
        <div className="list">
          {[...EXAM_KAI].reverse().map((kai) => (
            <div key={kai} className="stack" style={{ gap: 4 }}>
              <b>
                第{kai}回（{EXAM_HISTORY.find((x) => x.kai === kai)?.year}年）
              </b>
              {EXAM_HISTORY.filter((x) => x.kai === kai && x.subject === subject).map((x, i) => (
                <div key={i} className="small">
                  <span className="sub">{qLabel(x).replace(`第${kai}回 `, '')}</span> {x.label}
                </div>
              ))}
              {examCards.some((c) => c.round === kai) && (
                <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                  {examCards
                    .filter((c) => c.round === kai && c.source?.part === '本番形式')
                    .map((c) => (
                      <button key={c.id} className="chip" style={{ minHeight: 36, fontSize: 13, padding: '0 12px' }} onClick={() => solve(`第${kai}回 ${c.source?.problem?.replace(`第${kai}回 `, '')}（本番形式）`, [c])}>
                        {c.source?.problem?.replace(`第${kai}回 `, '')}を解く・{c.minutes}分
                      </button>
                    ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="note">
        出典：
        <a href={EXAM_SOURCE.url} target="_blank" rel="noreferrer">
          {EXAM_SOURCE.title}
        </a>
        。論点の分け方と回数は、このアプリでの集計です（問題文は載せていません）。
      </div>
    </main>
  );
}

function FreqRow({ f, total, subject, onStart, cards }: { f: TopicFreq; total: number; subject: Subject; onStart: (p: DrillPlan) => void; cards: Card[] }) {
  const [open, setOpen] = useState(false);
  const n = f.kai.length;
  const hot = total === EXAM_KAI.length ? n >= 3 : n >= total - 1;
  const lesson = lessonFor(f.topic, subject);
  // この論点の本試験の問題（問ごと・記述）。新しい回から
  const mine = cards.filter((c) => c.topic === f.topic && c.source?.part !== '本番形式').sort((a, b) => (b.round ?? 0) - (a.round ?? 0));
  const hasLesson = lesson && (lesson.topic === f.topic || lesson.aliases?.includes(f.topic)) && lesson.subject === subject;
  return (
    <div style={{ padding: 0 }}>
      <button className="sec-row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ttl">
          <b>{f.topic}</b>
          {hot && <span className="hot">頻出</span>}
          <span className="freqbar" aria-hidden="true">
            <span style={{ width: `${(n / total) * 100}%` }} />
          </span>
          <span className="sub small" style={{ display: 'block' }}>
            {total}回中{n}回 ・ 第{f.kai.join('・')}回{!hasLesson ? ' ・ レッスン未作成' : ''}
          </span>
        </span>
        <span aria-hidden="true" className="sub">
          {open ? '−' : '＋'}
        </span>
      </button>
      {open && (
        <div className="stack" style={{ gap: 6, padding: '4px 16px 14px', background: 'var(--bg)' }}>
          {f.qs.map((x, i) => (
            <div key={i} className="small">
              <span className="sub">{qLabel(x)}</span> {x.label}
            </div>
          ))}
          {mine.length > 0 && (
            <button
              className="btn small"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => onStart({ title: `${f.topic}（本試験）`, cards: mine, plannedMinutes: Math.max(1, sumMinutes(mine)) })}
            >
              本試験の問題を解く（{mine.length}問）
            </button>
          )}
          {hasLesson && lesson && (
            <button
              className="btn small ghost"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => onStart({ title: lesson.topic, cards: [], plannedMinutes: lesson.minutes, lesson, lessonStart: 'read' })}
            >
              解説を読む
            </button>
          )}
        </div>
      )}
    </div>
  );
}
