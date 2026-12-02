// scripts/metadata/tag-reader.js
// Чтение тегов и обложек из аудиофайлов: ID3v1/v2, FLAC, Ogg, MP4.

const TAG_UTF8 = new TextDecoder('utf-8');

const TAG_UTF8_STRICT = new TextDecoder('utf-8', { fatal: true });

let TAG_CP1251 = null;

try { TAG_CP1251 = new TextDecoder('windows-1251'); } catch (e) { /* нет поддержки */ }

async function tagSlice(file, start, length) {
    const end = Math.min(file.size, start + length);
    if (start >= end) return new Uint8Array(0);
    return new Uint8Array(await file.slice(start, end).arrayBuffer());
}

function tagAscii(bytes, start, length) {
    let s = '';
    for (let i = start; i < start + length && i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
}

function tagU32BE(b, p) {
    return ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
}

function tagSynchsafe(b, p) {
    return ((b[p] & 0x7F) << 21) | ((b[p + 1] & 0x7F) << 14) | ((b[p + 2] & 0x7F) << 7) | (b[p + 3] & 0x7F);
}

function tagConcat(parts) {
    let total = 0;
    parts.forEach(p => { total += p.length; });
    const out = new Uint8Array(total);
    let offset = 0;
    parts.forEach(p => { out.set(p, offset); offset += p.length; });
    return out;
}

function tagRemoveUnsync(bytes) {
    const out = new Uint8Array(bytes.length);
    let j = 0;
    for (let i = 0; i < bytes.length; i++) {
        out[j++] = bytes[i];
        if (bytes[i] === 0xFF && bytes[i + 1] === 0x00) i++;
    }
    return out.subarray(0, j);
}

function tagDecodeUtf16(bytes, littleEndian) {
    let s = '';
    for (let i = 0; i + 1 < bytes.length; i += 2) {
        s += String.fromCharCode(littleEndian ? (bytes[i] | (bytes[i + 1] << 8)) : ((bytes[i] << 8) | bytes[i + 1]));
    }
    return s;
}

// Байты "ISO-8859-1" на деле часто бывают UTF-8 или Windows-1251 (старые русские теги).
function tagDecodeLegacy(bytes) {
    let high = 0, cyrillic = 0, run = 0, maxRun = 0;
    for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if (b >= 0x80) {
            high++;
            if (b >= 0xC0 || b === 0xA8 || b === 0xB8) {
                cyrillic++;
                run++;
                if (run > maxRun) maxRun = run;
            } else run = 0;
        } else run = 0;
    }
    if (high > 0) {
        try { return TAG_UTF8_STRICT.decode(bytes); } catch (e) { /* не UTF-8 */ }
        if (TAG_CP1251 && cyrillic / high >= 0.9 && maxRun >= 2) return TAG_CP1251.decode(bytes);
    }
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
}

// encoding: 0 = ISO-8859-1, 1 = UTF-16 с BOM, 2 = UTF-16BE, 3 = UTF-8
function tagDecodeText(bytes, encoding) {
    if (encoding === 1) {
        if (bytes[0] === 0xFE && bytes[1] === 0xFF) return tagDecodeUtf16(bytes.subarray(2), false);
        if (bytes[0] === 0xFF && bytes[1] === 0xFE) return tagDecodeUtf16(bytes.subarray(2), true);
        return tagDecodeUtf16(bytes, true);
    }
    if (encoding === 2) return tagDecodeUtf16(bytes, false);
    if (encoding === 3) return TAG_UTF8.decode(bytes);
    return tagDecodeLegacy(bytes);
}

