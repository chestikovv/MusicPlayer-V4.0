// scripts/features/track-edit.js
// Редактирование трека: название, исполнители, альбом, обложка в окне «Изменить».

function addArtistField() {
    const container = document.getElementById('artists-container');
    const currentInputs = container.querySelectorAll('.edit-track-artist');
    const newIndex = currentInputs.length;

    const wrapper = document.createElement('div');
    wrapper.className = 'artist-input-wrapper';
    wrapper.innerHTML = `
        <input type="text" id="edit-track-artist-${newIndex}" class="edit-track-artist" placeholder="Имя исполнителя">
        <button class="add-artist-btn" onclick="addArtistField()">
            <svg viewBox="0 0 24 24" width="18" height="18">
                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="currentColor"/>
            </svg>
        </button>
    `;

    container.appendChild(wrapper);

    // Убираем кнопку плюс у предыдущего инпута
    if (currentInputs.length > 0) {
        const prevWrapper = currentInputs[currentInputs.length - 1].parentElement;
        const prevBtn = prevWrapper.querySelector('.add-artist-btn');
        if (prevBtn) {
            const newBtn = prevBtn.cloneNode(true);
            prevBtn.parentNode.replaceChild(newBtn, prevBtn);
        }
    }
}

function getArtistsFromInputs() {
    const inputs = document.querySelectorAll('.edit-track-artist');
    const artists = [];
    inputs.forEach(input => {
        const val = input.value.trim();
        if (val) artists.push(val);
    });
    return artists;
}

function setArtistsInputs(artists) {
    const container = document.getElementById('artists-container');
    container.innerHTML = '';

    if (!artists || artists.length === 0) {
        const wrapper = document.createElement('div');
        wrapper.className = 'artist-input-wrapper';
        wrapper.innerHTML = `
            <input type="text" id="edit-track-artist-0" class="edit-track-artist" placeholder="Имя исполнителя">
            <button class="add-artist-btn" onclick="addArtistField()">
                <svg viewBox="0 0 24 24" width="18" height="18">
                    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="currentColor"/>
                </svg>
            </button>
        `;
        container.appendChild(wrapper);
        return;
    }

    artists.forEach((artist, idx) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'artist-input-wrapper';
        wrapper.innerHTML = `
            <input type="text" id="edit-track-artist-${idx}" class="edit-track-artist" placeholder="Имя исполнителя" value="${escapeHtml(artist)}">
            <button class="add-artist-btn" onclick="addArtistField()">
                <svg viewBox="0 0 24 24" width="18" height="18">
                    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="currentColor"/>
                </svg>
            </button>
        `;
        container.appendChild(wrapper);
    });
}

function editTrackFromList(track) { openTrackEditModal(track); }

function openTrackEditModal(track) {
    if (!track) return;
    // pendingCover: undefined — не менять, Blob — новая обложка, null — убрать обложку
    editTarget = { type: 'track', track, pendingCover: undefined, previewUrl: null };

    document.getElementById('edit-modal-title').textContent = 'Изменить трек';
    document.getElementById('track-edit-fields').style.display = 'block';
    document.getElementById('edit-input').style.display = 'none';

    document.getElementById('edit-track-name').value = track.name || '';
    setArtistsInputs(track.artists || []);
    document.getElementById('edit-track-album').value = track.album || '';
    document.getElementById('edit-track-cover-input').value = '';
    updateEditCoverPreview();

    document.getElementById('edit-modal').style.display = 'flex';
}

function updateEditCoverPreview() {
    if (!editTarget || editTarget.type !== 'track') return;
    const img = document.getElementById('edit-track-cover-img');
    const resetBtn = document.getElementById('edit-track-cover-reset');
    let src = null;

    if (editTarget.pendingCover instanceof Blob) {
        if (editTarget.previewUrl) URL.revokeObjectURL(editTarget.previewUrl);
        editTarget.previewUrl = URL.createObjectURL(editTarget.pendingThumb || editTarget.pendingCover);
        src = editTarget.previewUrl;
    } else if (editTarget.pendingCover === undefined) {
        src = editTarget.track.cover || null;
    }

    img.src = src || 'assets/icons/me-question.png';
    resetBtn.style.display = src ? '' : 'none';

    // Кнопка «Кадрировать GIF» нужна только для GIF-обложек
    const cropBtn = document.getElementById('edit-track-cover-crop');
    if (cropBtn) {
        const gifSrc = editTarget.pendingCover instanceof Blob ? editTarget.pendingCover : (editTarget.pendingCover === undefined ? editTarget.track.coverBlob : null);
        cropBtn.style.display = (gifSrc && gifSrc.type === 'image/gif') ? '' : 'none';
    }
}

async function pickEditTrackCover(file) {
    if (!file || !editTarget || editTarget.type !== 'track') return;
    if (!file.type.startsWith('image/')) {
        showNotification('Выберите файл изображения');
        return;
    }
    if (file.type === 'image/gif') { await pickEditGif(file); return; }
    editTarget.pendingCover = await prepareCover(file);
    editTarget.pendingThumb = null;
    editTarget.pendingCrop = null;
    document.getElementById('edit-track-cover-input').value = '';
    updateEditCoverPreview();
}

function resetEditTrackCover() {
    if (!editTarget || editTarget.type !== 'track') return;
    editTarget.pendingCover = null;
    editTarget.pendingThumb = null;
    editTarget.pendingCrop = null;
    updateEditCoverPreview();
}
