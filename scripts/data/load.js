// scripts/data/load.js
// Загрузка библиотеки, плейлистов и настроек из IndexedDB при старте.

async function loadData() {
    const savedStructure = localStorage.getItem('playlist_structure');
    if (savedStructure) {
        try {
            const parsed = JSON.parse(savedStructure);
            Object.entries(parsed).forEach(([key, data]) => {
                if (key && key !== DEFAULT_PLAYLIST) {
                    playlists[key] = makePlaylist(data.name || key);
                }
            });
        } catch(e) {
            console.error("Ошибка структуры плейлистов", e);
        }
    }

    playlists[DEFAULT_PLAYLIST] = makePlaylist(DEFAULT_PLAYLIST);

    changeAccentColor(localStorage.getItem('grig_accent_color') || DEFAULT_COLORS.accent);
    changeMainBgColor(localStorage.getItem('grig_main_bg_color') || DEFAULT_COLORS.bg);
    changePanelBgColor(localStorage.getItem('grig_panel_bg_color') || DEFAULT_COLORS.panel);

    const savedVol = localStorage.getItem('grig_volume');
    // На телефоне ползунка громкости нет — громкость задаётся кнопками устройства
    if (savedVol !== null && !isMobileView()) {
        audio.volume = parseFloat(savedVol);
        volumeSlider.value = Math.sqrt(audio.volume) * 100;
    }

    setPlayerOrientation(localStorage.getItem('playerOrientation') || 'vertical');

    const savedDisplayMode = localStorage.getItem('displayMode');
    if (savedDisplayMode) {
        displayMode = savedDisplayMode;
    }

    if (db) {
        db.transaction(['settings'], 'readonly').objectStore('settings').get('background').onsuccess = (e) => {
            if (e.target.result) updateBackgroundUI(e.target.result);
        };
    }

    if (!db) return;
    const setting = (k) => idbReq(db.transaction(['settings'], 'readonly').objectStore('settings').get(k));
    let songs = await idbReq(db.transaction(['songs'], 'readonly').objectStore('songs').getAll());
    if (await setting('schema') !== 2) {
        try { songs = await migrateToV2(songs); }
        catch (err) { console.error('Не удалось обновить формат библиотеки', err); }
    }
    library.clear();
    songs.forEach(t => {
        t.url = URL.createObjectURL(t.file);
        attachCover(t);
        t.artist = (t.artists || []).join(' feat. ');
        library.set(t.id, t);
    });

    const saved = (await setting('playlist_ids')) || {};
    Object.keys(saved).forEach(n => { if (!playlists[n]) playlists[n] = makePlaylist(n); });
    Object.keys(playlists).forEach(n => {
        if (n !== DEFAULT_PLAYLIST) playlists[n].trackIds = (saved[n] || []).filter(id => library.has(id));
    });
    const order = (saved[DEFAULT_PLAYLIST] || []).filter(id => library.has(id));
    const seen = new Set(order);
    songs.forEach(t => { if (!seen.has(t.id)) order.push(t.id); });
    playlists[DEFAULT_PLAYLIST].trackIds = order;

    for (const name of Object.keys(playlists)) {
        if (name === DEFAULT_PLAYLIST) continue;
        const blob = await idbReq(db.transaction(['playlist_covers'], 'readonly').objectStore('playlist_covers').get(name));
        if (blob) { playlists[name].coverBlob = blob; playlists[name].cover = URL.createObjectURL(blob); }
    }

    const lastId = Number(localStorage.getItem('lastTrackId'));
    const lastList = localStorage.getItem('activePlaylistName');
    if (lastList && playlists[lastList]) activePlaylist = lastList;
    if (library.has(lastId)) {
        const own = playlists[activePlaylist].trackIds;
        playById(lastId, [...(own.includes(lastId) ? own : playlists[DEFAULT_PLAYLIST].trackIds)],
            { autoplay: false, seek: Number(localStorage.getItem('lastTime')) || 0 });
    }
    updateAlbumsFromTracks();
    renderPlaylistsAndAlbums();
    renderTracksForActiveView();
    setTimeout(updateTrackInfoDisplay, 100);
}
