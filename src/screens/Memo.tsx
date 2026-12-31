import { useMemo, useState } from 'react';
import type { Store, TheoryText } from '../lib/types';
import type { Update } from '../App';
import { LEVEL_LABEL, levelOf, memoPlan, readKey, sessionQueue, type Level, type MemoItem } from '../lib/memory';
import { daysBetween, today } from '../lib/dates';
import { Reader } from './Reader';
import { ExamBadge } from './ExamBadge';

interface Props {
  store: Store;
  update: Update;
  onSession: (queue: MemoItem[], title: string) => void;
  openText: string | null;
  setOpenText: (id: string | null) => void;
}

const LEVELS: Level[] = ['learning', 'young', 'mature'];

/** 財務諸表論（理論）の暗記 */
export function Memo({ store, update, onSession, openText, setOpenText }: Props) {
  const now = today();
  const plan = useMemo(() => memoPlan(store, now), [store, now]);
  const [openTheme, setOpenTheme] = useState<number | null>(null);
  const [how, setHow] = useState(false);
  const left = daysBetween(now, store.settings.examDate);
  const total = plan.items.length;

  const byText = useMemo(() => {
    const m = new Map<string, MemoItem[]>();
    for (const i of plan.items) {
      if (!i.text) continue;
      const l = m.get(i.text.id) ?? [];
      l.push(i);
      m.set(i.text.id, l);
    }
    return m;
  }, [plan]);

  const texts = useMemo(
    () => [...store.texts].sort((a, b) => a.theme - b.theme || a.sub.localeCompare(b.sub, 'ja', { numeric: true }) || a.no - b.no),
    [store.texts],
  );

  if (store.texts.length === 0) {
    return (
      <main className="page has-tabs">
        <h1 className="h1">理論の暗記</h1>
        <div className="box sub">
          理論テキストのファイル（zaihyo_riron_text.json）を、設定の「カードを読み込む」から取り込むと、ここで暗記ができます。ファイルは端末の中だけに保存されます。
        </div>
      </main>
    );
  }

  const text = openText ? store.texts.find((t) => t.id === openText) : undefined;
  if (text) {
    const idx = texts.findIndex((t) => t.id === text.id);
    const fresh = (byText.get(text.id) ?? []).filter((i) => !i.mem);
    const next = texts[idx + 1];
    return (
      <Reader
        store={store}
        update={update}
        text={text}
        freshCount={fresh.length}
        onBack={() => setOpenText(null)}
        onNext={next ? () => { setOpenText(next.id); window.scrollTo(0, 0); } : undefined}
        onStartNow={() => onSession(fresh, text.title)}
      />
    );
  }

  const queue = sessionQueue(plan);
  const nextReads = plan.unread.slice(0, Math.max(plan.readPerDay, 1));
  const mins = Math.max(1, Math.round(queue.length * 0.5));

  return (
    <main className="page has-tabs">
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div>
          <div className="sub">財務諸表論</div>
          <h1 className="h1">理論の暗記</h1>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="sub small">本試験まで</div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>
            {left}
            <span style={{ fontSize: 14, fontWeight: 500 }}>日</span>
          </div>
        </div>
      </div>

      <div className="box stack" style={{ gap: 8 }}>
        <div className="between small">
          <b>覚えた量</b>
          <span className="sub">
            定着 {plan.counts.mature} ・ 定着中 {plan.counts.young} ・ 覚えはじめ {plan.counts.learning} ／ 全{total}枚
          </span>
        </div>
        <LevelBar items={plan.items} />
      </div>

      <div className="cand first">
        <div className="row">
          <span className="tag review">今日の暗記</span>
          <span className="sub small">
            復習 {plan.due.length}枚 ・ 新しい {plan.fresh.length}枚
          </span>
        </div>
        {queue.length > 0 ? (
          <>
            <div className="title">{queue.length}枚・約{mins}分</div>
            <div className="sub small">忘れかけているものから順に出します。テーマは混ぜて出します。</div>
            <button className="btn" onClick={() => onSession(queue, '今日の暗記')}>
              始める
            </button>
          </>
        ) : (
          <div className="sub">
            今日の分は終わっています。{plan.unread.length ? '下の「次に読む」で新しい項目を読むと、カードが増えます。' : ''}
          </div>
        )}
      </div>

      {nextReads.length > 0 && (
        <section className="stack">
          <div className="between">
            <h2 className="h2">次に読む</h2>
            <span className="sub small">試験の45日前に読み終えるペース：1日{plan.readPerDay}項目</span>
          </div>
          <div className="list">
            {nextReads.map((t) => (
              <SecRow key={t.id} t={t} items={byText.get(t.id) ?? []} read={false} onOpen={() => setOpenText(t.id)} />
            ))}
          </div>
        </section>
      )}

      <section className="stack">
        <h2 className="h2">テキスト（テーマ順）</h2>
        <div className="list">
          {[...new Set(texts.map((t) => t.theme))].map((th) => {
            const ts = texts.filter((t) => t.theme === th);
            const items = ts.flatMap((t) => byText.get(t.id) ?? []);
            const readN = ts.filter((t) => store.lessonsRead[readKey(t.id)]).length;
            const isOpen = openTheme === th;
            return (
              <div key={th} style={{ padding: 0 }}>
                <button className="sec-row" aria-expanded={isOpen} onClick={() => setOpenTheme(isOpen ? null : th)}>
                  <span className="ttl">
                    <b>
                      テーマ{th} {ts[0].themeTitle}
                    </b>
                    <ExamBadge topic={ts[0].themeTitle} />
                    <span className="sub small" style={{ display: 'block' }}>
                      読んだ {readN}/{ts.length}項目 ・ {items.length}枚
                    </span>
                    <LevelBar items={items} />
                  </span>
                  <span aria-hidden="true" className="sub">
                    {isOpen ? '−' : '＋'}
                  </span>
                </button>
                {isOpen && (
                  <div style={{ background: 'var(--bg)' }}>
                    {ts.map((t) => (
                      <SecRow key={t.id} t={t} items={byText.get(t.id) ?? []} read={!!store.lessonsRead[readKey(t.id)]} onOpen={() => setOpenText(t.id)} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack">
        <button className="btn ghost small" onClick={() => setHow(!how)} aria-expanded={how} style={{ alignSelf: 'flex-start', padding: 0 }}>
          {how ? '−' : '＋'} この暗記のしくみ（記憶の研究にもとづく工夫）
        </button>
        {how && <HowItWorks />}
      </section>
    </main>
  );
}

function SecRow({ t, items, read, onOpen }: { t: TheoryText; items: MemoItem[]; read: boolean; onOpen: () => void }) {
  return (
    <button className="sec-row" onClick={onOpen}>
      <span className={`imp imp-${t.imp}`}>{t.imp}</span>
      <span className="ttl">
        {t.title}
        <span className="sub small" style={{ display: 'block' }}>
          {t.sub} ・ {read ? '読んだ' : '未読'} ・ {items.length}枚
        </span>
        {read && <LevelBar items={items} />}
      </span>
      <span className="sub" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

function LevelBar({ items }: { items: MemoItem[] }) {
  if (!items.length) return null;
  const c: Record<Level, number> = { new: 0, learning: 0, young: 0, mature: 0 };
  for (const i of items) c[levelOf(i.mem)]++;
  return (
    <div className="lvbar" role="img" aria-label={LEVELS.map((l) => `${LEVEL_LABEL[l]}${c[l]}`).join('、') + `、未学習${c.new}`} style={{ marginTop: 4 }}>
      {LEVELS.map((l) => (
        <div key={l} className={`lv-${l}`} style={{ width: `${(c[l] / items.length) * 100}%` }} />
      ))}
    </div>
  );
}

function HowItWorks() {
  const rows: [string, string][] = [
    ['理解してから覚える', '新しい項目は、まずテキストを通して読んで意味をつかみます。意味の分かったことは覚えやすく、忘れにくくなります（「詳解」は理由や背景の理解のために読みます）。'],
    ['読んだらすぐ思い出す', '読み終えたらすぐにカードで思い出します。読み返すより、思い出そうとする方が記憶に残ります（テスト効果）。'],
    ['見ないで思い出してから開く', '答えを見る前に、頭の中で（できれば声に出すか書いて）答えを作ります。ヒントは最初の1文字だけ。'],
    ['忘れかけた頃に復習する', 'カードごとに「どれくらい覚えているか」を計算し、思い出せる確率が下がってきた頃に出します。うまく思い出せるほど間隔が伸びます（間隔反復）。'],
    ['段階的に隠す', '最初は太字の重要語だけを隠し、覚えるにつれて隠す部分を増やし、最後は見出しだけで全文を思い出します。答案で書けるところまで持っていきます。'],
    ['重要度で配分する', '重要度Aは高めの記憶率（92％）、Cは低め（82％）を目標にして、時間を重要な所に回します。試験の30日前からは目標を上げ、試験の3日前に最後の確認が入るようにします。'],
    ['テーマを混ぜる', '復習は同じテーマが続かないように混ぜて出します。似た論点の区別がつきやすくなります。'],
    ['忘れたらその日のうちにもう一度', '「忘れた」カードは数枚後にもう一度出します。'],
    ['短く、毎日', '1回20枚・10分ほど。まとめて長くやるより、短い時間を何日にも分けた方が長く覚えていられます。寝る前に少し復習して、翌朝もう一度思い出すのも効果的です。'],
  ];
  return (
    <div className="stack" style={{ gap: 8 }}>
      {rows.map(([h, b]) => (
        <div key={h} className="box tight">
          <b style={{ fontSize: 14 }}>{h}</b>
          <div className="small" style={{ lineHeight: 1.7, marginTop: 2 }}>
            {b}
          </div>
        </div>
      ))}
      <div className="note">
        参考：
        <a href="https://doi.org/10.1111/j.1467-9280.2006.01693.x" target="_blank" rel="noreferrer">
          Roediger &amp; Karpicke (2006) テスト効果
        </a>
        ／
        <a href="https://doi.org/10.1037/0033-2909.132.3.354" target="_blank" rel="noreferrer">
          Cepeda ほか (2006) 分散学習のメタ分析
        </a>
        ／
        <a href="https://doi.org/10.1177/1529100612453266" target="_blank" rel="noreferrer">
          Dunlosky ほか (2013) 学習法の効果の比較
        </a>
        ／
        <a href="https://github.com/open-spaced-repetition/fsrs4anki" target="_blank" rel="noreferrer">
          FSRS（復習間隔の計算式）
        </a>
      </div>
    </div>
  );
}
