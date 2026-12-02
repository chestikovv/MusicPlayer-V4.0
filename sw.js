// Service worker: оболочка плеера (HTML/CSS/JS/иконки) работает офлайн.
// Музыка лежит в IndexedDB браузера и от сети не зависит.
// Чтобы принудительно обновить кэш после правок, увеличьте номер версии.
const CACHE = 'chestikovv-player-v4';
const SHELL = [
    './',
    'index.html',
    'styles/main.css',
    'styles/base.css',
    'styles/layout/panels.css',
    'styles/components/tooltips.css',
    'styles/components/logo.css',
    'styles/layout/player.css',
    'styles/components/cover-glow.css',
    'styles/components/indicators.css',
    'styles/components/controls.css',
    'styles/components/lists.css',
    'styles/components/search.css',
    'styles/components/modals.css',
    'styles/components/settings.css',
    'styles/components/settings-glow.css',
    'styles/components/forms.css',
    'styles/components/sleep-timer.css',
    'styles/layout/orientation.css',
    'styles/responsive/desktop.css',
    'styles/components/common.css',
    'styles/components/track-edit.css',
    'styles/components/empty-state.css',
    'styles/responsive/touch.css',
    'styles/responsive/mobile.css',
    'styles/responsive/mobile-small.css',
    'styles/components/a11y.css',
    'styles/components/gif-editor.css',
    'scripts/core/utils.js',
    'scripts/core/state.js',
    'scripts/data/db.js',
    'scripts/data/tracks.js',
    'scripts/data/load.js',
    'scripts/ui/notifications.js',
    'scripts/ui/icons.js',
    'scripts/ui/confirm.js',
    'scripts/ui/modals.js',
    'scripts/ui/panels.js',
    'scripts/ui/mobile-nav.js',
    'scripts/ui/gestures.js',
    'scripts/ui/dropdown-menu.js',
    'scripts/ui/equalizer.js',
    'scripts/ui/render-playlists.js',
    'scripts/ui/render-tracks.js',
    'scripts/player/playback.js',
    'scripts/player/media-session.js',
    'scripts/player/hotkeys.js',
    'scripts/player/track-info.js',
    'scripts/features/search.js',
    'scripts/features/sleep-timer.js',
    'scripts/features/ab-loop.js',
    'scripts/features/albums.js',
    'scripts/features/playlists.js',
    'scripts/features/track-edit.js',
    'scripts/features/appearance.js',
    'scripts/features/covers.js',
    'scripts/features/gif-covers.js',
    'scripts/features/cover-glow.js',
    'scripts/features/glow-settings.js',
    'scripts/metadata/track-name.js',
    'scripts/metadata/tag-reader.js',
    'scripts/import/zip.js',
    'scripts/import/upload.js',
    'scripts/app/pwa.js',
    'scripts/app/bootstrap.js',
    'manifest.json',
    'assets/icons/meicon.png',
    'assets/icons/me-question.png'
];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        // Отсутствующий файл не должен ломать установку целиком
        await Promise.allSettled(SHELL.map(url => cache.add(url)));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n)));
        await self.clients.claim();
    })());
});

// Сеть в приоритете (код всегда свежий), при отсутствии сети или таймауте берём кэш
async function networkFirst(request) {
    const cache = await caches.open(CACHE);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
    try {
        const response = await fetch(request, { signal: controller.signal });
        if (response.ok) cache.put(request, response.clone()).catch(() => {});
        return response;
    } catch (err) {
        const hit = await cache.match(request, { ignoreSearch: true });
        if (hit) return hit;
        if (request.mode === 'navigate') {
            const page = (await cache.match('index.html')) || (await cache.match('./'));
            if (page) return page;
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    if (new URL(request.url).origin !== self.location.origin) return;
    event.respondWith(networkFirst(request));
});