// Текстовый кадр ID3: первый байт — кодировка, дальше одно или несколько значений через NUL
function tagDecodeID3Text(body) {
    if (!body.length) return [];
    const encoding = body[0];
    const data = body.subarray(1);
    const wide = encoding === 1 || encoding === 2;
    const step = wide ? 2 : 1;
    const chunks = [];
    let start = 0;
    for (let i = 0; i + step <= data.length; i += step) {
        const isNul = wide ? (data[i] === 0 && data[i + 1] === 0) : data[i] === 0;
        if (isNul) {
            chunks.push(data.subarray(start, i));
            start = i + step;
        }
    }
    if (start < data.length) chunks.push(data.subarray(start));
    return chunks.map(c => tagDecodeText(c, encoding)).filter(s => s.trim());
}

const TAG_ID3_FRAMES = {
    TIT2: 'title', TT2: 'title',
    TPE1: 'artist', TP1: 'artist',
    TALB: 'album', TAL: 'album',
    TPE2: 'albumArtist', TP2: 'albumArtist'
};

// Тип картинки определяем по первым байтам: MIME в тегах бывает неверным или пустым.
function tagSniffImage(bytes) {
    if (bytes.length < 4) return null;
    if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
    if (bytes[0] === 0x89 && tagAscii(bytes, 1, 3) === 'PNG') return 'image/png';
    if (tagAscii(bytes, 0, 3) === 'GIF') return 'image/gif';
    if (tagAscii(bytes, 0, 2) === 'BM') return 'image/bmp';
    if (tagAscii(bytes, 0, 4) === 'RIFF' && tagAscii(bytes, 8, 4) === 'WEBP') return 'image/webp';
    return null;
}

function tagMakeCover(bytes) {
    const mime = bytes.length >= 64 ? tagSniffImage(bytes) : null;
    return mime ? { data: bytes, mime, type: 0 } : null;
}

// Из нескольких картинок предпочитаем "лицевую обложку" (тип 3), иначе берём первую
function tagBetterCover(current, candidate) {
    if (!candidate) return current;
    if (!current) return candidate;
    return (candidate.type === 3 && current.type !== 3) ? candidate : current;
}

function tagBase64ToBytes(b64) {
    try {
        const bin = atob(String(b64).replace(/\s+/g, ''));
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    } catch (e) {
        return null;
    }
}

// Кадр APIC (ID3v2.3/2.4) или PIC (ID3v2.2)
function tagParseID3Picture(body, major) {
    if (body.length < 8) return null;
    const encoding = body[0];
    let pos = 1;
    if (major === 2) {
        pos += 3; // PIC: формат из трёх букв ("JPG", "PNG") вместо MIME
    } else {
        while (pos < body.length && body[pos] !== 0) pos++; // MIME до NUL
        pos++;
    }
    const pictureType = body[pos++];
    if (encoding === 1 || encoding === 2) { // описание в UTF-16 заканчивается двойным NUL
        while (pos + 1 < body.length && !(body[pos] === 0 && body[pos + 1] === 0)) pos += 2;
        pos += 2;
    } else {
        while (pos < body.length && body[pos] !== 0) pos++;
        pos++;
    }
    const cover = tagMakeCover(body.subarray(pos));
    return cover ? { ...cover, type: pictureType } : null;
}

// Блок METADATA_BLOCK_PICTURE (FLAC, а также Vorbis/Opus внутри base64)
function tagParseFlacPicture(data) {
    let pos = 0;
    const type = tagU32BE(data, pos); pos += 4;
    const mimeLen = tagU32BE(data, pos); pos += 4 + mimeLen;
    const descLen = tagU32BE(data, pos); pos += 4 + descLen;
    pos += 16; // ширина, высота, глубина цвета, число цветов
    const len = tagU32BE(data, pos); pos += 4;
    const cover = tagMakeCover(data.subarray(pos, pos + len));
    return cover ? { ...cover, type } : null;
}

