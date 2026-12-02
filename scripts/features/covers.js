// scripts/features/covers.js
// Обложки треков: выбор файла, подготовка, смена.

const COVER_MAX_SIZE = 1000;

// Фото с телефона весят 3–10 МБ — уменьшаем до 1000px и сохраняем как JPEG,
// чтобы не раздувать IndexedDB и не тормозить списки с миниатюрами
async function prepareCover(file) {
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, COVER_MAX_SIZE / Math.max(bitmap.width, bitmap.height));
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#222';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(bitmap, 0, 0, w, h);
        if (bitmap.close) bitmap.close();

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
        if (!blob) return file;
        return (scale < 1 || blob.size < file.size) ? blob : file;
    } catch (e) {
        console.warn('Не удалось обработать изображение, сохраняем как есть', e);
        return file;
    }
}

// Кнопка смены обложки у плеера: работает с текущим треком
function openCoverPicker() {
    if (!getCurrentTrack()) {
        showNotification('Сначала выберите трек');
        return;
    }
    document.getElementById('cover-input').click();
}

async function changeTrackCover(file) {
    const input = document.getElementById('cover-input');
    if (!file) return;

    const track = getCurrentTrack();
    if (!track) {
        input.value = '';
        showNotification('Сначала выберите трек');
        return;
    }
    if (!file.type.startsWith('image/')) {
        input.value = '';
        showNotification('Выберите файл изображения');
        return;
    }

    if (file.type === 'image/gif') {
        input.value = '';
        await changeTrackGif(track, file);
        return;
    }

    const blob = await prepareCover(file);
    applyTrackCover(track, blob);

    try {
        await persistTrack(track);
        refreshCurrentTrackView(track);
        updateAlbumsFromTracks();
        renderPlaylistsAndAlbums();
        renderTracksForActiveView();
        showNotification('Обложка сохранена');
    } catch (err) {
        console.error('Не удалось сохранить обложку', err);
        showNotification('Не удалось сохранить обложку');
    }
    input.value = '';
}
