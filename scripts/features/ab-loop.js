// scripts/features/ab-loop.js
// Повтор фрагмента A-B (включая горячие клавиши Alt+A / Alt+B / Alt+R).

function toggleABLoop() {
    if (!audio.src || audio.src.includes('null')) {
        showNotification('Сначала выберите трек');
        return;
    }

    if (!abLoop.active) {
        if (abLoop.a === null) {
            abLoop.a = audio.currentTime;
            showNotification(`Точка A: ${formatTime(abLoop.a)}`);
        } else if (abLoop.b === null) {
            if (audio.currentTime > abLoop.a) {
                abLoop.b = audio.currentTime;
                abLoop.active = true;
                showNotification(`A-B loop активирован: ${formatTime(abLoop.a)} - ${formatTime(abLoop.b)}`);
                updateABLoopIndicators();
            } else {
                showNotification('Точка B должна быть позже точки A');
                abLoop.a = null;
            }
        } else {
            resetABLoop();
            abLoop.a = audio.currentTime;
            showNotification(`Новая точка A: ${formatTime(abLoop.a)}`);
        }
    } else {
        abLoop.active = false;
        showNotification('A-B loop отключен');
    }

    updateABLoopUI();
    updateMenuItems();
    closeMenu();
}

function resetABLoop() {
    abLoop = { active: false, a: null, b: null };
    updateABLoopUI();
    updateMenuItems();
}

function updateABLoopUI() {
    const indicator = document.getElementById('ab-loop-indicator');
    const aMarker = document.getElementById('ab-a-marker');
    const bMarker = document.getElementById('ab-b-marker');

    if (abLoop.active) {
        if (indicator) indicator.style.display = 'inline-flex';
        if (aMarker) aMarker.style.display = 'inline';
        if (bMarker) bMarker.style.display = 'inline';
    } else if (abLoop.a !== null) {
        if (indicator) indicator.style.display = 'none';
        if (aMarker) aMarker.style.display = 'inline';
        if (bMarker) bMarker.style.display = 'none';
    } else {
        if (indicator) indicator.style.display = 'none';
        if (aMarker) aMarker.style.display = 'none';
        if (bMarker) bMarker.style.display = 'none';
    }

    updateABLoopIndicators();
}

function updateABLoopIndicators() {
    if (abLoop.a !== null) {
        document.getElementById('ab-a-time').textContent = formatTime(abLoop.a);
    }
    if (abLoop.b !== null) {
        document.getElementById('ab-b-time').textContent = formatTime(abLoop.b);
    }
}

// Обработка клавиш
document.addEventListener('keydown', (e) => {
    if (!audio.src || audio.src.includes('null')) return;

    if (e.altKey && e.code === 'KeyA') {
        e.preventDefault();
        if (!abLoop.active) {
            abLoop.a = audio.currentTime;
            showNotification(`Точка A: ${formatTime(abLoop.a)}`);
            updateABLoopUI();
            updateMenuItems();
        }
    }

    if (e.altKey && e.code === 'KeyB') {
        e.preventDefault();
        if (abLoop.a !== null && !abLoop.active) {
            if (audio.currentTime > abLoop.a) {
                abLoop.b = audio.currentTime;
                abLoop.active = true;
                showNotification(`A-B loop активирован: ${formatTime(abLoop.a)} - ${formatTime(abLoop.b)}`);
                updateABLoopUI();
                updateMenuItems();
            } else {
                showNotification('Точка B должна быть позже точки A');
                abLoop.a = null;
            }
        }
    }

    if (e.altKey && e.code === 'KeyR') {
        e.preventDefault();
        resetABLoop();
        showNotification('A-B loop сброшен');
        updateMenuItems();
    }
});