// Возвращает { tags, end }: end — смещение, где ID3v2 заканчивается
async function tagReadID3v2(file) {
    const head = await tagSlice(file, 0, 10);
    if (head.length < 10 || tagAscii(head, 0, 3) !== 'ID3') return null;
    const major = head[3];
    const flags = head[5];
    if (major < 2 || major > 4) return null;
    const size = tagSynchsafe(head, 6);
    const end = 10 + size + ((major === 4 && (flags & 0x10)) ? 10 : 0);

    let tag = await tagSlice(file, 10, Math.min(size, 32 * 1024 * 1024));
    if ((flags & 0x80) && major < 4) tag = tagRemoveUnsync(tag);

    let pos = 0;
    if ((flags & 0x40) && major >= 3 && tag.length >= 4) {
        pos = major === 3 ? 4 + tagU32BE(tag, 0) : tagSynchsafe(tag, 0);
    }

    const idLen = major === 2 ? 3 : 4;
    const headerLen = major === 2 ? 6 : 10;
    const found = {};
    let cover = null;

    while (pos + headerLen <= tag.length) {
        if (tag[pos] === 0) break; // дальше только заполнение
        const id = tagAscii(tag, pos, idLen);
        let frameSize;
        if (major === 2) frameSize = (tag[pos + 3] << 16) | (tag[pos + 4] << 8) | tag[pos + 5];
        else if (major === 3) frameSize = tagU32BE(tag, pos + 4);
        else frameSize = tagSynchsafe(tag, pos + 4);
        const fmt = major >= 3 ? tag[pos + 9] : 0;
        pos += headerLen;
        if (frameSize <= 0 || pos + frameSize > tag.length) break;

        let body = tag.subarray(pos, pos + frameSize);
        pos += frameSize;

        const isPicture = id === 'APIC' || id === 'PIC';
        const key = TAG_ID3_FRAMES[id];
        if (isPicture ? (cover && cover.type === 3) : (!key || found[key])) continue;

        if (major === 3) {
            if (fmt & 0xC0) continue;               // сжатие или шифрование
            if (fmt & 0x20) body = body.subarray(1); // идентификатор группы
        } else if (major === 4) {
            if (fmt & 0x0C) continue;               // сжатие или шифрование
            if (fmt & 0x40) body = body.subarray(1);
            if (fmt & 0x01) body = body.subarray(4); // индикатор длины данных
            if (fmt & 0x02) body = tagRemoveUnsync(body);
        }

        if (isPicture) {
            cover = tagBetterCover(cover, tagParseID3Picture(body, major));
            continue;
        }

        const values = tagDecodeID3Text(body);
        if (values.length) found[key] = values;
    }

    return {
        end,
        tags: {
            title: found.title,
            artist: found.artist || found.albumArtist,
            album: found.album,
            cover
        }
    };
}

async function tagReadID3v1(file) {
    if (file.size < 128) return null;
    const b = await tagSlice(file, file.size - 128, 128);
    if (tagAscii(b, 0, 3) !== 'TAG') return null;
    const field = (from, to) => {
        let end = from;
        while (end < to && b[end] !== 0) end++;
        while (end > from && b[end - 1] === 0x20) end--;
        return tagDecodeLegacy(b.subarray(from, end));
    };
    return { title: field(3, 33), artist: field(33, 63), album: field(63, 93) };
}

// Комментарии Vorbis (FLAC, OGG, Opus). Если данные обрезаны — вернёт то, что успело прочитаться.
function tagParseVorbisComments(data, pos) {
    const fields = { TITLE: [], ARTIST: [], ALBUM: [], ALBUMARTIST: [], METADATA_BLOCK_PICTURE: [] };
    const u32 = (p) => (data[p] | (data[p + 1] << 8) | (data[p + 2] << 16) | (data[p + 3] << 24)) >>> 0;

    if (pos + 4 <= data.length) {
        pos += 4 + u32(pos);              // строка-производитель
        if (pos + 4 <= data.length) {
            const count = u32(pos);
            pos += 4;
            for (let i = 0; i < count && pos + 4 <= data.length; i++) {
                const len = u32(pos);
                pos += 4;
                if (pos + len > data.length) break;
                const text = TAG_UTF8.decode(data.subarray(pos, pos + len));
                pos += len;
                const eq = text.indexOf('=');
                if (eq < 1) continue;
                const key = text.slice(0, eq).toUpperCase();
                if (fields[key]) fields[key].push(text.slice(eq + 1));
            }
        }
    }

    let cover = null;
    fields.METADATA_BLOCK_PICTURE.forEach(b64 => {
        if (cover && cover.type === 3) return;
        const bytes = tagBase64ToBytes(b64);
        if (bytes) cover = tagBetterCover(cover, tagParseFlacPicture(bytes));
    });

    return {
        title: fields.TITLE[0],
        artist: fields.ARTIST.length ? fields.ARTIST : fields.ALBUMARTIST,
        album: fields.ALBUM[0],
        cover
    };
}

