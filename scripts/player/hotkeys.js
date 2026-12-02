// scripts/player/hotkeys.js
// Горячие клавиши плеера.

// Горячие клавиши: пробел — пауза, стрелки — перемотка на 5 секунд, M — звук вкл/выкл
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, button, [contenteditable]')) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.code === 'ArrowRight') audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
    else if (e.code === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
    else if (e.code === 'KeyM') audio.muted = !audio.muted;
});
