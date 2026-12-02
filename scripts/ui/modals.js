// scripts/ui/modals.js
// Простые модальные окна: настройки, список версий, добавление музыки, «Действия».

function openSettingsModal() {
    document.getElementById('settings-modal').style.display = 'flex';

    const verticalBtn = document.getElementById('orientation-vertical');
    const horizontalBtn = document.getElementById('orientation-horizontal');

    if (verticalBtn && horizontalBtn) {
        if (playerOrientation === 'horizontal') {
            verticalBtn.classList.remove('active');
            horizontalBtn.classList.add('active');
        } else {
            verticalBtn.classList.add('active');
            horizontalBtn.classList.remove('active');
        }
    }

    const displayModeSelect = document.getElementById('display-mode-select');
    if (displayModeSelect) {
        displayModeSelect.value = displayMode;
    }
}

function closeSettingsModal() {
    document.getElementById('settings-modal').style.display = 'none';
}

function openCheckUpdates() {
    document.getElementById('CheckUpdates').style.display = 'flex';
}

function closeCheckUpdates() {
    document.getElementById('CheckUpdates').style.display = 'none';
}

// Окно «Добавить музыку»: файлы по одному или архив — оба варианта идут в один handleFileUpload
function openAddMusicModal() {
    document.getElementById('add-music-modal').style.display = 'flex';
}

function closeAddMusicModal() {
    document.getElementById('add-music-modal').style.display = 'none';
}

function pickAudioFiles() {
    closeAddMusicModal();
    document.getElementById('audio-input').click();
}

function pickArchive() {
    closeAddMusicModal();
    document.getElementById('archive-input').click();
}

function openMoreActionsModal() {
    document.getElementById('more-actions-modal').style.display = 'flex';
}

function closeMoreActionsModal() {
    document.getElementById('more-actions-modal').style.display = 'none';
}
