import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * ビルド時に sw.js を作る。ビルドで出たファイルをすべて先にキャッシュし、
 * 以降はネットにつながらなくてもアプリが開けるようにする。
 * 教材データ（カード）はアプリに含めないので、ここにも入らない。
 */
function serviceWorker(): Plugin {
  return {
    name: 'offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', ...Object.keys(bundle)];
      const version = Date.now().toString(36);
      const source = `// 自動生成
const CACHE = 'boki-drill-${version}';
const FILES = ${JSON.stringify([...new Set(files)])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // 画面はキャッシュを優先し、オフラインでも開けるようにする
    e.respondWith(caches.match('index.html').then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // GitHub Pages などのサブパスでも動くよう相対パスにする
  base: './',
  plugins: [react(), serviceWorker()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
});