async function tagReadFlac(file, offset) {
    let pos = offset + 4;
    let tags = null;
    let cover = null;
    while (pos + 4 <= file.size) {
        const h = await tagSlice(file, pos, 4);
        const isLast = (h[0] & 0x80) !== 0;
        const type = h[0] & 0x7F;
        const len = (h[1] << 16) | (h[2] << 8) | h[3];
        pos += 4;
        if (type === 4 && !tags) { // VORBIS_COMMENT
            tags = tagParseVorbisComments(await tagSlice(file, pos, Math.min(len, 8 * 1024 * 1024)), 0);
        } else if (type === 6 && !(cover && cover.type === 3)) { // PICTURE
            cover = tagBetterCover(cover, tagParseFlacPicture(await tagSlice(file, pos, len)));
        }
        pos += len;
        if (isLast) break;
    }
    if (!tags && !cover) return null;
    return { ...(tags || {}), cover: cover || (tags && tags.cover) || null };
}

// Собирает из страниц OGG первые два пакета; второй — заголовок с комментариями.
// complete = false, если буфер оборвался раньше конца пакета.
function tagOggCommentPacket(buf) {
    const packets = [];
    let current = [];
    let pos = 0;

    while (packets.length < 2 && pos + 27 <= buf.length && tagAscii(buf, pos, 4) === 'OggS') {
        const segments = buf[pos + 26];
        let dataPos = pos + 27 + segments;
        for (let i = 0; i < segments && packets.length < 2; i++) {
            const segLen = buf[pos + 27 + i];
            current.push(buf.subarray(dataPos, Math.min(dataPos + segLen, buf.length)));
            dataPos += segLen;
            if (segLen < 255) { // пакет закончился
                packets.push(tagConcat(current));
                current = [];
            }
        }
        pos = dataPos;
    }
    if (packets.length >= 2) return { packet: packets[1], complete: true };
    if (current.length) packets.push(tagConcat(current));
    return { packet: packets[1] || null, complete: false };
}

async function tagReadOgg(file) {
    // Обложка внутри комментариев может весить мегабайты, поэтому буфер растёт, пока пакет не поместится
    const limit = 16 * 1024 * 1024;
    let size = 256 * 1024;
    for (;;) {
        const buf = await tagSlice(file, 0, size);
        if (tagAscii(buf, 0, 4) !== 'OggS') return null;
        const { packet, complete } = tagOggCommentPacket(buf);
        if (complete || buf.length >= file.size || size >= limit) {
            if (!packet) return null;
            if (packet[0] === 3 && tagAscii(packet, 1, 6) === 'vorbis') return tagParseVorbisComments(packet, 7);
            if (tagAscii(packet, 0, 8) === 'OpusTags') return tagParseVorbisComments(packet, 8);
            return null;
        }
        size *= 4;
    }
}

function tagMp4Children(buf, start, end) {
    const list = [];
    let pos = start;
    while (pos + 8 <= end) {
        let size = tagU32BE(buf, pos);
        const type = tagAscii(buf, pos + 4, 4);
        let headerLen = 8;
        if (size === 1) { size = tagU32BE(buf, pos + 12); headerLen = 16; }
        else if (size === 0) size = end - pos;
        if (size < headerLen || pos + size > end) break;
        list.push({ type, start: pos + headerLen, end: pos + size });
        pos += size;
    }
    return list;
}

