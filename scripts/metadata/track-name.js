// scripts/metadata/track-name.js
// Разбор названия файла на исполнителя и название; объединение с тегами.

// 1. Читаем теги из файла: MP3 (ID3v2/ID3v1), FLAC, OGG/Opus, M4A/MP4.
// 2. Если в тегах чего-то нет, берём это из имени файла вида "Исполнитель - Название".
// 3. Убираем лишние знаки по краям (тире, запятые, подчёркивания) и делим строку
//    с несколькими исполнителями на отдельные имена.
// 4. Достаём встроенную обложку (APIC в MP3, PICTURE во FLAC/OGG/Opus, covr в M4A).

// По каким разделителям строка с исполнителями делится на отдельные имена:
// запятая, точка с запятой, feat. / ft. / featuring.
// Чтобы делить ещё и по "&", добавьте в конец выражения |\s+&\s+
const ARTIST_SEPARATORS = /\s*[,;]\s*|[\s(\[]+(?:feat\.?|ft\.?|featuring)\s+/i;

// Разделитель "Исполнитель - Название": тире (обычное, среднее, длинное) с пробелом хотя бы
// с одной стороны. Дефис внутри слова ("Jay-Z", "Wu-Tang") разделителем не считается.
const ARTIST_TITLE_SEPARATOR = /\s+[-–—―]\s*|\s*[-–—―]\s+|\s*[–—―]\s*/;

// Знаки, которые не должны торчать в начале и в конце названия или имени.
const EDGE_JUNK = /^[\s\-–—―_,;:|\/\\]+|[\s\-–—―_,;:|\/\\]+$/g;

function cleanTrackText(value) {
    return String(value ?? '')
        .replace(/[\u0000\u200B-\u200D\uFEFF]/g, '')
        .replace(/\s+/g, ' ')
        .replace(EDGE_JUNK, '')
        .trim();
}

function sameTrackText(a, b) {
    return cleanTrackText(a).toLowerCase() === cleanTrackText(b).toLowerCase();
}

// "Artist)" -> "Artist", но "(G)I-DLE" остаётся как есть
function stripUnbalancedBrackets(text) {
    let s = text;
    const count = (re) => (s.match(re) || []).length;
    while (/^[(\[]/.test(s) && count(/[(\[]/g) > count(/[)\]]/g)) s = s.slice(1);
    while (/[)\]]$/.test(s) && count(/[)\]]/g) > count(/[(\[]/g)) s = s.slice(0, -1);
    return s.trim();
}

// Строка (или массив строк) -> массив чистых уникальных имён исполнителей
function splitArtistNames(value) {
    const items = Array.isArray(value) ? value : [value];
    const result = [];
    items.forEach(item => {
        String(item ?? '').split(ARTIST_SEPARATORS).forEach(part => {
            const name = stripUnbalancedBrackets(cleanTrackText(part));
            if (name && !result.some(existing => sameTrackText(existing, name))) result.push(name);
        });
    });
    return result;
}

// "Chestikov - home" -> { artist: "Chestikov", title: "home" } (или null, если разделителя нет)
function splitArtistAndTitle(text) {
    const str = String(text ?? '');
    const match = ARTIST_TITLE_SEPARATOR.exec(str);
    if (!match) return null;
    const artist = str.slice(0, match.index);
    const title = str.slice(match.index + match[0].length);
    if (!cleanTrackText(artist) || !cleanTrackText(title)) return null;
    return { artist, title };
}

// Имя файла -> { artist, title }
function parseTrackFileName(fileName) {
    let base = String(fileName ?? '').replace(/\.[^/.]+$/, '');
    base = base.replace(/^\d{1,3}\s*(?:[.)]\s*|[-–—]\s+|_+)(?=\D)/, ''); // номер в начале: "01. ", "01 - ", "01_"
    const underscores = (base.match(/_/g) || []).length;
    const spaces = (base.match(/ /g) || []).length;
    if (underscores > spaces) base = base.replace(/_/g, ' ');               // Chestikov_-_home -> Chestikov - home
    const parts = splitArtistAndTitle(base);
    if (parts) return { artist: cleanTrackText(parts.artist), title: cleanTrackText(parts.title) };
    return { artist: '', title: cleanTrackText(base) };
}

// Итог: объединяет теги и имя файла в { title, artists[], album }
function resolveTrackInfo(fileName, tags) {
    tags = tags || {};
    const fromName = parseTrackFileName(fileName);
    let title = cleanTrackText(Array.isArray(tags.title) ? tags.title[0] : tags.title);
    let artists = splitArtistNames(tags.artist);
    const album = cleanTrackText(Array.isArray(tags.album) ? tags.album[0] : tags.album);

    if (!title) {
        title = fromName.title;
        if (!artists.length) artists = splitArtistNames(fromName.artist);
    } else {
        const parts = splitArtistAndTitle(title);
        if (parts) {
            const prefix = splitArtistNames(parts.artist);
            if (!artists.length) {
                // в теге названия записано "Исполнитель - Название"
                artists = prefix;
                title = cleanTrackText(parts.title);
            } else if (prefix.every(p => artists.some(a => sameTrackText(a, p)))) {
                // исполнитель уже указан отдельно, поэтому в названии он лишний
                title = cleanTrackText(parts.title);
            }
        } else if (!artists.length && fromName.artist && sameTrackText(fromName.title, title)) {
            artists = splitArtistNames(fromName.artist);
        }
    }

    return {
        title: title || cleanTrackText(fileName) || 'Без названия',
        artists,
        album
    };
}
