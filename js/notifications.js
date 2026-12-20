// Fundi Kijanjani — Dashboard Notifications Renderer
import { listNotifications, markNotificationRead } from './database.js';
import { escapeHtml, formatDateTime, safeInternalPath, icon } from './utilities.js';

export async function renderNotificationsPanel(container, uid) {
  container.innerHTML = '<div class="card"><span class="spinner"></span> Loading notifications...</div>';
  const items = await listNotifications(uid, 50);

  if (!items.length) {
    container.innerHTML = `
      <div class="empty-state">
        ${icon('bell', 36)}
        <h3>No notifications yet</h3>
        <p>Updates on service requests, messages, verification status, and customer reviews will appear here.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="card" style="padding:0;overflow:hidden;">
      ${items.map((n) => {
        const href = safeInternalPath(n.link, '#');
        return `
          <div class="notif-item ${n.isRead ? '' : 'unread'}" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
            <a href="${href}" style="flex:1;" data-mark-read="${escapeHtml(n.id)}">
              <div class="notif-item-title">${escapeHtml(n.title)}</div>
              <div class="notif-item-msg">${escapeHtml(n.message)}</div>
              <div class="notif-item-time">${escapeHtml(formatDateTime(n.createdAt))}</div>
            </a>
            ${!n.isRead ? `<button type="button" class="btn btn-outline btn-sm" data-read-btn="${escapeHtml(n.id)}">Mark read</button>` : '<span class="text-xs text-muted">Read</span>'}
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('[data-read-btn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-read-btn');
      await markNotificationRead(id);
      renderNotificationsPanel(container, uid);
    });
  });

  container.querySelectorAll('[data-mark-read]').forEach((a) => {
    a.addEventListener('click', () => {
      const id = a.getAttribute('data-mark-read');
      markNotificationRead(id).catch(() => {});
    });
  });
}
