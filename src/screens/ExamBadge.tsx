import type { Subject } from '../lib/types';
import { EXAM_KAI, examHits, isHot, qLabel } from '../lib/examHistory';

/** テーマ名の横に出す「本試験◯回」 */
export function ExamBadge({ topic, subject = '財務諸表論' }: { topic: string; subject?: Subject }) {
  const kai = new Set(examHits(topic, subject).filter((x) => x.q !== 3).map((x) => x.kai));
  if (!kai.size) return null;
  return <span className={isHot(topic, subject) ? 'hot' : 'exam-n'}>本試験{kai.size}回</span>;
}

/** レッスンの見出しの下に出す出題実績 */
export function ExamLine({ topic, subject }: { topic: string; subject: Subject }) {
  const hits = examHits(topic, subject);
  if (!hits.length) return null;
  const indiv = hits.filter((x) => x.q !== 3);
  const calcKai = [...new Set(hits.filter((x) => x.q === 3).map((x) => x.kai))];
  const kai = new Set(indiv.map((x) => x.kai));
  return (
    <div className="examline">
      {isHot(topic, subject) && <span className="hot">頻出</span>}
      {indiv.length > 0 && (
        <span>
          本試験 {EXAM_KAI.length}回中{kai.size}回：{indiv.slice(0, 3).map(qLabel).join('、')}
          {indiv.length > 3 ? ' ほか' : ''}
        </span>
      )}
      {calcKai.length > 0 && (
        <span>
          {subject === '財務諸表論' ? '計算' : '総合問題'}にも第{calcKai.join('・')}回で登場
        </span>
      )}
    </div>
  );
}
