// scripts/features/glow-settings.js
// Свечение за обложкой: настройки (включение, цвет, интенсивность).

const GLOW_DEFAULT_INTENSITY = 100; // в процентах

let glowEnabled = localStorage.getItem('grig_glow_enabled') !== 'false';

let glowColor = normalizeGlowColor(localStorage.getItem('grig_glow_color')) || GLOW_DEFAULT_COLOR;

let glowIntensity = normalizeGlowIntensity(localStorage.getItem('grig_glow_intensity'));

function normalizeGlowIntensity(v) {
    const n = Number(v);
    return v === null || v === '' || !isFinite(n) ? GLOW_DEFAULT_INTENSITY : Math.min(200, Math.max(40, Math.round(n)));
}

function normalizeGlowColor(c) {
    return /^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : null;
}

function syncGlowControls() {
    const toggle = document.getElementById('glow-toggle');
    const picker = document.getElementById('glow-color-input');
    const card = document.getElementById('glow-card');
    const slider = document.getElementById('glow-intensity-input');
    const sliderValue = document.getElementById('glow-intensity-value');
    if (toggle) toggle.checked = glowEnabled;
    if (picker) { picker.value = glowColor; picker.disabled = !glowEnabled; }
    if (slider) { slider.value = glowIntensity; slider.disabled = !glowEnabled; }
    if (sliderValue) sliderValue.textContent = glowIntensity + '%';
    if (card) card.classList.toggle('is-off', !glowEnabled);
}

function setGlowEnabled(on) {
    glowEnabled = !!on;
    localStorage.setItem('grig_glow_enabled', glowEnabled);
    syncGlowControls();
    if (coverGlow) coverGlow.setEnabled(glowEnabled);
    showNotification(glowEnabled ? 'Свечение включено' : 'Свечение отключено');
}

function changeGlowColor(c) {
    const color = normalizeGlowColor(c);
    if (!color) return;
    glowColor = color;
    localStorage.setItem('grig_glow_color', color);
    const picker = document.getElementById('glow-color-input');
    if (picker && picker.value !== color) picker.value = color;
    if (coverGlow) coverGlow.setColor(color);
}

function changeGlowIntensity(v) {
    glowIntensity = normalizeGlowIntensity(v);
    localStorage.setItem('grig_glow_intensity', glowIntensity);
    const sliderValue = document.getElementById('glow-intensity-value');
    if (sliderValue) sliderValue.textContent = glowIntensity + '%';
    if (coverGlow) coverGlow.setIntensity(glowIntensity / 100);
}

function resetGlowStyle() {
    changeGlowColor(GLOW_DEFAULT_COLOR);
    changeGlowIntensity(GLOW_DEFAULT_INTENSITY);
    const slider = document.getElementById('glow-intensity-input');
    if (slider) slider.value = GLOW_DEFAULT_INTENSITY;
    showNotification('Цвет и интенсивность свечения сброшены');
}

function initCoverGlow() {
    syncGlowControls();
    if (!coverGlow) return;
    coverGlow.setIntensity(glowIntensity / 100);
    coverGlow.setColor(glowColor);
    // Небольшая задержка, чтобы свечение плавно проявилось при запуске, а не появилось рывком
    setTimeout(() => coverGlow.setEnabled(glowEnabled), 60);
}
