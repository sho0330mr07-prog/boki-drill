import { useState } from 'react';
import type { Card, CardFormat, JournalLine, Origin, Store } from '../lib/types';
import type { Update } from '../App';
import { newId } from '../lib/store';
import { parseAmount } from '../lib/grade';
import { IconClose } from '../lib/icons';

interface Props {
  store: Store;
  update: Update;
  onClose: (msg?: string) => void;
}

const FORMATS: { id: Exclude<CardFormat, 'choice' | 'full'>; label: string }[] = [
  { id: 'journal', label: '仕訳' },
  { id: 'number', label: '計算（数値）' },
];

export function AddCard({ store, update, onClose }: Props) {
  const topics = [...new Set(store.cards.map((c) => c.topic))];
  const [kind, setKind] = useState<Origin>('self');
  const [topic, setTopic] = useState(topics[0] ?? '');
  const [format, setFormat] = useState<'journal' | 'number'>('journal');
  const [material, setMaterial] = useState('上級トレーニング');
  const [no, setNo] = useState('');
  const [problem, setProblem] = useState('');
  const [prompt, setPrompt] = useState('');
  const [lines, setLines] = useState([{ dr: '', drAmt: '', cr: '', crAmt: '' }]);
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('円');
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState('');

  const setLine = (i: number, k: string, v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const save = () => {
    if (!topic.trim()) return setError('論点を入力してください');
    if (!prompt.trim()) return setError('問題文を入力してください');
    if (kind === 'tac' && !problem.trim()) return setError('TAC由来の問題は出典（問題番号）が必須です');
    const base = {
      id: `self-${newId()}`,
      deck: 'self',
      origin: kind,
      subject: store.settings.subject,
      topic: topic.trim(),
      prompt: prompt.trim(),
      explanation: explanation.trim(),
      minutes: 1,
      ...(kind === 'tac' ? { material: [material, no].filter(Boolean).join(' '), source: { problem: problem.trim() } } : {}),
    };
    let card: Card;
    if (format === 'journal') {
      const answer: JournalLine[] = lines
        .map((l) => ({ dr: l.dr.trim(), drAmt: parseAmount(l.drAmt) || 0, cr: l.cr.trim(), crAmt: parseAmount(l.crAmt) || 0 }))
        .filter((l) => (l.dr && l.drAmt) || (l.cr && l.crAmt));
      if (!answer.length) return setError('正解の仕訳を入力してください');
      const dr = answer.reduce((a, l) => a + l.drAmt, 0);
      const cr = answer.reduce((a, l) => a + l.crAmt, 0);
      if (dr !== cr) return setError(`借方合計（${dr.toLocaleString()}）と貸方合計（${cr.toLocaleString()}）が一致しません`);
      card = { ...base, format: 'journal', answer, distractors: [] };
    } else {
      const v = parseAmount(value);
      if (Number.isNaN(v)) return setError('正解の数値を入力してください');
      card = { ...base, format: 'number', answer: { value: v, unit: unit.trim() || '円' } };
    }
    update((s) => {
      const decks = s.decks.some((d) => d.id === 'self')
        ? s.decks
        : [...s.decks, { id: 'self', name: '自分で追加した問題', origin: 'self' as const, importedAt: new Date().toISOString() }];
      return { ...s, decks, cards: [...s.cards, card] };
    });
    onClose('保存してドリルに追加しました');
  };

  return (
    <main className="page" style={{ gap: 12 }}>
      <div className="topbar">
        <button className="iconbtn" aria-label="閉じる" onClick={() => onClose()}>
          <IconClose />
        </button>
        <h1 style={{ margin: 0, fontSize: 17 }}>問題を追加</h1>
        <div style={{ width: 44 }} />
      </div>

      <div className="grid2" style={{ background: 'var(--soft)', borderRadius: 12, padding: 4, gap: 4 }}>
        {(['self', 'tac'] as Origin[]).map((k) => (
          <button
            key={k}
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            style={{ minHeight: 40, border: 'none', borderRadius: 9, background: kind === k ? 'var(--card)' : 'transparent', fontWeight: kind === k ? 700 : 400 }}
          >
            {k === 'self' ? '自作' : 'TAC由来'}
          </button>
        ))}
      </div>

      <div className="grid2">
        <div className="field">
          <label htmlFor="topic">論点</label>
          <input id="topic" className="input" list="topics" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <datalist id="topics">
            {topics.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="fmt">形式</label>
          <select id="fmt" className="input" value={format} onChange={(e) => setFormat(e.target.value as 'journal' | 'number')}>
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {kind === 'tac' && (
        <div className="box tight stack" style={{ gap: 6 }}>
          <div className="label">出典（必須）</div>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 6 }}>
            <select className="input" aria-label="教材" value={material} onChange={(e) => setMaterial(e.target.value)}>
              <option>上級トレーニング</option>
              <option>上級テキスト</option>
              <option>上級演習</option>
            </select>
            <input className="input" aria-label="No" placeholder="No.1" value={no} onChange={(e) => setNo(e.target.value)} />
            <input className="input" aria-label="問題番号" placeholder="問3" value={problem} onChange={(e) => setProblem(e.target.value)} />
          </div>
        </div>
      )}

      <div className="field">
        <label htmlFor="q">問題文</label>
        <textarea id="q" className="input" placeholder="問題文（要点だけでOK）" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </div>

      {format === 'journal' ? (
        <div className="stack" style={{ gap: 6 }}>
          <div className="label">正解の仕訳</div>
          <div className="jinput">
            <div className="jrow jhead">
              <span style={{ gridColumn: 'span 2' }}>借方</span>
              <span className="jcr" style={{ gridColumn: 'span 2' }}>貸方</span>
            </div>
            {lines.map((l, i) => (
              <div key={i} className="jrow">
                <input className="input" aria-label="借方科目" placeholder="科目" value={l.dr} onChange={(e) => setLine(i, 'dr', e.target.value)} />
                <input className="input" aria-label="借方金額" placeholder="金額" inputMode="numeric" value={l.drAmt} onChange={(e) => setLine(i, 'drAmt', e.target.value)} />
                <input className="input jcr" aria-label="貸方科目" placeholder="科目" value={l.cr} onChange={(e) => setLine(i, 'cr', e.target.value)} />
                <input className="input" aria-label="貸方金額" placeholder="金額" inputMode="numeric" value={l.crAmt} onChange={(e) => setLine(i, 'crAmt', e.target.value)} />
              </div>
            ))}
          </div>
          <button className="btn ghost small" style={{ alignSelf: 'flex-start', color: 'var(--blue)', padding: 0 }} onClick={() => setLines([...lines, { dr: '', drAmt: '', cr: '', crAmt: '' }])}>
            ＋ 行を追加
          </button>
        </div>
      ) : (
        <div className="grid2">
          <div className="field">
            <label htmlFor="val">正解の数値</label>
            <input id="val" className="input" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="unit">単位</label>
            <input id="unit" className="input" value={unit} onChange={(e) => setUnit(e.target.value)} />
          </div>
        </div>
      )}

      <div className="field">
        <label htmlFor="ex">解説メモ（任意）</label>
        <input id="ex" className="input" value={explanation} onChange={(e) => setExplanation(e.target.value)} />
      </div>

      {kind === 'tac' && <div className="note">TAC由来の問題はこの端末の中だけに保存します。インターネットには送りません。</div>}
      {error && <div className="warn" role="alert">{error}</div>}
      <button className="btn" onClick={save}>
        保存してドリルに追加
      </button>
    </main>
  );
}
