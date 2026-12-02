// scripts/ui/gestures.js
// Свайпы на мобильных: вправо — библиотека, влево — треки.

// Свайп вправо на плеере — библиотека, влево — треки. Открытую панель закрывает свайп в её сторону.
let swipeStart = null;

document.addEventListener('touchstart', function(e) {
    swipeStart = null;
    if (!isMobileView() || e.touches.length !== 1) return;
    // не мешаем ползункам, полям ввода и модальным окнам
    if (e.target.closest('input, textarea, select, .modal-overlay, .dropdown-menu')) return;
    const t = e.touches[0];
    swipeStart = { x: t.clientX, y: t.clientY, time: Date.now() };
}, { passive: true });

document.addEventListener('touchend', function(e) {
    if (!swipeStart) return;
    const start = swipeStart;
    swipeStart = null;
    if (!isMobileView()) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    // только явный горизонтальный жест, не слишком медленный
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - start.time > 700) return;

    if (isSidebarOpen) {
        if (dx < 0) closeDrawers();
    } else if (isTracksOpen) {
        if (dx > 0) closeDrawers();
    } else if (e.target.closest('.player-center')) {
        setDrawer(dx > 0 ? 'sidebar' : 'tracks', true);
    }
}, { passive: true });

document.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });
