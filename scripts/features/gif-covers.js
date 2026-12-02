// scripts/features/gif-covers.js
// GIF-обложки: оригинал хранится как есть, масштаб и положение — отдельно (анимация сохраняется).
// coverBlob — исходный GIF, coverThumb — статичный квадратный кадр, coverCrop — {x, y, s, r} в долях
// ширины.

// coverBlob — исходный GIF, coverThumb — статичный квадратный кадр (списки, альбомы, шторка), coverCrop — {x, y, s, r} в долях ширины
const MAX_GIF_BYTES = 100 * 1024 * 1024;

const BLANK_PX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function attachCover(t) {
    const shown = t.coverThumb || t.coverBlob;
    t.cover = shown ? URL.createObjectURL(shown) : null;
    t.coverAnim = (t.coverThumb && t.coverBlob) ? URL.createObjectURL(t.coverBlob) : null;
}

function applyTrackCover(track, blob, thumb = null, crop = null) {
    if (track.cover) URL.revokeObjectURL(track.cover);
    if (track.coverAnim) URL.revokeObjectURL(track.coverAnim);
    track.coverBlob = blob || null;
    track.coverThumb = thumb || null;
    track.coverCrop = thumb ? crop : null;
    attachCover(track);
}

// Показывает кадрированную область GIF через background: размер и позиция считаются в процентах, поэтому не зависят от размера блока
function applyGifCrop(el, url, c) {
    el.style.backgroundImage = `url("${url}")`;
    el.style.backgroundRepeat = 'no-repeat';
    el.style.backgroundSize = `${100 / c.s}% auto`;
    el.style.backgroundPosition = `${c.s < 1 ? c.x / (1 - c.s) * 100 : 0}% ${c.r > c.s ? c.y / (c.r - c.s) * 100 : 0}%`;
}

function setMainCover(track) {
    const img = document.getElementById('main-cover');
    if (track && track.coverAnim && track.coverCrop) {
        img.src = BLANK_PX;
        img.style.aspectRatio = '1 / 1';
        img.style.backgroundColor = '#222';
        applyGifCrop(img, track.coverAnim, track.coverCrop);
    } else {
        ['backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'backgroundColor', 'aspectRatio'].forEach(k => { img.style[k] = ''; });
        img.src = (track && track.cover) || 'assets/icons/me-question.png';
    }
}

// Редактор: тянуть GIF мышью/пальцем, колесо или ползунок — масштаб. Результат: {thumb, crop} или null при отмене
function openGifEditor(blob, startCrop) {
    return new Promise(async (resolve) => {
        if (blob.size > MAX_GIF_BYTES) { showNotification('GIF слишком большой (максимум 25 МБ)'); return resolve(null); }
        let bitmap;
        try { bitmap = await createImageBitmap(blob); }
        catch (e) { showNotification('Не удалось прочитать GIF'); return resolve(null); }

        const W = bitmap.width, r = bitmap.height / bitmap.width, sMax = Math.min(1, r);
        const fresh = () => ({ s: sMax, x: (1 - sMax) / 2, y: (r - sMax) / 2, r });
        let c = startCrop && startCrop.s ? { ...startCrop, s: Math.min(startCrop.s, sMax), r } : fresh();
        const url = URL.createObjectURL(blob);

        const ov = document.createElement('div');
        ov.className = 'modal-overlay';
        ov.style.display = 'flex';
        ov.tabIndex = -1;
        ov.innerHTML = `<div class="modal-content gif-editor">
            <h3>Обложка из GIF</h3>
            <div class="gif-stage" aria-label="Область обложки"></div>
            <label class="gif-zoom">Масштаб <input type="range" class="gif-zoom-input" min="1" max="5" step="0.01" value="1"></label>
            <p class="gif-hint">Перетаскивайте GIF, чтобы сдвинуть. Колесо мыши или ползунок меняют масштаб</p>
            <div class="gif-actions">
                <button type="button" class="btn-secondary gif-reset">Сбросить</button>
                <button type="button" class="btn-secondary gif-cancel">Отмена</button>
                <button type="button" class="btn-main gif-save">Готово</button>
            </div></div>`;
        document.body.appendChild(ov);

        const stage = ov.querySelector('.gif-stage');
        const zoom = ov.querySelector('.gif-zoom-input');
        const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
        const render = () => {
            c.x = clamp(c.x, 0, 1 - c.s);
            c.y = clamp(c.y, 0, r - c.s);
            applyGifCrop(stage, url, c);
            zoom.value = sMax / c.s;
        };
        const setZoom = (z) => { // масштабируем вокруг центра видимой области
            const cx = c.x + c.s / 2, cy = c.y + c.s / 2;
            c.s = sMax / clamp(z, 1, 5);
            c.x = cx - c.s / 2; c.y = cy - c.s / 2;
            render();
        };
        const done = (result) => { URL.revokeObjectURL(url); if (bitmap.close) bitmap.close(); ov.remove(); resolve(result); };

        let drag = null;
        stage.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY }; stage.setPointerCapture(e.pointerId); };
        stage.onpointermove = (e) => {
            if (!drag) return;
            const k = c.s / stage.clientWidth;
            c.x -= (e.clientX - drag.x) * k;
            c.y -= (e.clientY - drag.y) * k;
            drag = { x: e.clientX, y: e.clientY };
            render();
        };
        stage.onpointerup = stage.onpointercancel = () => { drag = null; };
        stage.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(sMax / c.s * Math.exp(-e.deltaY * 0.002)); }, { passive: false });
        zoom.oninput = () => setZoom(parseFloat(zoom.value));
        ov.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') done(null); };
        ov.querySelector('.gif-reset').onclick = () => { c = fresh(); render(); };
        ov.querySelector('.gif-cancel').onclick = () => done(null);
        ov.querySelector('.gif-save').onclick = async () => {
            const size = Math.max(64, Math.min(512, Math.round(c.s * W)));
            const cv = document.createElement('canvas');
            cv.width = cv.height = size;
            const g = cv.getContext('2d');
            g.fillStyle = '#222';
            g.fillRect(0, 0, size, size);
            g.drawImage(bitmap, c.x * W, c.y * W, c.s * W, c.s * W, 0, 0, size, size);
            const thumb = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.88));
            if (!thumb) { showNotification('Не удалось подготовить обложку'); return; }
            done({ thumb, crop: { x: c.x, y: c.y, s: c.s, r } });
        };

        render();
        ov.focus();
    });
}

async function changeTrackGif(track, file) {
    const res = await openGifEditor(file, null);
    if (!res) return;
    applyTrackCover(track, file, res.thumb, res.crop);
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
}

async function pickEditGif(file) {
    const res = await openGifEditor(file, null);
    document.getElementById('edit-track-cover-input').value = '';
    if (!res) return;
    editTarget.pendingCover = file;
    editTarget.pendingThumb = res.thumb;
    editTarget.pendingCrop = res.crop;
    updateEditCoverPreview();
}

// Кнопка «Кадрировать GIF» в окне редактирования: правка положения уже выбранного GIF
async function recropEditTrackCover() {
    if (!editTarget || editTarget.type !== 'track') return;
    const pending = editTarget.pendingCover instanceof Blob;
    const src = pending ? editTarget.pendingCover : editTarget.track.coverBlob;
    if (!src || src.type !== 'image/gif') return;
    const res = await openGifEditor(src, pending ? editTarget.pendingCrop : editTarget.track.coverCrop);
    if (!res) return;
    editTarget.pendingCover = src;
    editTarget.pendingThumb = res.thumb;
    editTarget.pendingCrop = res.crop;
    updateEditCoverPreview();
}
