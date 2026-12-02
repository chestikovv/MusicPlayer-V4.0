// scripts/ui/notifications.js
// Всплывающие уведомления.

function showNotification(message) {
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        bottom: var(--bottom-offset, 20px);
        left: 50%;
        max-width: calc(100vw - 32px);
        text-align: center;
        transform: translateX(-50%);
        background: var(--accent);
        color: white;
        padding: 12px 24px;
        border-radius: 30px;
        font-size: 14px;
        font-weight: 500;
        z-index: 2000;
        animation: slideUp 0.3s ease, fadeOut 0.3s ease 1.7s forwards;
        box-shadow: 0 5px 20px rgba(0,0,0,0.4);
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 2000);
}
