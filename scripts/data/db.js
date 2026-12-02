// scripts/data/db.js
// IndexedDB: открытие базы, миграция схемы, сохранение структуры плейлистов.

// Старая схема хранила копию трека на каждый плейлист. Копии склеиваются с оригиналом по имени и размеру файла.
async function migrateToV2(songs) {
    const base = new Map();
    songs.filter(s => !s.playlist || s.playlist === DEFAULT_PLAYLIST).forEach(s => base.set(fileKey(s.file), s.id));
    const ids = {};
    const tx = db.transaction(['songs', 'settings'], 'readwrite');
    const store = tx.objectStore('songs');
    songs.forEach(s => {
        if (!s.playlist || s.playlist === DEFAULT_PLAYLIST) return;
        let id = base.get(fileKey(s.file));
        if (id === undefined) { // оригинал удалён: копия становится обычным треком
            const rec = { ...s }; delete rec.playlist; store.put(rec);
            base.set(fileKey(s.file), s.id); id = s.id;
        } else store.delete(s.id);
        (ids[s.playlist] = ids[s.playlist] || []).push(id);
    });
    Object.keys(ids).forEach(k => { ids[k] = [...new Set(ids[k])]; });
    tx.objectStore('settings').put(ids, 'playlist_ids');
    tx.objectStore('settings').put(2, 'schema');
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
    return idbReq(db.transaction(['songs'], 'readonly').objectStore('songs').getAll());
}

function savePlaylistStructure() {
    const data = {}, ids = {};
    Object.keys(playlists).forEach(k => {
        data[k] = { name: playlists[k].name || k, cover: null, hasCoverBlob: !!playlists[k].coverBlob };
        ids[k] = playlists[k].trackIds;
    });
    localStorage.setItem('playlist_structure', JSON.stringify(data));
    if (db) db.transaction(['settings'], 'readwrite').objectStore('settings').put(ids, 'playlist_ids');
}

// Открывает IndexedDB. Вызывается из app/bootstrap.js, когда все модули уже загружены,
// иначе обработчики базы могли бы сработать раньше, чем определены функции, которые они вызывают.
function openDatabase() {
    const request = indexedDB.open(dbName, 5);

    request.onupgradeneeded = (e) => {
        db = e.target.result;
        if (!db.objectStoreNames.contains('songs')) {
            db.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings');
        }
        if (!db.objectStoreNames.contains('playlist_covers')) {
            db.createObjectStore('playlist_covers');
        }
    };

    request.onsuccess = (e) => {
        db = e.target.result;
        loadData().catch(err => console.error('Ошибка загрузки данных', err));
        applyPanelStates();
    };

    request.onerror = (e) => {
        console.error("Ошибка открытия IndexedDB:", e.target.error);
        alert("Ошибка загрузки данных плеера.");
        renderPlaylistsAndAlbums();
        renderTracksForActiveView();
    };
}
