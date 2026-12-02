// scripts/ui/panels.js
// Боковые панели и выезжающие drawer-ы: сворачивание, история браузера, Escape.

function toggleSidebar() {
    if (isMobileView()) {
        setDrawer('sidebar', !isSidebarOpen);
        return;
    }
    isSidebarCollapsed = !isSidebarCollapsed;
    localStorage.setItem('sidebarCollapsed', isSidebarCollapsed);
    applyPanelStates();
    renderPlaylistsAndAlbums();
}

function toggleTracksPanel() {
    if (isMobileView()) {
        setDrawer('tracks', !isTracksOpen);
        return;
    }
    isTracksPanelCollapsed = !isTracksPanelCollapsed;
    localStorage.setItem('tracksPanelCollapsed', isTracksPanelCollapsed);
    applyPanelStates();
    renderTracksForActiveView();
}

// Открыть/закрыть мобильную панель ('sidebar' | 'tracks')
function setDrawer(name, open) {
    isSidebarOpen = name === 'sidebar' ? open : false;
    isTracksOpen = name === 'tracks' ? open : false;
    syncDrawerHistory();
    applyPanelStates();

    // При открытии списка треков показываем текущий трек
    if (name === 'tracks' && open) {
        requestAnimationFrame(() => {
            const active = document.querySelector('#songs-container .item.active');
            if (active) active.scrollIntoView({ block: 'center' });
        });
    }
}

function closeDrawers() {
    isSidebarOpen = false;
    isTracksOpen = false;
    syncDrawerHistory();
    applyPanelStates();
}

// Кнопка «Назад» на Android закрывает панель, а не уходит со страницы
let drawerHistoryPushed = false;

function syncDrawerHistory() {
    const anyOpen = isSidebarOpen || isTracksOpen;
    try {
        if (anyOpen && !drawerHistoryPushed) {
            history.pushState({ drawer: true }, '');
            drawerHistoryPushed = true;
        } else if (!anyOpen && drawerHistoryPushed) {
            drawerHistoryPushed = false;
            history.back();
        }
    } catch (e) { drawerHistoryPushed = false; }
}

window.addEventListener('popstate', () => {
    if (drawerHistoryPushed) {
        drawerHistoryPushed = false;
        isSidebarOpen = false;
        isTracksOpen = false;
        applyPanelStates();
    }
});

function applyPanelStates() {
    const sidebar = document.querySelector('.sidebar');
    const tracksPanel = document.querySelector('.tracks-panel');
    const backdrop = document.getElementById('drawer-backdrop');
    const mobile = isMobileView();

    if (sidebar) {
        sidebar.classList.toggle('collapsed', !mobile && isSidebarCollapsed);
        sidebar.classList.toggle('open', mobile && isSidebarOpen);
    }

    if (tracksPanel) {
        tracksPanel.classList.toggle('collapsed', !mobile && isTracksPanelCollapsed);
        tracksPanel.classList.toggle('open', mobile && isTracksOpen);
    }

    const anyOpen = mobile && (isSidebarOpen || isTracksOpen);
    if (backdrop) backdrop.classList.toggle('show', anyOpen);
    document.body.classList.toggle('drawer-open', anyOpen);

    updateMobileNavActive();
}

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && (isSidebarOpen || isTracksOpen)) closeDrawers();
});
