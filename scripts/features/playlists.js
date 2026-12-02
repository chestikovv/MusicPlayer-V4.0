// scripts/features/playlists.js
// Плейлисты: создание, переименование, обложка, удаление, добавление трека в плейлист.

function saveEdit() {
    if (!db) return;

    if (editTarget.type === 'create') {
        const val = document.getElementById('edit-input').value.trim();
        if (!val) return;

        if (!playlists[val] && val !== DEFAULT_PLAYLIST) {
            playlists[val] = makePlaylist(val);
            savePlaylistStructure();
        }
    } else {
        const trackName = document.getElementById('edit-track-name').value.trim();
        if (!trackName) {
            showNotification('Введите название трека');
            return;
        }

        const track = editTarget.track;
        if (!track) return;

        track.name = trackName;
        track.artists = getArtistsFromInputs();
        track.album = document.getElementById('edit-track-album').value.trim();
        track.artist = track.artists.join(' feat. ');

        const coverChanged = editTarget.pendingCover !== undefined;
        if (coverChanged) {
            applyTrackCover(track, editTarget.pendingCover, editTarget.pendingThumb, editTarget.pendingCrop);
        }

        persistTrack(track).then(() => {
            updateAlbumsFromTracks();
            renderPlaylistsAndAlbums();
            renderTracksForActiveView();
            refreshCurrentTrackView(track);
            if (coverChanged) showNotification(track.cover ? 'Обложка сохранена' : 'Обложка убрана');
        }).catch(err => {
            console.error('Не удалось сохранить трек', err);
            showNotification('Не удалось сохранить изменения');
        });
    }

    renderPlaylistsAndAlbums();
    renderTracksForActiveView();
    closeEditModal();
}

function deleteActivePlaylist(name = activePlaylist) {
    if (!db || name === DEFAULT_PLAYLIST || !playlists[name]) return;
    if (playlists[name].cover) URL.revokeObjectURL(playlists[name].cover);
    db.transaction(['playlist_covers'], 'readwrite').objectStore('playlist_covers').delete(name);
    delete playlists[name]; // треки остаются в библиотеке, дублей больше не появляется
    if (activePlaylist === name) activePlaylist = DEFAULT_PLAYLIST;
    savePlaylistStructure();
    renderPlaylistsAndAlbums();
    renderTracksForActiveView();
    closeConfirmModal();
    closePlaylistEditModal();
}

function openMoveModal() {
    const track = getCurrentTrack();
    if (!track) { showNotification('Сначала выберите трек'); return; }
    const names = Object.keys(playlists).filter(n => n !== DEFAULT_PLAYLIST);
    if (!names.length) { showNotification('Сначала создайте плейлист'); return; }

    const mList = document.getElementById('modal-playlist-list');
    mList.innerHTML = '';
    names.forEach(name => {
        const d = document.createElement('div');
        d.className = 'modal-playlist-btn';
        d.textContent = playlists[name].name || name;
        d.onclick = () => {
            const p = playlists[name];
            closeMoveModal();
            if (p.trackIds.includes(track.id)) { showNotification('Трек уже в этом плейлисте'); return; }
            p.trackIds.push(track.id); // ссылка на трек, а не копия файла
            savePlaylistStructure(); renderPlaylists();
            if (activePlaylist === name && !activeAlbum) renderTracksForActiveView();
            showNotification(`Трек добавлен в плейлист "${p.name || name}"`);
        };
        mList.appendChild(d);
    });
    document.getElementById('move-modal').style.display = 'flex';
}

function openEditModal(type, old, idx = null) {
    editTarget = { type, old, idx };

    if (type === 'playlist') {
        document.getElementById('edit-modal-title').textContent = 'Переименовать плейлист';
        document.getElementById('track-edit-fields').style.display = 'none';
        document.getElementById('edit-input').style.display = 'block';
        document.getElementById('edit-input').value = old;
        document.getElementById('edit-input').placeholder = 'Название плейлиста';
    }
    document.getElementById('edit-modal').style.display = 'flex';
}

function openCreatePlaylistModal() {
    editTarget = { type: 'create' };
    document.getElementById('edit-modal-title').textContent = 'Новый плейлист';
    document.getElementById('track-edit-fields').style.display = 'none';
    document.getElementById('edit-input').style.display = 'block';
    document.getElementById('edit-input').value = '';
    document.getElementById('edit-modal').style.display = 'flex';
}

function closeEditModal() {
    if (editTarget && editTarget.previewUrl) URL.revokeObjectURL(editTarget.previewUrl);
    document.getElementById('edit-track-cover-input').value = '';
    document.getElementById('edit-modal').style.display = 'none';
    document.getElementById('track-edit-fields').style.display = 'none';
    document.getElementById('edit-input').style.display = 'block';
    document.getElementById('artists-container').innerHTML = '';
}

function closeMoveModal() {
    document.getElementById('move-modal').style.display = 'none';
}

function openPlaylistEditModal(playlistName) {
    const playlist = playlists[playlistName];
    if (!playlist) return;

    editTarget = { type: 'playlist', old: playlistName };

    document.getElementById('playlist-edit-name').value = playlist.name || playlistName;

    const coverImg = document.getElementById('playlist-edit-cover-img');
    if (playlist.cover) {
        coverImg.src = playlist.cover;
    } else {
        coverImg.src = 'assets/icons/me-question.png';
    }

    document.getElementById('playlist-edit-modal').style.display = 'flex';
}

function closePlaylistEditModal() {
    document.getElementById('playlist-edit-modal').style.display = 'none';
    document.getElementById('playlist-cover-input').value = '';
}

function savePlaylistEdit() {
    const newName = document.getElementById('playlist-edit-name').value.trim();
    const oldName = editTarget.old;
    if (!newName) { showNotification('Введите название плейлиста'); return; }
    if (oldName === DEFAULT_PLAYLIST) {
        showNotification('Нельзя редактировать плейлист "Все треки"');
        closePlaylistEditModal();
        return;
    }
    if (newName !== oldName) {
        if (playlists[newName]) { showNotification('Плейлист с таким именем уже существует'); return; }
        const p = playlists[oldName];
        p.name = newName;
        playlists = Object.fromEntries(Object.entries(playlists).map(([k, v]) => [k === oldName ? newName : k, v]));
        if (p.coverBlob && db) {
            const st = db.transaction(['playlist_covers'], 'readwrite').objectStore('playlist_covers');
            st.delete(oldName); st.put(p.coverBlob, newName);
        }
        if (activePlaylist === oldName) activePlaylist = newName;
        editTarget.old = newName;
    }
    savePlaylistStructure();
    renderPlaylists();
    closePlaylistEditModal();
    showNotification('Плейлист сохранён');
}

function changePlaylistCover(file) {
    if (!file || !editTarget || !editTarget.old) return;

    const playlistName = editTarget.old;
    const playlist = playlists[playlistName];

    if (!playlist) return;

    if (db && db.objectStoreNames.contains('playlist_covers')) {
        const tx = db.transaction(['playlist_covers'], 'readwrite');
        const store = tx.objectStore('playlist_covers');
        store.put(file, playlistName).onsuccess = () => {
            console.log('Обложка плейлиста сохранена');
        };
    }

    if (playlist.cover) URL.revokeObjectURL(playlist.cover);
    const coverUrl = URL.createObjectURL(file);

    document.getElementById('playlist-edit-cover-img').src = coverUrl;

    playlist.cover = coverUrl;
    playlist.coverBlob = file;

    savePlaylistStructure();
    renderPlaylists();

    showNotification('Обложка плейлиста сохранена');
}