function tagParseMoov(moov) {
    const find = (start, end, type) => tagMp4Children(moov, start, end).find(a => a.type === type);
    const udta = find(0, moov.length, 'udta');
    if (!udta) return null;
    const meta = find(udta.start, udta.end, 'meta');
    if (!meta) return null;
    const metaBody = tagAscii(moov, meta.start + 4, 4) === 'hdlr' ? meta.start : meta.start + 4;
    const ilst = find(metaBody, meta.end, 'ilst');
    if (!ilst) return null;

    const names = { '\u00A9nam': 'title', '\u00A9ART': 'artist', 'aART': 'albumArtist', '\u00A9alb': 'album' };
    const found = {};
    let cover = null;
    tagMp4Children(moov, ilst.start, ilst.end).forEach(item => {
        if (item.type === 'covr') {
            tagMp4Children(moov, item.start, item.end).filter(a => a.type === 'data').forEach(d => {
                const c = tagMakeCover(moov.subarray(d.start + 8, d.end));
                if (c && !cover) cover = c;
            });
            return;
        }
        const key = names[item.type];
        if (!key || found[key]) return;
        const data = find(item.start, item.end, 'data');
        if (data) found[key] = TAG_UTF8.decode(moov.subarray(data.start + 8, data.end));
    });
    return { title: found.title, artist: found.artist || found.albumArtist, album: found.album, cover };
}

async function tagReadMp4(file) {
    let pos = 0;
    while (pos + 8 <= file.size) {
        const h = await tagSlice(file, pos, 16);
        let size = tagU32BE(h, 0);
        const type = tagAscii(h, 4, 4);
        let headerLen = 8;
        if (size === 1) { size = tagU32BE(h, 8) * 4294967296 + tagU32BE(h, 12); headerLen = 16; }
        else if (size === 0) size = file.size - pos;
        if (size < headerLen) return null;
        if (type === 'moov') {
            if (size > 64 * 1024 * 1024) return null;
            return tagParseMoov(await tagSlice(file, pos + headerLen, size - headerLen));
        }
        pos += size;
    }
    return null;
}

function tagHasValue(v) {
    return Array.isArray(v) ? v.some(x => String(x ?? '').trim()) : !!String(v ?? '').trim();
}

// Первое непустое значение для каждого поля
// Первое непустое значение для каждого поля
function tagMerge(...sources) {
    const out = {};
    ['title', 'artist', 'album'].forEach(key => {
        for (const src of sources) {
            if (src && tagHasValue(src[key])) { out[key] = src[key]; break; }
        }
    });
    for (const src of sources) {
        if (src && src.cover) { out.cover = src.cover; break; }
    }
    return out;
}

// Определяет формат по сигнатуре файла и возвращает { title, artist, album } (что удалось прочитать)
async function readAudioTags(file) {
    try {
        const head = await tagSlice(file, 0, 12);
        if (tagAscii(head, 0, 4) === 'OggS') return tagMerge(await tagReadOgg(file));
        if (tagAscii(head, 4, 4) === 'ftyp') return tagMerge(await tagReadMp4(file));
        if (tagAscii(head, 0, 4) === 'fLaC') return tagMerge(await tagReadFlac(file, 0));

        const id3 = await tagReadID3v2(file);
        if (id3) {
            // FLAC с ID3-тегом в начале файла
            const after = await tagSlice(file, id3.end, 4);
            if (tagAscii(after, 0, 4) === 'fLaC') return tagMerge(await tagReadFlac(file, id3.end), id3.tags);
        }
        return tagMerge(id3 && id3.tags, await tagReadID3v1(file));
    } catch (err) {
        console.warn('Не удалось прочитать теги файла:', file.name, err);
        return {};
    }
}
