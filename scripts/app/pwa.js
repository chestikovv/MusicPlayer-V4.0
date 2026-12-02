// scripts/app/pwa.js
// PWA: офлайн-режим и установка. Service worker работает только на HTTPS или localhost.

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker не зарегистрирован:', err));
    });
}
