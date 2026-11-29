import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');
const wbHtmlPath = path.join(distDir, 'workbench.html');

if (!fs.existsSync(wbHtmlPath)) {
  throw new Error('[build-sw] dist/workbench.html not found. Run vite build first.');
}

const wbHtml = fs.readFileSync(wbHtmlPath, 'utf8');
const assetSet = new Set(['./workbench.html', './favicon.svg', './media/ima_qr.png']);

for (const match of wbHtml.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)) {
  assetSet.add(match[1]);
}

const precacheList = [...assetSet].sort();
const hash = crypto.createHash('sha256');
for (const rel of precacheList) {
  const full = path.join(distDir, rel.replace(/^\.\//, ''));
  if (!fs.existsSync(full)) {
    throw new Error(`[build-sw] Precached asset missing in dist/: ${rel}`);
  }
  hash.update(rel);
  hash.update('\0');
  hash.update(fs.readFileSync(full));
  hash.update('\0');
}

const cacheName = `fintax-wb-${hash.digest('hex').slice(0, 12)}`;

const swSource = `// Auto-generated offline app-shell Service Worker for FINTAX Local-First Workbench.
// Precaches workbench.html and its exact hashed local assets so offline reload works reliably.

const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(precacheList, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('fintax-wb-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'FINTAX_SW_PING') {
    const reply = { type: 'FINTAX_SW_READY', cacheName: CACHE_NAME };
    if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
    else event.source?.postMessage?.(reply);
  }
});

const PRECACHE_PATH_SET = new Set(
  PRECACHE_URLS.map((rel) => new URL(rel, self.location.href).pathname)
);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isWorkbenchDoc = req.mode === 'navigate' && /\\/workbench\\.html$/i.test(url.pathname);
  if (isWorkbenchDoc) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match('./workbench.html', { ignoreSearch: true, ignoreVary: true }).then((cached) => {
          if (cached) return cached;
          return fetch(req);
        })
      )
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      // ignoreVary: true prevents cache misses when static servers emit Vary: Origin
      // while <script type="module" crossorigin> / <link crossorigin> sends an Origin header on reload.
      const exact = await cache.match(req, { ignoreSearch: false, ignoreVary: true });
      if (exact) return exact;
      if (PRECACHE_PATH_SET.has(url.pathname)) {
        const byPath = await cache.match(url.pathname, { ignoreSearch: true, ignoreVary: true });
        if (byPath) return byPath;
      }
      return fetch(req);
    })
  );
});
`;

fs.writeFileSync(path.join(distDir, 'sw-workbench.js'), swSource, 'utf8');
console.log(`[build-sw] Generated dist/sw-workbench.js (${cacheName}, ${precacheList.length} precached assets).`);
