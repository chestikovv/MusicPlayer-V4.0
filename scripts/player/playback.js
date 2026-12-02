// scripts/player/playback.js
// Воспроизведение: очередь, play/pause, следующий/предыдущий, shuffle/repeat, события аудио, ползунки.

function updatePlayIcon(isPlay) {
    document.getElementById('svg-play').style.display = isPlay ? 'none' : 'block';
    document.getElementById('svg-pause').style.display = isPlay ? 'block' : 'none';
    updateEqualizer();
}

function viewIds() {
    if (activeAlbum && albums[activeAlbum]) return [...albums[activeAlbum].trackIds];
    return [...(playlists[activePlaylist]?.trackIds || [])];
}

// Запускает трек. Если передан ids — это новая очередь (то, что видно на экране), иначе играем в текущей.
function playById(id, ids, { autoplay = true, seek = 0 } = {}) {
    const track = library.get(id);
    if (!track) return;
    if (ids) { queue = { ids, pos: ids.indexOf(id) }; shuffleHistory = []; }
    else queue.pos = queue.ids.indexOf(id);
    if (queue.pos < 0) queue = { ids: [id], pos: 0 };

    audio.src = track.url;
    document.getElementById('current-track-title').textContent = track.name;
    updateArtistsDisplay(track.artists || (track.artist ? [track.artist] : []));
    setMainCover(track);
    if (seek) audio.addEventListener('loadedmetadata', () => { audio.currentTime = seek; }, { once: true });
    if (autoplay) audio.play().catch(e => console.warn('Автоплей заблокирован:', e));
    updatePlayIcon(autoplay);

    document.querySelectorAll('#songs-container .item').forEach(el => el.classList.toggle('active', Number(el.dataset.id) === id));
    localStorage.setItem('lastTrackId', id);
    localStorage.setItem('lastTime', seek || 0);
    localStorage.setItem('activePlaylistName', activePlaylist || DEFAULT_PLAYLIST);
    resetABLoop();
    updateTrackInfoDisplay();
    updateMediaSession();
}

// Совместимость: играть трек по номеру в открытом списке
function playTrack(idx, autoplay = true) {
    const ids = viewIds();
    if (ids[idx] !== undefined) playById(ids[idx], ids, { autoplay });
}

function togglePlay() {
    if (!audio.src || audio.src.includes('null')) return;
    audio.paused ? audio.play().catch(() => {}) : audio.pause();
    updatePlayIcon(!audio.paused);
}

function getCurrentTrackList() { return queue.ids.map(id => library.get(id)).filter(Boolean); }

function nextTrack(auto = false) {
    const n = queue.ids.length;
    if (!n) return;
    let pos;
    if (isShuffle && n > 1) {
        shuffleHistory.push(queue.pos);
        do { pos = Math.floor(Math.random() * n); } while (pos === queue.pos);
    } else {
        pos = queue.pos + 1;
        if (pos >= n) {
            if (repeatMode === 'all' || !auto) pos = 0;
            else { audio.pause(); audio.currentTime = 0; updatePlayIcon(false); return; }
        }
    }
    playById(queue.ids[pos]);
}

function prevTrack() {
    const n = queue.ids.length;
    if (!n) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    const pos = (isShuffle && shuffleHistory.length) ? shuffleHistory.pop() : (queue.pos - 1 + n) % n;
    playById(queue.ids[pos]);
}

audio.onended = () => repeatMode === 'one' ? audio.play() : nextTrack(true);

audio.ontimeupdate = () => {
    if (!audio.duration) return;
    const progressPercent = (audio.currentTime / audio.duration) * 100;
    progress.value = progressPercent;
    document.getElementById('time-current').textContent = formatTime(audio.currentTime);

    const now = Date.now();
    if (now - lastMediaPositionUpdate > 1000) {
        lastMediaPositionUpdate = now;
        updateMediaPosition();
    }

    if (abLoop.active && abLoop.a !== null && abLoop.b !== null) {
        if (audio.currentTime >= abLoop.b) {
            audio.currentTime = abLoop.a;
        }
    }
};

audio.onloadedmetadata = () => {
    document.getElementById('time-total').textContent = formatTime(audio.duration);
    updateEqualizer();
    updateMediaPosition();
};

audio.onplay = () => {
    updateEqualizer();
    updatePlayIcon(true);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
};

audio.onpause = () => {
    updateEqualizer();
    updatePlayIcon(false);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
};

progress.oninput = () => audio.currentTime = (progress.value / 100) * audio.duration;

volumeSlider.oninput = () => {
    const val = volumeSlider.value / 100;
    audio.volume = val * val;
    localStorage.setItem('grig_volume', audio.volume);
};

function toggleShuffle() {
    isShuffle = !isShuffle;
    document.getElementById('shuffle-btn').classList.toggle('active', isShuffle);
}

function toggleRepeat() {
    repeatMode = { off: 'all', all: 'one', one: 'off' }[repeatMode] || 'off';
    isRepeat = repeatMode !== 'off';
    localStorage.setItem('repeatMode', repeatMode);
    applyRepeatUI();
}

function applyRepeatUI() {
    const b = document.getElementById('repeat-btn');
    if (!b) return;
    b.classList.toggle('active', repeatMode !== 'off');
    b.dataset.mode = repeatMode;
    b.title = { off: 'Повтор выключен', all: 'Повтор списка', one: 'Повтор трека' }[repeatMode];
}

// Сохранение позиции воспроизведения и обработка ошибок аудио
(function () {
    let lastSave = 0;
    audio.addEventListener('timeupdate', () => {
        const now = Date.now();
        if (now - lastSave > 3000 && getCurrentTrack()) { lastSave = now; localStorage.setItem('lastTime', audio.currentTime.toFixed(1)); }
    });

    let errorStreak = 0;
    audio.addEventListener('playing', () => { errorStreak = 0; });
    audio.addEventListener('error', () => {
        if (!getCurrentTrack()) return;
        showNotification('Не удалось воспроизвести трек');
        if (++errorStreak < queue.ids.length) setTimeout(() => nextTrack(true), 800);
    });
})();
