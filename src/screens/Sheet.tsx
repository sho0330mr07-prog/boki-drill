import { Fragment, useMemo, useState } from 'react';
import type { FullCard, Result, SheetBlock, TbCell } from '../lib/types';
import { formatAmount } from '../lib/grade';

/** 「+500 -50 ＋1,200」のような調整メモを足し算する */
function sumAdj(s: string): number {
  let t = 0;
  for (const m of s.replace(/[＋]/g, '+').replace(/[－−ー▲△]/g, '-').replace(/,/g, '').matchAll(/([+-]?)\s*(\d+(?:\.\d+)?)/g)) t += (m[1] === '-' ? -1 : 1) * Number(m[2]);
  return t;
}
const num = (v: string) => Number(v.replace(/,/g, '').replace(/[△▲]/, '-'));

/** 問題用紙：資料の文章と試算表。試算表の行をタップすると、決算整理の調整をメモして整理後の金額を出せる */
export function SheetView({ blocks }: { blocks: SheetBlock[] }) {
  const [memo, setMemo] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const shown = blocks.filter((b) => b.t !== 'ans' && !b.answer);
  return (
    <div className="sheet">
      {shown.map((b, i) => {
        if (b.t === 'h') return <div key={i} className="sh-h">{b.s}</div>;
        if (b.t === 'p') return <p key={i} className="sh-p" style={{ paddingLeft: `${Math.max(0, (b.lv ?? 0) - 1) * 0.9}em` }}>{b.s}</p>;
        if (b.t === 'g') return <Grid key={i} rows={b.rows} unit={b.unit} />;
        if (b.t !== 'tb') return null;
        const isPre = /前|期首|残高/.test(b.title) || !/後/.test(b.title);
        return (
          <div key={i} className="tbwrap">
            <div className="tb-title">
              <span>{b.title || '残高試算表'}</span>
              {b.unit && <span className="sub small">（単位：{b.unit}）</span>}
            </div>
            <table className="tb">
              <thead>
                <tr><th colSpan={2}>借　方</th><th colSpan={2}>貸　方</th></tr>
              </thead>
              <tbody>
                {b.rows.map((row, r) => (
                  <TbRowView key={r} row={row} keyBase={`${i}-${r}`} memo={isPre ? memo : undefined} open={open} setOpen={setOpen} setMemo={(k, v) => setMemo((m) => ({ ...m, [k]: v }))} />
                ))}
              </tbody>
            </table>
            {isPre && <div className="sub small">行をタップすると、整理仕訳の増減をメモして整理後の金額を出せます。</div>}
          </div>
        );
      })}
    </div>
  );
}

function TbRowView({ row, keyBase, memo, open, setOpen, setMemo }: { row: [TbCell, TbCell]; keyBase: string; memo?: Record<string, string>; open: string | null; setOpen: (k: string | null) => void; setMemo: (k: string, v: string) => void }) {
  const cells = row.map((c, side) => {
    const k = `${keyBase}-${side}`;
    const m = memo?.[k] ?? '';
    const after = c && c[1] && m ? num(c[1]) + sumAdj(m) : undefined;
    return { c, k, m, after };
  });
  const openSide = cells.find((x) => x.k === open);
  return (
    <>
      <tr>
        {cells.map(({ c, k, m, after }) => (
          <TbCellView key={k} c={c} onTap={memo && c ? () => setOpen(open === k ? null : k) : undefined} active={open === k} after={after} hasMemo={!!m} />
        ))}
      </tr>
      {openSide && openSide.c && (
        <tr className="tb-memo">
          <td colSpan={4}>
            <label className="sub small">
              {openSide.c[0]} の整理仕訳（例：+4,000 -450）
            </label>
            <input className="input" autoFocus inputMode="text" value={openSide.m} onChange={(e) => setMemo(openSide.k, e.target.value)} placeholder="+ -" />
            {openSide.c[1] && <div className="small">整理後：<b>{formatAmount(num(openSide.c[1]) + sumAdj(openSide.m))}</b></div>}
          </td>
        </tr>
      )}
    </>
  );
}

function TbCellView({ c, onTap, active, after, hasMemo }: { c: TbCell; onTap?: () => void; active?: boolean; after?: number; hasMemo?: boolean }) {
  if (!c) return <><td className="acct" /><td className="amt" /></>;
  return (
    <>
      <td className={`acct${onTap ? ' tap' : ''}${active ? ' on' : ''}`} onClick={onTap}>{c[0]}</td>
      <td className={`amt${onTap ? ' tap' : ''}${active ? ' on' : ''}`} onClick={onTap}>
        {c[1]}
        {hasMemo && after !== undefined && <div className="after">→{formatAmount(after)}</div>}
      </td>
    </>
  );
}

