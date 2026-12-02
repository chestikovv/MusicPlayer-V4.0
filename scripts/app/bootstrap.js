// scripts/app/bootstrap.js
// Точка входа. Подключается последним: к этому моменту все модули загружены.

window.addEventListener('load', function() {
    setTimeout(() => {
        const accentColor = localStorage.getItem('grig_accent_color') || DEFAULT_COLORS.accent;
        const panelColor = localStorage.getItem('grig_panel_bg_color') || DEFAULT_COLORS.panel;
        const bgColor = localStorage.getItem('grig_main_bg_color') || DEFAULT_COLORS.bg;

        document.getElementById('accent-color-input').value = rgbToHex(accentColor);
        document.getElementById('panel-color-input').value = rgbToHex(panelColor);
        document.getElementById('bg-color-input').value = rgbToHex(bgColor);

        const displayModeSelect = document.getElementById('display-mode-select');
        if (displayModeSelect) {
            displayModeSelect.value = displayMode;
        }

        setPlayerOrientation(localStorage.getItem('playerOrientation') || 'vertical');
        applyPanelStates();

        if (!document.getElementById('sleep-timer-btn')) {
            const timerBtn = document.createElement('button');
            timerBtn.id = 'sleep-timer-btn';
            timerBtn.style.display = 'none';
            document.body.appendChild(timerBtn);
        }

        if (!document.getElementById('ab-loop-btn')) {
            const abBtn = document.createElement('button');
            abBtn.id = 'ab-loop-btn';
            abBtn.style.display = 'none';
            document.body.appendChild(abBtn);
        }

        updateMobileNavActive();
    }, 100);
});

// Запуск
initCoverGlow();
applyRepeatUI();
// Просим браузер не удалять библиотеку при нехватке места
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
openDatabase();
