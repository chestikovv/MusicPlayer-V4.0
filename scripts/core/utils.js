// scripts/core/utils.js
// Небольшие вспомогательные функции без привязки к состоянию плеера.

// Плейлист хранит только id треков; tracks — готовое представление для остального кода
function makePlaylist(name, ids = [], cover = null, coverBlob = null) {
    return { name, trackIds: ids, cover, coverBlob, get tracks() { return this.trackIds.map(id => library.get(id)).filter(Boolean); } };
}

const fileKey = (f) => `${f.name}|${f.size}`;

const idbReq = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });

const normalizeText = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

function formatTime(s) {
    if (isNaN(s) || !isFinite(s)) return "0:00";
    const m = Math.floor(s / 60), sc = Math.floor(s % 60);
    return `${m}:${sc < 10 ? '0' : ''}${sc}`;
}

function rgbToHex(rgb) {
    if (rgb.startsWith('#')) return rgb;
    const match = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!match) return '#121212';
    return '#' + ((1 << 24) + (parseInt(match[1]) << 16) + (parseInt(match[2]) << 8) + parseInt(match[3])).toString(16).slice(1);
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

// Выполняет fn для всех элементов, но не больше `limit` одновременно; порядок результатов сохраняется
async function mapWithLimit(items, limit, fn) {
    const results = new Array(items.length);
    let next = 0;
    const worker = async () => {
        while (next < items.length) {
            const i = next++;
            results[i] = await fn(items[i], i);
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return results;
}
