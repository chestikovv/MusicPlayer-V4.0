// scripts/player/media-session.js
// Управление с экрана блокировки и из шторки уведомлений (Media Session API).

function updateMediaSession() {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    const track = getCurrentTrack();
    if (!track) return;

    const artwork = track.cover
        ? [{ src: track.cover, sizes: '512x512', type: ((track.coverThumb || track.coverBlob) && (track.coverThumb || track.coverBlob).type) || 'image/jpeg' }]
        : [{ src: new URL('assets/icons/meicon.png', location.href).href, sizes: '512x512', type: 'image/png' }];

    try {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: track.name || '',
            artist: (track.artists && track.artists.length) ? track.artists.join(', ') : (track.artist || ''),
            album: track.album || '',
            artwork
        });
    } catch (e) { /* не критично */ }
}

let lastMediaPositionUpdate = 0;

function updateMediaPosition() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!isFinite(audio.duration) || audio.duration <= 0) return;
    try {
        navigator.mediaSession.setPositionState({
            duration: audio.duration,
            playbackRate: audio.playbackRate || 1,
            position: Math.min(audio.currentTime, audio.duration)
        });
    } catch (e) { /* не критично */ }
}

(function setupMediaSessionHandlers() {
    if (!('mediaSession' in navigator)) return;
    const handlers = {
        play: () => audio.play(),
        pause: () => audio.pause(),
        previoustrack: () => prevTrack(),
        nexttrack: () => nextTrack(),
        seekbackward: (d) => { audio.currentTime = Math.max(0, audio.currentTime - ((d && d.seekOffset) || 10)); },
        seekforward: (d) => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + ((d && d.seekOffset) || 10)); },
        seekto: (d) => { if (d && typeof d.seekTime === 'number') audio.currentTime = d.seekTime; }
    };
    Object.entries(handlers).forEach(([action, handler]) => {
        try { navigator.mediaSession.setActionHandler(action, handler); } catch (e) { /* действие не поддерживается */ }
    });
})();
