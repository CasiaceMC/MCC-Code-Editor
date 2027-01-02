const CACHE_NAME = 'casiacemc-app-v2.18.0';
// Monaco only changes with its own version, so app updates keep it.
const MONACO_CACHE = 'casiacemc-monaco-0.55.1';

// ── Cached files ──
const FILES_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './main.css',
  './styles/editor.css',
  './styles/files-panel.css',
  './styles/home.css',
  './styles/preview.css',
  './styles/settings.css',
  './styles/snippets.css',
  './main.js',
  './storage.js',
  './error-console.js',
  './assets/editor-overlays.js',
  './assets/files-panel.js',
  './assets/interface-settings.js',
  './assets/keyboard-toolbar.js',
  './assets/language-helpers/jsCode-Helper.js',
  './assets/language-helpers/jsonCode-Helper.js',
  './assets/language-helpers/lang-Helper.js',
  './assets/language-helpers/mcfunction-Helper.js',
  './assets/language-helpers/molang-Helper.js',
  './assets/language-helpers/txt-Helper.js',
  './assets/more-settings.js',
  './assets/pickers.js',
  './assets/projects-panel.js',
  './assets/settings-panel.js',
  './assets/snippets.js',
  './assets/touch-input.js',
  './assets/world-archiver/world-Archiver-worker.js',
  './assets/world-archiver/world-Archiver.js',
  './assets/icons/common/add-pack.svg',
  './assets/icons/common/code.svg',
  './assets/icons/common/files.svg',
  './assets/icons/common/info.svg',
  './assets/icons/common/options.svg',
  './assets/icons/common/pack-export.svg',
  './assets/icons/common/pack.svg',
  './assets/icons/common/pencil.svg',
  './assets/icons/common/rotate-ccw.svg',
  './assets/icons/common/save.svg',
  './assets/icons/common/settings.svg',
  './assets/icons/common/trash.svg',
  './assets/icons/editor/bug.svg',
  './assets/icons/editor/comment.svg',
  './assets/icons/editor/copy.svg',
  './assets/icons/editor/cut.svg',
  './assets/icons/editor/delete.svg',
  './assets/icons/editor/diagnose.svg',
  './assets/icons/editor/dup-line.svg',
  './assets/icons/editor/find.svg',
  './assets/icons/editor/format.svg',
  './assets/icons/editor/paste.svg',
  './assets/icons/editor/redo.svg',
  './assets/icons/editor/replace-all.svg',
  './assets/icons/editor/replace.svg',
  './assets/icons/editor/select-all.svg',
  './assets/icons/editor/select-brackets.svg',
  './assets/icons/editor/undo.svg',
  './assets/icons/editor/wallpaper.svg',
  './assets/icons/files/copy-files.svg',
  './assets/icons/files/copy-folders.svg',
  './assets/icons/files/create-file.svg',
  './assets/icons/files/create-folder.svg',
  './assets/icons/files/file-changed.svg',
  './assets/icons/files/file-list-size.svg',
  './assets/icons/files/saved-file.svg',
  './assets/icons/files/saved-folder.svg',
  './assets/icons/files/upload-file.svg',
  './assets/icons/files/upload-folder.svg',
  './assets/icons/media/pause.svg',
  './assets/icons/media/play.svg',
  './assets/icons/settings/bug-off.svg',
  './assets/icons/settings/create-snippet.svg',
  './assets/icons/settings/library.svg',
  './assets/icons/settings/file-code.svg',
  './assets/icons/settings/font.svg',
  './assets/icons/settings/highlighter.svg',
  './assets/icons/settings/interface.svg',
  './assets/icons/settings/moon.svg',
  './assets/icons/settings/palette.svg',
  './assets/icons/settings/replace-bg.svg',
  './assets/icons/settings/snippet.svg',
  './assets/icons/settings/sun.svg',
  './assets/icons/settings/tab.svg',
  './assets/icons/settings/update.svg',
  './assets/icons/settings/upload-bg.svg',
  './assets/icons/settings/upload.svg',
  './assets/world-archiver/test_world/level.dat',
  './assets/world-archiver/test_world/world_behavior_packs.json',
  './assets/world-archiver/test_world/world_resource_packs.json',
  './assets/world-archiver/test_world/db/000003.log',
  './assets/world-archiver/test_world/db/CURRENT',
  './assets/world-archiver/test_world/db/MANIFEST-000002'
];

// Everything the editor loads from Monaco, saved up front so it works offline.
// These names change when Monaco is upgraded.
const MONACO_FILES = [
  'loader.js',
  'editor/editor.main.js',
  'editor/editor.main.css',
  'editor.api-CalNCsUg.js',
  'nls.messages-loader.js',
  'workers-DcJshg-q.js',
  'basic-languages/monaco.contribution.js',
  'monaco.contribution-D2OdxNBt.js',
  'monaco.contribution-DO3azKX8.js',
  'monaco.contribution-EcChJV6a.js',
  'monaco.contribution-qLAYrEOP.js',
  'javascript-PczUCGdz.js',
  'typescript-DfOrAzoV.js',
  'jsonMode-DULH5oaX.js',
  'tsMode-CZz1Umrk.js',
  'lspLanguageFeatures-kM9O9rjY.js',
  'assets/editor.worker-Be8ye1pW.js',
  'assets/json.worker-DKiEKt88.js',
  'assets/ts.worker-CMbG-7ft.js'
].map((name) => './assets/monaco/min/vs/' + name);

// ── Install log ──
const report = (text) => self.clients.matchAll({ includeUncontrolled: true, type: 'window' })
  .then((clients) => clients.forEach((client) => client.postMessage({ type: 'mcc-install-log', text })));

// Files already saved are skipped, so app updates don't download Monaco again.
async function cacheMonaco() {
  const cache = await caches.open(MONACO_CACHE);
  let done = 0;
  for (const path of MONACO_FILES) {
    if (!(await cache.match(path))) await cache.add(fresh(path));
    done++;
    await report('Editor ' + done + '/' + MONACO_FILES.length + '  ' + path.split('/').pop());
  }
}

// ── Lifecycle ──
const OPTIONAL = /\.(svg|dat|log|json)$|\/(CURRENT|MANIFEST-\d+)$/;

// 'reload' skips the browser's HTTP cache, so an update never stores old copies.
const fresh = (path) => new Request(path, { cache: 'reload' });

self.addEventListener('install', (event) => {
  event.waitUntil(
    report('Saving app files…')
      .then(() => caches.open(CACHE_NAME))
      .then((cache) => Promise.all([
        cache.addAll(FILES_TO_CACHE.filter((path) => !OPTIONAL.test(path)).map(fresh)),
        // A missing icon must not block the whole update.
        Promise.allSettled(FILES_TO_CACHE.filter((path) => OPTIONAL.test(path)).map((path) => cache.add(fresh(path))))
      ]))
      .then(() => report('App files saved'))
      .then(cacheMonaco)
      .then(() => report('Ready for offline use'))
  );
  self.skipWaiting();
});

// Removes old file caches only. Projects live in IndexedDB and are never touched.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('casiacemc-') && key !== CACHE_NAME && key !== MONACO_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// ── Cache first ──
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;
  if (url.origin !== self.location.origin) return;

  const cacheName = url.pathname.includes('/assets/monaco/') ? MONACO_CACHE : CACHE_NAME;

  event.respondWith(
    caches.open(cacheName).then((cache) =>
      cache.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;

        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        });
      })
    )
  );
});
