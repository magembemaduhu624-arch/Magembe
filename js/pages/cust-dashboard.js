import { initAppShell } from '../app.js';
import { requireAuth } from '../auth.js';
import { mountCustomerDashboard } from '../customers.js';

initAppShell('');

requireAuth().then((state) => {
  if (!state) return;
  mountCustomerDashboard(state);
});
