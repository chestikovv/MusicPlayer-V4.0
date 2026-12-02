// scripts/ui/render-playlists.js
// Отрисовка списка плейлистов в левой панели.

function renderPlaylists() {
    const pList = document.getElementById('playlist-list');
    if (!pList) return;

    pList.innerHTML = '';
    Object.keys(playlists).forEach(name => {
        const playlist = playlists[name];
        const el = document.createElement('div');
        el.className = `item ${name === activePlaylist && !activeAlbum ? 'active' : ''}`;

        const trackCount = playlist.tracks?.length || 0;
        el.setAttribute('data-title', `${playlist.name || name} (${trackCount} треков)`);
        el.setAttribute('data-count', trackCount);

        if (isSidebarMini()) {
            const coverSrc = playlist.cover || 'assets/icons/me-question.png';
            el.innerHTML = `<img src="${coverSrc}" class="playlist-cover-mini" onerror="this.src='assets/icons/me-question.png'">`;
        } else {
            const coverSrc = playlist.cover || 'assets/icons/me-question.png';
            el.innerHTML = `
                <img src="${coverSrc}" class="playlist-cover-mini" onerror="this.src='assets/icons/me-question.png'">
                <div style="display: flex; flex-direction: column; width: 100%; overflow: hidden;">
                    <div style="font-weight: 500; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(playlist.name || name)}</div>
                    <div style="font-size: 12px; color: #FFFFFF;">треков: ${trackCount}</div>
                </div>
            `;
        }

        el.onclick = () => {
            activePlaylist = name;
            activeAlbum = null;
            localStorage.setItem('activePlaylistName', name);
            renderTracksForActiveView();
            renderPlaylists();
            renderAlbums();
            if (isMobileView()) setDrawer('tracks', true);
        };

        // У «Все треки» нет кнопок: его нельзя ни удалить, ни переименовать
        if (name !== DEFAULT_PLAYLIST && !isSidebarMini()) {
            const editBtn = document.createElement('button');
            editBtn.className = 'row-action';
            editBtn.setAttribute('aria-label', 'Редактировать плейлист');
            editBtn.title = 'Редактировать';
            editBtn.innerHTML = PENCIL_ICON;
            editBtn.onclick = (e) => {
                e.stopPropagation();
                openPlaylistEditModal(name);
            };
            el.appendChild(editBtn);

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'row-action row-action-danger';
            deleteBtn.setAttribute('aria-label', 'Удалить плейлист');
            deleteBtn.title = 'Удалить плейлист';
            deleteBtn.innerHTML = TRASH_ICON;
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                openDeleteConfirmModal(name);
            };
            el.appendChild(deleteBtn);
        }

        pList.appendChild(el);
    });
}

function renderPlaylistsAndAlbums() {
    renderAlbums();
    renderPlaylists();
}
