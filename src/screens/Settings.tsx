import { useRef, useState } from 'react';
import type { Store } from '../lib/types';
import { ORIGIN_LABEL } from '../lib/types';
import type { Update } from '../App';
import { exportBackup, importBackup, importCardFile, removeDeck } from '../lib/store';
import { today } from '../lib/dates';

interface Props {
  store: Store;
  update: Update;
  notify: (msg: string) => void;
  onAdd: () => void;
}

export function Settings({ store, update, notify, onAdd }: Props) {
  const cardInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const [showFlags, setShowFlags] = useState(false);

  const onCardFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    let s = store;
    const msgs: string[] = [];
    for (const f of [...files]) {
      try {
        const r = importCardFile(s, f.name, await f.text());
        s = r.store;
        msgs.push(`${r.result.deck.name}：追加${r.result.added}・更新${r.result.updated}${r.result.notes ? `・メモ${r.result.notes}` : ""}`);
      } catch (e) {
        msgs.push(`${f.name}：${(e as Error).message}`);
      }
    }
    update(() => s);
    notify(msgs.join(' ／ '));
    if (cardInput.current) cardInput.current.value = '';
  };

  const onBackupFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    try {
      const s = importBackup(await f.text());
      if (!confirm(`バックアップ（問題${s.cards.length}問、記録${s.sessions.length}回）で、今のデータを置き換えます。よろしいですか？`)) return;
      update(() => s);
      notify('バックアップから戻しました');
    } catch (e) {
      notify((e as Error).message);
    } finally {
      if (backupInput.current) backupInput.current.value = '';
    }
  };

  const download = () => {
    const url = URL.createObjectURL(exportBackup(store));
    const a = document.createElement('a');
    a.href = url;
    a.download = `zeirishi-backup-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const count = (deckId: string) => store.cards.filter((c) => c.deck === deckId).length;
  const flagged = Object.entries(store.flags);
  const cardsById = new Map(store.cards.map((c) => [c.id, c]));

  return (
    <main className="page has-tabs">
      <h1 className="h1">設定</h1>

      <section className="box stack" style={{ gap: 12 }}>
        <h2 className="h2">目標</h2>
        <div className="field">
          <label htmlFor="exam">本試験の日</label>
          <input id="exam" className="input" type="date" value={store.settings.examDate} onChange={(e) => e.target.value && update((s) => ({ ...s, settings: { ...s.settings, examDate: e.target.value } }))} />
        </div>
        <div className="field">
          <label htmlFor="weekly">1週間の目標（時間）</label>
          <input
            id="weekly"
            className="input"
            type="number"
            inputMode="decimal"
            min={1}
            step={0.5}
            value={store.settings.weeklyTargetMinutes / 60}
            onChange={(e) => {
              const h = Number(e.target.value);
              if (h > 0) update((s) => ({ ...s, settings: { ...s.settings, weeklyTargetMinutes: Math.round(h * 60) } }));
            }}
          />
        </div>
      </section>

      <section className="box stack" style={{ gap: 12 }}>
        <h2 className="h2">問題</h2>
        <div className="list" style={{ background: 'var(--bg)' }}>
          {store.decks.map((d) => (
            <div key={d.id} className="between">
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <span className={`tag ${d.origin}`}>{ORIGIN_LABEL[d.origin]}</span>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{d.name}</span>
                </div>
                <div className="sub small">{store.cards.find((c) => c.deck === d.id)?.subject ?? ''} ・ {count(d.id)}問</div>
              </div>
              <button
                className="btn ghost small"
                onClick={() => {
                  if (confirm(`「${d.name}」の問題${count(d.id)}問を削除しますか？（学習記録は残ります）`)) {
                    update((s) => removeDeck(s, d.id));
                    notify('削除しました');
                  }
                }}
              >
                削除
              </button>
            </div>
          ))}
          {store.cards.some((c) => c.deck === 'self') && !store.decks.some((d) => d.id === 'self') && (
            <div className="sub small">自作 {count('self')}問</div>
          )}
        </div>
        <input ref={cardInput} type="file" accept=".json,application/json" multiple className="sr" id="cardfile" onChange={(e) => onCardFiles(e.target.files)} />
        <label htmlFor="cardfile" className="btn">
          カードを読み込む（JSON）
        </label>
        <div className="note">
          TACの教材から作った問題はこの端末の中だけに保存され、インターネットには送られません。ファイルはAirDropやファイルアプリで端末に送ってから選んでください。
        </div>
        <button className="btn line small" onClick={onAdd}>
          問題を自分で追加
        </button>
      </section>

      {flagged.length > 0 && (
        <section className="box stack">
          <div className="between">
            <h2 className="h2">要確認の問題（{flagged.length}）</h2>
            <button className="btn ghost small" onClick={() => setShowFlags(!showFlags)}>
              {showFlags ? '閉じる' : '見る'}
            </button>
          </div>
          {showFlags &&
            flagged.map(([id, memo]) => {
              const c = cardsById.get(id);
              return (
                <div key={id} className="note">
                  <div style={{ fontWeight: 700, color: 'var(--ink)' }}>
                    {c ? `${c.topic} ・ ${c.source?.problem ?? ''} ${c.source?.part ?? ''}` : id}
                  </div>
                  <div>{memo || '（メモなし）'}</div>
                  <div className="small">ID：{id}</div>
                </div>
              );
            })}
        </section>
      )}

      <section className="box stack" style={{ gap: 12 }}>
        <h2 className="h2">バックアップ</h2>
        <div className="sub small">
          機種変更や、スマホとiPadの間でデータを移すときに使います。ファイルにはTAC由来の問題も含まれるので、自分の端末とクラウドの外には置かないでください。
        </div>
        <button className="btn line small" onClick={download}>
          バックアップを書き出す
        </button>
        <input ref={backupInput} type="file" accept=".json,application/json" className="sr" id="backupfile" onChange={(e) => onBackupFile(e.target.files)} />
        <label htmlFor="backupfile" className="btn line small">
          バックアップから戻す
        </label>
      </section>

      <div className="sub small" style={{ textAlign: 'center' }}>
        問題 {store.cards.length}問 ・ 記録 {store.sessions.length}回
      </div>
    </main>
  );
}
