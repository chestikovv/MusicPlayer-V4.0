// scripts/features/albums.js
// Альбомы: сбор из тегов треков, отрисовка, удаление.

function updateAlbumsFromTracks() {
    const map = new Map();
    playlists[DEFAULT_PLAYLIST].trackIds.forEach(id => {
        const t = library.get(id);
        const name = t && (t.album || '').trim();
        if (!name) return;
        const key = name.toLowerCase();
        if (!map.has(key)) map.set(key, { name, trackIds: [], cover: null });
        const a = map.get(key);
        a.trackIds.push(id);
        if (!a.cover && t.cover) a.cover = t.cover; // альбом без обложки больше не пропадает
    });
    const next = {};
    map.forEach((a, key) => {
        if (a.trackIds.length < 2) return;
        const albumId = 'album_' + key.replace(/\s+/g, '_');
        next[albumId] = { id: albumId, ...a };
    });
    albums = next;
    if (activeAlbum && !albums[activeAlbum]) { activeAlbum = null; activePlaylist = DEFAULT_PLAYLIST; }
    renderAlbums();
}

function renderAlbums() {
    const albumsList = document.getElementById('albums-list');
    if (!albumsList) return;

    albumsList.innerHTML = '';

    const sidebarEl = document.querySelector('.sidebar');
    if (sidebarEl) sidebarEl.classList.toggle('no-albums', !Object.keys(albums).length);

    if (!Object.keys(albums).length && !isSidebarMini()) {
        albumsList.innerHTML = '<div class="empty-state">Альбомы появятся автоматически, когда у двух и более треков совпадёт название альбома</div>';
        return;
    }

    Object.values(albums).forEach(album => {
        const el = document.createElement('div');
        el.className = `album-item ${activeAlbum === album.id ? 'active' : ''}`;
        el.setAttribute('data-title', album.name);
        el.setAttribute('data-count', album.trackIds.length);

        if (isSidebarMini()) {
            el.innerHTML = `<img src="${album.cover || 'assets/icons/me-question.png'}" class="album-cover">`;
        } else {
            el.innerHTML = `
                <img src="${album.cover || 'assets/icons/me-question.png'}" class="album-cover">
                <div class="album-info">
                    <div class="album-name">${escapeHtml(album.name)}</div>
                    <div class="album-track-count">${album.trackIds.length} треков</div>
                </div>
            `;
        }

        el.onclick = (e) => {
            e.stopPropagation();
            if (activeAlbum === album.id) {
                activeAlbum = null;
                activePlaylist = DEFAULT_PLAYLIST;
            } else {
                activeAlbum = album.id;
                activePlaylist = null;
            }
            renderTracksForActiveView();
            renderPlaylists();
            renderAlbums();
            if (isMobileView()) setDrawer('tracks', true);
        };

        const askDeleteAlbum = (e) => {
            e.stopPropagation();
            askConfirm({
                text: `Убрать альбом "${album.name}"? Треки останутся в библиотеке.`,
                onConfirm: () => deleteAlbum(album.id)
            });
        };
        el.ondblclick = askDeleteAlbum;

        // На телефонах двойного клика нет — отдельная кнопка
        if (!isSidebarMini()) {
            const delBtn = document.createElement('button');
            delBtn.className = 'row-action touch-only';
            delBtn.setAttribute('aria-label', 'Удалить альбом');
            delBtn.textContent = '✕';
            delBtn.onclick = askDeleteAlbum;
            el.appendChild(delBtn);
        }

        albumsList.appendChild(el);
    });
}

function deleteAlbum(albumId) { // убирает название альбома у треков, сами треки остаются
    const a = albums[albumId];
    if (!a) return;
    Promise.all(a.trackIds.map(id => { const t = library.get(id); t.album = ''; return persistTrack(t); }))
        .then(() => { updateAlbumsFromTracks(); renderPlaylists(); renderTracksForActiveView(); })
        .catch(() => showNotification('Не удалось сохранить изменения'));
}
