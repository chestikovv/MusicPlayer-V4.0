// scripts/ui/equalizer.js
// Анимированный эквалайзер на кнопке воспроизведения.

function updateEqualizer() {
    const equalizer = document.getElementById('equalizer');
    if (!equalizer) return;

    if (!audio.paused && audio.src && !audio.src.includes('null')) {
        equalizer.style.display = 'flex';
    } else {
        equalizer.style.display = 'none';
    }
}
