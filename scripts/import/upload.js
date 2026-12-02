// scripts/import/upload.js
// Добавление треков: выбор файлов и архивов, перетаскивание в правую панель.

async function handleFileUpload(files) {
    if (!db) { console.error("База данных не инициализирована!"); return; }

    const picked = Array.from(files);
    document.getElementById('audio-input').value = "";
    document.getElementById('archive-input').value = "";

    // ZIP-архивы раскрываются в обычные аудиофайлы, дальше всё идёт тем же путём
    const audioFiles = [];
    const archiveProblems = [];
    let archiveCount = 0, skippedInArchives = 0;
    for (const file of picked) {
        if (isZipFile(file)) {
            archiveCount++;
            showNotification(`Распаковка: ${file.name}`);
            try {
                const { files: unpacked, failed } = await extractAudioFromZip(file);
                audioFiles.push(...unpacked);
                skippedInArchives += failed;
                if (!unpacked.length && !failed) archiveProblems.push(`В архиве «${file.name}» нет аудиофайлов`);
            } catch (err) {
                console.error('Ошибка распаковки архива', file.name, err);
                archiveProblems.push(`Не удалось открыть «${file.name}»: ${err.message}`);
            }
        } else if (file.type.startsWith('audio/')) {
            audioFiles.push(file);
        }
    }
    if (!audioFiles.length) {
        if (archiveProblems.length) showNotification(archiveProblems[0]);
        return;
    }

    // Дубликаты (то же имя и размер файла) пропускаем
    const known = new Set([...library.values()].map(t => fileKey(t.file)));
    const fresh = audioFiles.filter(f => { const k = fileKey(f); if (known.has(k)) return false; known.add(k); return true; });
    const dupes = audioFiles.length - fresh.length;
    if (!fresh.length) { showNotification('Эти треки уже есть в библиотеке'); return; }

    // Сохраняем пачками: при закрытии вкладки или нехватке места пропадает только последняя пачка
    let added = 0, errorText = '';
    for (let i = 0; i < fresh.length && !errorText; i += 25) {
        const prepared = await mapWithLimit(fresh.slice(i, i + 25), 6, async (file) => {
            const tags = await readAudioTags(file);
            const coverBlob = tags.cover ? new Blob([tags.cover.data], { type: tags.cover.mime }) : null;
            return { file, info: resolveTrackInfo(file.name, tags), coverBlob };
        });
        try {
            const saved = await new Promise((resolve, reject) => {
                const tx = db.transaction(['songs'], 'readwrite');
                const store = tx.objectStore('songs');
                const out = [];
                prepared.forEach(({ file, info, coverBlob }) => {
                    const rec = { name: info.title, artists: info.artists, album: info.album, file };
                    if (coverBlob) rec.coverBlob = coverBlob;
                    store.add(rec).onsuccess = (ev) => { rec.id = ev.target.result; out.push(rec); };
                });
                tx.oncomplete = () => resolve(out);
                tx.onerror = tx.onabort = () => reject(tx.error);
            });
            saved.forEach(t => {
                t.url = URL.createObjectURL(t.file);
                attachCover(t);
                t.artist = t.artists.join(' feat. ');
                library.set(t.id, t);
                playlists[DEFAULT_PLAYLIST].trackIds.push(t.id);
            });
            added += saved.length;
            if (fresh.length > 25) showNotification(`Добавлено ${added} из ${fresh.length}`);
        } catch (err) {
            console.error('Не удалось сохранить треки', err);
            errorText = err && err.name === 'QuotaExceededError' ? 'Не хватило места в хранилище браузера' : 'Не удалось сохранить треки';
        }
    }
    savePlaylistStructure();
    updateAlbumsFromTracks();
    renderPlaylistsAndAlbums();
    renderTracksForActiveView();
    const notes = [];
    if (dupes) notes.push(`дублей пропущено: ${dupes}`);
    if (skippedInArchives) notes.push(`не распаковано: ${skippedInArchives}`);
    showNotification(errorText ? `${errorText}. Добавлено: ${added}` : `Добавлено треков: ${added}${notes.length ? ', ' + notes.join(', ') : ''}`);
}

document.getElementById('audio-input').onchange = (e) => handleFileUpload(e.target.files);

document.getElementById('archive-input').onchange = (e) => handleFileUpload(e.target.files);

if (dz) {
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('drag-over'); };
    dz.ondragleave = () => dz.classList.remove('drag-over');
    dz.ondrop = (e) => {
        e.preventDefault();
        dz.classList.remove('drag-over');
        handleFileUpload(e.dataTransfer.files);
    };
}
