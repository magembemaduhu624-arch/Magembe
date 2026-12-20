import { initAppShell } from '../app.js';
import { requireAdmin } from '../auth.js';
import { mountAdminDashboard } from '../admin.js';

initAppShell('');

requireAdmin().then((state) => {
  if (!state) return;
  mountAdminDashboard(state);
});
