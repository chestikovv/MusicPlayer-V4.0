// scripts/ui/render-tracks.js
// Отрисовка списка треков в правой панели.

function renderTracksForActiveView() {
    const songList = document.getElementById('songs-container');
    if (!songList) return;
    songList.innerHTML = '';

    const inAlbum = !!(activeAlbum && albums[activeAlbum]);
    document.getElementById('current-playlist-name').textContent = inAlbum
        ? `Альбом: ${albums[activeAlbum].name}`
        : `Плейлист: ${playlists[activePlaylist]?.name || activePlaylist}`;

    const q = normalizeText(searchQuery);
    const visible = [];
    viewIds().forEach((id, index) => {
        const t = library.get(id);
        if (!t) return;
        if (q && !normalizeText([t.name, (t.artists || []).join(' '), t.album].join(' ')).includes(q)) return;
        visible.push({ t, index });
    });
    const visibleIds = visible.map(v => v.t.id); // очередь = то, что видно на экране (с учётом поиска)
    const curId = getCurrentTrack()?.id;
    const removeLabel = inAlbum ? 'Убрать из альбома' : (activePlaylist === DEFAULT_PLAYLIST ? 'Удалить трек' : 'Убрать из плейлиста');

    visible.forEach(({ t, index }) => {
        const el = document.createElement('div');
        el.className = `item ${t.id === curId ? 'active' : ''}`;
        el.dataset.id = t.id;
        const artistDisplay = (t.artists || []).join(' feat. ');
        el.setAttribute('data-title', `${t.name}${artistDisplay ? ` - ${artistDisplay}` : ''}`);
        const cover = `<img src="${t.cover || 'assets/icons/me-question.png'}" class="track-mini-cover">`;

        if (isTracksMini()) {
            el.innerHTML = cover;
        } else {
            el.innerHTML = `${cover}
                <span style="flex:1; overflow:hidden;">
                    <div style="font-weight: 500; margin-bottom: 2px;">${escapeHtml(t.name)}</div>
                    ${artistDisplay ? `<div style="font-size: 12px; opacity: 0.7; color: var(--dim);">${escapeHtml(artistDisplay)}</div>` : ''}
                </span>
                <span class="row-action" data-edit aria-label="Редактировать" title="Редактировать">${PENCIL_ICON}</span>
                <span class="row-action" data-remove aria-label="${removeLabel}" title="${removeLabel}">✕</span>`;
            el.querySelector('[data-edit]').onclick = (e) => { e.stopPropagation(); openTrackEditModal(t); };
            el.querySelector('[data-remove]').onclick = (e) => { e.stopPropagation(); removeTrackFromView(t.id); };
        }

        el.onclick = () => {
            playById(t.id, visibleIds);
            if (isMobileView()) setTimeout(closeDrawers, 150);
        };

        if (!inAlbum && !q) { // порядок меняется только в полном списке и теперь сохраняется
            el.draggable = true;
            el.ondragstart = () => { draggedIndex = index; };
            el.ondragover = (e) => e.preventDefault();
            el.ondrop = () => {
                if (draggedIndex === null || draggedIndex === index) return;
                const arr = playlists[activePlaylist].trackIds;
                arr.splice(index, 0, arr.splice(draggedIndex, 1)[0]);
                draggedIndex = null;
                savePlaylistStructure();
                updateAlbumsFromTracks();
                renderTracksForActiveView();
            };
        }
        songList.appendChild(el);
    });

    if (!visible.length && !isTracksMini()) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        if (searchQuery) empty.textContent = 'Ничего не найдено';
        else if (!inAlbum && activePlaylist === DEFAULT_PLAYLIST) {
            empty.innerHTML = '<p>Здесь пока пусто</p><button class="btn-main" type="button">Добавить музыку</button>';
            empty.querySelector('button').onclick = openAddMusicModal;
        } else empty.textContent = 'В этом плейлисте пока нет треков. Откройте трек в плеере и нажмите «+», чтобы добавить его сюда';
        songList.appendChild(empty);
    }
}
