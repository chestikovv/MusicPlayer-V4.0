// scripts/features/appearance.js
// Оформление: ориентация плеера, цвета, фоновое изображение.

function setPlayerOrientation(orientation) {
    playerOrientation = orientation;
    localStorage.setItem('playerOrientation', orientation);

    const playerCenter = document.querySelector('.player-center');
    const verticalBtn = document.getElementById('orientation-vertical');
    const horizontalBtn = document.getElementById('orientation-horizontal');

    if (orientation === 'horizontal') {
        playerCenter.classList.add('horizontal-layout');
        if (verticalBtn) verticalBtn.classList.remove('active');
        if (horizontalBtn) horizontalBtn.classList.add('active');
    } else {
        playerCenter.classList.remove('horizontal-layout');
        if (verticalBtn) verticalBtn.classList.add('active');
        if (horizontalBtn) horizontalBtn.classList.remove('active');
    }
}

function changeAccentColor(c) {
    document.documentElement.style.setProperty('--accent', c);
    localStorage.setItem('grig_accent_color', c);
    const picker = document.getElementById('accent-color-input');
    if (picker) picker.value = rgbToHex(c);
// Цвет текста на акцентном фоне подбирается по яркости, чтобы светлый акцент не давал «белое на белом»
    try {
        const m = String(c).startsWith('#') ? String(c).slice(1).match(/../g).map(h => parseInt(h, 16)) : String(c).match(/\d+/g).slice(0, 3).map(Number);
        document.documentElement.style.setProperty('--on-accent', (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 160 ? '#111' : '#fff');
    } catch (e) { /* не критично */ }
}

function changeMainBgColor(c) {
    document.documentElement.style.setProperty('--main-bg', c);
    localStorage.setItem('grig_main_bg_color', c);

    const bgLayer = document.getElementById('custom-bg');
    if (!bgLayer.style.backgroundImage || bgLayer.style.backgroundImage === 'none') {
        bgLayer.style.backgroundColor = c;
    }

    const picker = document.getElementById('bg-color-input');
    if (picker) picker.value = rgbToHex(c);
}

function changePanelBgColor(c) {
    document.documentElement.style.setProperty('--panel-bg', c);
    localStorage.setItem('grig_panel_bg_color', c);

    const picker = document.getElementById('panel-color-input');
    if (picker) picker.value = rgbToHex(c);
}

function resetAccentColor() {
    changeAccentColor(DEFAULT_COLORS.accent);
    const picker = document.getElementById('accent-color-input');
    if (picker) picker.value = rgbToHex(DEFAULT_COLORS.accent);
    showNotification('Цвет акцента сброшен');
}

function resetPanelColor() {
    changePanelBgColor(DEFAULT_COLORS.panel);
    const picker = document.getElementById('panel-color-input');
    if (picker) picker.value = rgbToHex(DEFAULT_COLORS.panel);
    showNotification('Цвет панелей сброшен');
}

function resetBgColor() {
    changeMainBgColor(DEFAULT_COLORS.bg);
    const picker = document.getElementById('bg-color-input');
    if (picker) picker.value = DEFAULT_COLORS.bg;

    const bgLayer = document.getElementById('custom-bg');
    if (!bgLayer.style.backgroundImage || bgLayer.style.backgroundImage === 'none') {
        bgLayer.style.backgroundColor = DEFAULT_COLORS.bg;
    }

    showNotification('Цвет фона сброшен');
}

function updateBackgroundUI(blobOrFile) {
    if (bgUrl) URL.revokeObjectURL(bgUrl);
    bgUrl = URL.createObjectURL(blobOrFile);
    document.getElementById('custom-bg').style.backgroundImage = `url(${bgUrl})`;
    document.getElementById('bg-preview-box').style.backgroundImage = `url(${bgUrl})`;
    document.getElementById('bg-plus-icon').style.display = 'none';
}

function changeBackground(file) {
    if (!file || !db) return;
    updateBackgroundUI(file);
    db.transaction(['settings'], 'readwrite').objectStore('settings').put(file, 'background');
    document.getElementById('bg-input').value = "";
}

function resetBackground() {
    if (!db) return;
    if (bgUrl) URL.revokeObjectURL(bgUrl);
    document.getElementById('custom-bg').style.backgroundImage = 'none';
    document.getElementById('bg-preview-box').style.backgroundImage = 'none';
    document.getElementById('bg-plus-icon').style.display = 'block';

    document.getElementById('custom-bg').style.backgroundColor = DEFAULT_COLORS.bg;

    changeMainBgColor(DEFAULT_COLORS.bg);

    db.transaction(['settings'], 'readwrite').objectStore('settings').delete('background');

    showNotification('Фоновое изображение удалено');
}
