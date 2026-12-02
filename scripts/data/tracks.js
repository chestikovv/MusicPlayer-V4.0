// scripts/data/tracks.js
// Операции над треками в библиотеке: текущий трек, сохранение, удаление.

// Реальный объект текущего трека (в альбоме список строится копиями, поэтому ищем оригинал по id)
function getCurrentTrack() { return library.get(queue.ids[queue.pos]) || null; }

// Сохранение трека в IndexedDB
function persistTrack(track) {
    return new Promise((resolve, reject) => {
        if (!db) return reject(new Error('База данных недоступна'));
        const req = db.transaction(['songs'], 'readwrite').objectStore('songs').put({
            id: track.id,
            name: track.name,
            artists: track.artists || [],
            album: track.album || '',
            file: track.file,
            coverBlob: track.coverBlob || null,
            coverThumb: track.coverThumb || null,
            coverCrop: track.coverCrop || null
        });
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
}

// Если изменённый трек сейчас играет — обновляем плеер
function refreshCurrentTrackView(track) {
    const current = getCurrentTrack();
    if (!current || !track || current.id !== track.id) return;
    document.getElementById('current-track-title').textContent = track.name;
    setMainCover(track);
    updateArtistsDisplay(track.artists || []);
    updateMediaSession();
}

// ✕ в строке: в альбоме — убрать из альбома, в «Все треки» — удалить из библиотеки, в плейлисте — убрать из плейлиста
function removeTrackFromView(id) {
    const t = library.get(id);
    if (!t) return;
    if (activeAlbum && albums[activeAlbum]) {
        t.album = '';
        persistTrack(t).then(() => {
            updateAlbumsFromTracks(); renderPlaylists(); renderTracksForActiveView();
            showNotification('Трек убран из альбома');
        }).catch(() => showNotification('Не удалось сохранить изменения'));
    } else if (activePlaylist === DEFAULT_PLAYLIST) {
        deleteTrackEverywhere(id);
    } else {
        const p = playlists[activePlaylist];
        p.trackIds = p.trackIds.filter(x => x !== id);
        savePlaylistStructure(); renderPlaylists(); renderTracksForActiveView();
        showNotification('Трек убран из плейлиста');
    }
}

function deleteTrackEverywhere(id) {
    const t = library.get(id);
    if (!t || !db) return;
    askConfirm({
        text: `Удалить трек "${t.name}" из библиотеки и всех плейлистов?`,
        onConfirm: () => {
            db.transaction(['songs'], 'readwrite').objectStore('songs').delete(id).onsuccess = () => {
                const curId = getCurrentTrack()?.id;
                library.delete(id);
                Object.values(playlists).forEach(p => { p.trackIds = p.trackIds.filter(x => x !== id); });
                queue.ids = queue.ids.filter(x => x !== id);
                queue.pos = queue.ids.indexOf(curId);
                if (curId === id) {
                    audio.pause(); audio.removeAttribute('src'); audio.load();
                    updatePlayIcon(false);
                    document.getElementById('current-track-title').textContent = 'Выберите трек';
                    updateArtistsDisplay([]);
                }
                URL.revokeObjectURL(t.url);
                if (t.cover) URL.revokeObjectURL(t.cover);
                if (t.coverAnim) URL.revokeObjectURL(t.coverAnim);
                savePlaylistStructure(); updateAlbumsFromTracks(); renderPlaylistsAndAlbums(); renderTracksForActiveView();
            };
        }
    });
}
