// scripts/ui/confirm.js
// Окно подтверждения («Вы уверены?»).

// Универсальное окно подтверждения
function askConfirm({ title = 'Вы уверены?', text = '', okText = 'Удалить', onConfirm }) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-text').textContent = text;
    const btn = document.getElementById('confirm-modal-btn');
    btn.textContent = okText;
    btn.onclick = () => {
        closeConfirmModal();
        if (onConfirm) onConfirm();
    };
    document.getElementById('confirm-modal').style.display = 'flex';
}

function openDeleteConfirmModal(name) {
    // из окна редактирования плейлиста приходит его имя; из боковой панели — удаляем активный
    const target = (typeof name === 'string' && name) ? name : activePlaylist;
    if (target === DEFAULT_PLAYLIST || !playlists[target]) {
        showNotification('Нельзя удалить плейлист "Все треки"');
        return;
    }
    askConfirm({
        text: `Удалить "${playlists[target].name || target}" со всеми треками?`,
        onConfirm: () => deleteActivePlaylist(target)
    });
}

function closeConfirmModal() {
    document.getElementById('confirm-modal').style.display = 'none';
}
