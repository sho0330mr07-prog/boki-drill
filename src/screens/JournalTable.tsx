import type { JournalLine } from '../lib/types';
import { formatAmount } from '../lib/grade';

/** 仕訳を「借方科目・金額 | 貸方科目・金額」の横並びで表示する */
export function JournalTable({ lines }: { lines: JournalLine[] }) {
  return (
    <div className="jtable" role="table" aria-label="仕訳">
      <div className="jrow jhead" role="row">
        <span role="columnheader" style={{ gridColumn: 'span 2' }}>借方</span>
        <span role="columnheader" className="jcr" style={{ gridColumn: 'span 2' }}>貸方</span>
      </div>
      {lines.map((l, i) => (
        <div key={i} className="jrow" role="row">
          <span role="cell">{l.dr}</span>
          <span role="cell" className="jamt">{l.dr ? formatAmount(l.drAmt) : ''}</span>
          <span role="cell" className="jcr">{l.cr}</span>
          <span role="cell" className="jamt">{l.cr ? formatAmount(l.crAmt) : ''}</span>
        </div>
      ))}
    </div>
  );
}
