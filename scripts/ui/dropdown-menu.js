// scripts/ui/dropdown-menu.js
// Выпадающее меню «⋮» под кнопками управления.

function toggleMenu() {
    const menu = document.getElementById('dropdown-menu');
    const menuBtn = document.getElementById('menu-btn');

    if (!menu || !menuBtn) return;

    if (menu.classList.contains('show')) {
        menu.classList.remove('show');
        menuBtn.classList.remove('active');
    } else {
        menu.classList.add('show');
        menuBtn.classList.add('active');
        updateMenuItems();
    }
}

document.addEventListener('click', function(e) {
    const menu = document.getElementById('dropdown-menu');
    const menuBtn = document.getElementById('menu-btn');

    if (menu && menuBtn) {
        if (!menuBtn.contains(e.target) && !menu.contains(e.target)) {
            menu.classList.remove('show');
            menuBtn.classList.remove('active');
        }
    }
});

function updateMenuItems() {
    const abLoopItem = document.getElementById('ab-loop-menu-item');
    const sleepTimerItem = document.getElementById('sleep-timer-menu-item');

    if (abLoopItem) {
        if (abLoop.active || abLoop.a !== null) {
            abLoopItem.classList.add('active');
        } else {
            abLoopItem.classList.remove('active');
        }
    }

    if (sleepTimerItem) {
        if (sleepTimerInterval) {
            sleepTimerItem.classList.add('active');
        } else {
            sleepTimerItem.classList.remove('active');
        }
    }
}

function closeMenu() {
    const menu = document.getElementById('dropdown-menu');
    const menuBtn = document.getElementById('menu-btn');
    if (menu) menu.classList.remove('show');
    if (menuBtn) menuBtn.classList.remove('active');
}
