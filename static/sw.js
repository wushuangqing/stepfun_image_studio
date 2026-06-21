/**
 * Service Worker — 离线缓存静态资源
 */
const CACHE_NAME = 'stepfun-studio-v3';
const STATIC_ASSETS = [
  '/',
  '/static/css/style.css',
  '/static/js/main.js',
  '/static/js/api.js',
  '/static/js/core/state.js',
  '/static/js/core/util.js',
  '/static/js/core/modal.js',
  '/static/js/core/db.js',
  '/static/js/features/settings.js',
  '/static/js/features/tabs.js',
  '/static/js/features/text2img.js',
  '/static/js/features/edit.js',
  '/static/js/features/prompt-templates.js',
  '/static/js/features/gallery.js',
  '/static/js/features/history.js',
  '/static/js/features/preview.js',
  '/static/js/features/task-queue.js',
  '/static/js/features/account.js',
  '/static/js/features/style-chips.js',
  '/static/js/features/theme.js',
  '/static/js/features/shortcuts.js',
  '/static/js/features/data-manager.js',
  '/static/js/features/favorites.js',
  '/static/js/features/prompt-library.js',
  '/static/js/features/category-detector.js',
  '/static/js/features/inline-enhance.js',
  '/static/js/features/command-palette.js',
  '/static/manifest.json',
];

// 安装：预缓存静态资源
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// 激活：清理旧缓存
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

// 请求拦截：静态资源走缓存，API 请求走网络
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // API 请求不缓存
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // 静态资源：缓存优先
  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return response;
      });
    })
  );
});
