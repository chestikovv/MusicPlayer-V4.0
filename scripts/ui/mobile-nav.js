// scripts/ui/mobile-nav.js
// Нижняя навигация мобильной версии и реакция на смену режима (ПК/мобильный).

function showMainPlayer() {
    closeDrawers();
}

function updateMobileNavActive() {
    const leftBtn = document.getElementById('mobile-nav-left');
    const playerBtn = document.getElementById('mobile-nav-player');
    const rightBtn = document.getElementById('mobile-nav-right');
    if (!leftBtn || !playerBtn || !rightBtn) return;

    const mobile = isMobileView();
    leftBtn.classList.toggle('active', mobile && isSidebarOpen);
    rightBtn.classList.toggle('active', mobile && isTracksOpen);
    playerBtn.classList.toggle('active', !(mobile && (isSidebarOpen || isTracksOpen)));
}

// Переход между мобильным и десктопным режимом (поворот экрана, ресайз окна)
function onViewModeChange() {
    closeDrawers();
    renderPlaylistsAndAlbums();
    renderTracksForActiveView();
}

if (MOBILE_QUERY.addEventListener) {
    MOBILE_QUERY.addEventListener('change', onViewModeChange);
} else if (MOBILE_QUERY.addListener) {
    MOBILE_QUERY.addListener(onViewModeChange);
}
