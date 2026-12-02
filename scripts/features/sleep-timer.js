// scripts/features/sleep-timer.js
// Таймер сна.

function openSleepTimerModal() {
    document.getElementById('sleep-timer-modal').style.display = 'flex';
    closeMenu();
}

function closeSleepTimerModal() {
    document.getElementById('sleep-timer-modal').style.display = 'none';
}

function setSleepTimer(minutes) {
    if (sleepTimerInterval) {
        clearInterval(sleepTimerInterval);
    }

    const endTime = Date.now() + minutes * 60 * 1000;
    sleepTimerEndTime = endTime;

    sleepTimerInterval = setInterval(() => {
        const remaining = Math.max(0, sleepTimerEndTime - Date.now());

        if (remaining <= 0) {
            audio.pause();
            updatePlayIcon(false);
            cancelSleepTimer();
            showNotification('Таймер сна сработал');
        } else {
            updateSleepTimerIndicator(remaining);
        }
    }, 1000);

    document.getElementById('sleep-timer-indicator').style.display = 'inline-flex';
    closeSleepTimerModal();
    closeMenu();
    updateMenuItems();

    showNotification(`Таймер сна установлен на ${minutes} минут`);
}

function setCustomSleepTimer() {
    const minutes = parseInt(document.getElementById('custom-timer-minutes').value);
    if (minutes && minutes > 0) {
        setSleepTimer(minutes);
    }
}

function cancelSleepTimer() {
    if (sleepTimerInterval) {
        clearInterval(sleepTimerInterval);
        sleepTimerInterval = null;
    }
    sleepTimerEndTime = null;
    document.getElementById('sleep-timer-indicator').style.display = 'none';
    updateMenuItems();
}

function updateSleepTimerIndicator(remainingMs) {
    const minutes = Math.floor(remainingMs / 60000);
    const seconds = Math.floor((remainingMs % 60000) / 1000);
    document.getElementById('sleep-timer-time').textContent =
        `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
