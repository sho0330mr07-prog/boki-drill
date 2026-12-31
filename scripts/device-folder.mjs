// 端末用フォルダを作る：_private_cards の中のカードファイルを全部まとめて
// iCloud Drive の「税理士アプリ/教材まとめ.json」に書き出す。
// 使い方: npm run cards
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { homedir } from 'node:os';

const src = join(import.meta.dirname, '..', '..', 'TAC税理士講座', '_private_cards');
const out = process.env.DEVICE_DIR ?? join(homedir(), 'Library', 'Mobile Documents', 'com~apple~CloudDocs', '税理士アプリ');

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : f.endsWith('.json') ? [join(d, f)] : []));
const files = walk(src).sort();
const bundle = { kind: 'zeirishi-bundle', builtAt: new Date().toISOString(), files: [] };
let cards = 0;
for (const p of files) {
  const text = readFileSync(p, 'utf8');
  if (text.includes('会員')) throw new Error(`会員情報らしき文字があるので止めました: ${basename(p)}`);
  const data = JSON.parse(text);
  cards += data.cards?.length ?? 0;
  bundle.files.push({ name: basename(p), ...data });
}
mkdirSync(out, { recursive: true });
writeFileSync(join(out, '教材まとめ.json'), JSON.stringify(bundle));
console.log(`${files.length}ファイル・${cards}問 → ${join(out, '教材まとめ.json')}`);
