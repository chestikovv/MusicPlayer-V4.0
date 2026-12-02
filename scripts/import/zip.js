// scripts/import/zip.js
// Чтение ZIP-архивов с треками.

// Архив раскрывается при добавлении музыки: из него достаются обычные аудиофайлы,
// и дальше handleFileUpload работает с ними так же, как с файлами, выбранными по одному.
// Распаковка — встроенным в браузер DecompressionStream, без внешних библиотек.
const ZIP_AUDIO_TYPES = {
    mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
    flac: 'audio/flac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', weba: 'audio/webm'
};

function isZipFile(file) {
    return /\.zip$/i.test(file.name) || /^application\/(x-)?zip(-compressed)?$/i.test(file.type);
}

function zipInflateSupported() {
    try { new DecompressionStream('deflate-raw'); return true; } catch (e) { return false; }
}

function decodeZipName(bytes, utf8Flag) {
    if (utf8Flag) return new TextDecoder('utf-8').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { /* не UTF-8 */ }
    // Windows часто пишет русские имена в DOS-кодировке (cp866) без флага UTF-8
    try { return new TextDecoder('ibm866').decode(bytes); } catch (e) { /* нет такой кодировки */ }
    return Array.from(bytes, b => String.fromCharCode(b)).join('');
}

// Читает список файлов из «центрального каталога» в конце архива (сам архив целиком в память не грузим)
async function readZipEntries(file) {
    const tailSize = Math.min(file.size, 22 + 0xFFFF);
    const tail = new DataView(await file.slice(file.size - tailSize).arrayBuffer());
    let eocd = -1;
    for (let i = tailSize - 22; i >= 0; i--) {
        if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('это не ZIP-архив');

    const total = tail.getUint16(eocd + 10, true);
    const cdSize = tail.getUint32(eocd + 12, true);
    const cdOffset = tail.getUint32(eocd + 16, true);
    if (total === 0xFFFF || cdSize === 0xFFFFFFFF || cdOffset === 0xFFFFFFFF) {
        throw new Error('архивы больше 4 ГБ не поддерживаются');
    }

    const cd = new DataView(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
    const entries = [];
    let pos = 0;
    for (let n = 0; n < total && pos + 46 <= cd.byteLength; n++) {
        if (cd.getUint32(pos, true) !== 0x02014b50) break;
        const flags = cd.getUint16(pos + 8, true);
        const method = cd.getUint16(pos + 10, true);
        const compSize = cd.getUint32(pos + 20, true);
        const nameLen = cd.getUint16(pos + 28, true);
        const extraLen = cd.getUint16(pos + 30, true);
        const commentLen = cd.getUint16(pos + 32, true);
        const localOffset = cd.getUint32(pos + 42, true);
        const name = decodeZipName(new Uint8Array(cd.buffer, pos + 46, nameLen), flags & 0x800);
        entries.push({ name, flags, method, compSize, localOffset });
        pos += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
}

// Достаёт содержимое одного файла из архива (Blob)
async function readZipEntryData(file, entry) {
    if (entry.compSize === 0xFFFFFFFF || entry.localOffset === 0xFFFFFFFF) {
        throw new Error('ZIP64 не поддерживается');
    }
    const header = new DataView(await file.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer());
    if (header.getUint32(0, true) !== 0x04034b50) throw new Error('повреждённый архив');
    const start = entry.localOffset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    const packed = file.slice(start, start + entry.compSize);

    if (entry.method === 0) return packed; // без сжатия
    if (entry.method === 8) {
        return new Response(packed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    }
    throw new Error('неподдерживаемый способ сжатия');
}

// Возвращает { files: [File], failed: число треков, которые не удалось распаковать }
async function extractAudioFromZip(file) {
    if (!zipInflateSupported()) throw new Error('браузер не умеет распаковывать архивы, обновите его');

    const entries = await readZipEntries(file);
    const files = [];
    let failed = 0;

    for (const entry of entries) {
        if (entry.name.endsWith('/')) continue; // папка
        const parts = entry.name.split(/[\\/]/);
        const baseName = parts[parts.length - 1];
        if (!baseName || baseName.startsWith('._') || parts[0] === '__MACOSX') continue; // служебные файлы macOS

        const type = ZIP_AUDIO_TYPES[baseName.split('.').pop().toLowerCase()];
        if (!type) continue; // не аудио (обложка, .txt, .cue…)

        try {
            if (entry.flags & 1) throw new Error('файл защищён паролем');
            const blob = await readZipEntryData(file, entry);
            files.push(new File([blob], baseName, { type }));
        } catch (err) {
            console.warn('Не удалось распаковать из архива:', entry.name, err);
            failed++;
        }
    }
    return { files, failed };
}