function Grid({ rows, unit }: { rows: string[][]; unit?: string }) {
  return (
    <div className="tbwrap">
      {unit && <div className="sub small" style={{ textAlign: 'right' }}>（単位：{unit}）</div>}
      <table className="grid">
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const squash = (s: string) => s.replace(/\s/g, '');
/** 答えの項目名から「問1」「x2」「(1)」「①」などの前置きと「（借方）」などの後ろを外して、解答欄の科目名と比べる */
const baseLabel = (label: string) =>
  squash(label)
    .replace(/^((問|代案|設問)\d+|設問\(\d\)|[xｘ]\d+|\(\d\)|[①-⑳])+/, '')
    .replace(/(（[^）]*）|\([^)]*\))$/, '');
const isBlankAcct = (a: string) => /^[（(]\s*[）)]$/.test(a.trim()) || a.trim() === '';

type TbBlock = Extract<SheetBlock, { t: 'tb' }>;
/** 解答欄の空欄に、答えの項目を出てきた順に対応させる。対応しない項目は表の下に書き込み欄を出す */
function planAnswer(blocks: SheetBlock[], items: FullCard['answer']['items']) {
  const ans = blocks.filter((b): b is TbBlock => b.t === 'tb' && !!b.answer);
  const labels = items.map((it) => baseLabel(it.label));
  const used = items.map(() => false);
  const cells = new Map<string, number>();
  ans.forEach((b, bi) =>
    b.rows.forEach((row, r) =>
      row.forEach((c, side) => {
        if (!c || c[1] !== '' || isBlankAcct(c[0])) return;
        const k = labels.findIndex((L, j) => !used[j] && L === squash(c[0]));
        if (k >= 0) {
          used[k] = true;
          cells.set(`${bi}-${r}-${side}`, k);
        }
      }),
    ),
  );
  const extras = items.map((_, i) => i).filter((i) => !used[i]);
  return { ans, cells, extras };
}

/** 解答欄：本と同じ形の解答欄に書き込んで採点する（金額は自動で採点、文字の答えは自分で○×） */
export function SheetAnswer({ card, answered, onSubmit }: { card: FullCard; answered?: Result | null; onSubmit: (r: Result) => void; fallback?: React.ReactNode }) {
  const blocks = card.sheet!.blocks;
  const items = card.answer.items;
  const { ans, cells, extras } = useMemo(() => planAnswer(blocks, items), [blocks, items]);
  const [vals, setVals] = useState<Record<number, string>>({});
  const [graded, setGraded] = useState(false);
  const [self, setSelf] = useState<Record<number, boolean>>({});
  const otherForm = blocks.filter((b) => b.t !== 'ans' && b.t !== 'tb' && b.answer);
  const isNum = (i: number) => typeof items[i].value === 'number';
  const autoRight = (i: number) => {
    const got = (vals[i] ?? '').trim();
    if (!got) return false;
    return isNum(i) ? num(got.replace(/[^\d,.△▲-]/g, '')) === items[i].value : squash(got) === squash(String(items[i].value));
  };
  const right = (i: number) => autoRight(i) || !!self[i];
  const needSelf = items.map((_, i) => i).filter((i) => !isNum(i) && !autoRight(i));
  const good = items.filter((_, i) => right(i)).length;
  const finish = () => onSubmit(good === items.length ? 'ok' : good * 2 >= items.length ? 'partial' : 'miss');
  const grade = () => {
    setGraded(true);
    if (needSelf.length === 0) finish();
  };

  const input = (i: number, label: string) => (
    <>
      <input
        inputMode={isNum(i) ? 'numeric' : 'text'}
        disabled={graded || !!answered}
        value={vals[i] ?? ''}
        onChange={(e) => setVals((v) => ({ ...v, [i]: e.target.value }))}
        aria-label={`${label}の答え`}
      />
      {graded && !autoRight(i) && <div className="want">{isNum(i) ? formatAmount(items[i].value as number) : String(items[i].value)}</div>}
    </>
  );
  const state = (i: number) => (graded ? (right(i) ? ' good' : ' bad') : '');

  return (
    <div className="stack">
      <div className="label">解答欄</div>
      {ans.map((b, bi) => (
        <div key={bi} className="tbwrap">
          <div className="tb-title">
            <span>{b.title}</span>
            {b.unit && <span className="sub small">（単位：{b.unit}）</span>}
          </div>
          <table className="tb">
            <thead>
              <tr><th colSpan={2}>借　方</th><th colSpan={2}>貸　方</th></tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((c, side) => {
                    if (!c) return <Fragment key={side}><td className="acct" /><td className="amt" /></Fragment>;
                    const i = cells.get(`${bi}-${r}-${side}`);
                    if (i === undefined)
                      return (
                        <Fragment key={side}>
                          <td className="acct">{c[0]}</td>
                          <td className={`amt${c[1] === '' ? ' none' : ''}`}>{c[1]}</td>
                        </Fragment>
                      );
                    return (
                      <Fragment key={side}>
                        <td className="acct">{c[0]}</td>
                        <td className={`amt in${state(i)}`}>{input(i, c[0])}</td>
                      </Fragment>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {otherForm.length > 0 && (
        <div className="box stack" style={{ gap: 6 }}>
          <SheetView blocks={otherForm.map((b) => ({ ...b, answer: false }) as SheetBlock)} />
        </div>
      )}
      {extras.length > 0 && (
        <table className="tb">
          <tbody>
            {extras.map((i) => (
              <tr key={i}>
                <td className="acct" style={{ width: '50%' }}>{items[i].label}</td>
                <td className={`amt in${state(i)}`}>{input(i, items[i].label)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!graded && !answered && (
        <button className="btn" onClick={grade}>
          採点する
        </button>
      )}
      {graded && !answered && needSelf.length > 0 && (
        <div className="stack">
          <div className="note">文字の答えは自分で確かめてください。合っていたものを押すと正解にします。</div>
          {needSelf.map((i) => (
            <button key={i} className={`pick${self[i] ? ' on' : ''}`} aria-pressed={!!self[i]} onClick={() => setSelf((m) => ({ ...m, [i]: !m[i] }))}>
              {items[i].label}：{String(items[i].value)} {self[i] ? '○ 合っていた' : '— 合っていたら押す'}
            </button>
          ))}
          <button className="btn" onClick={finish}>
            結果を記録する
          </button>
        </div>
      )}
      {graded && (
        <div className="note">
          {items.length}問中 {good}問 正解{good < items.length ? '。赤い欄の下が正しい答えです' : ''}
        </div>
      )}
    </div>
  );
}
