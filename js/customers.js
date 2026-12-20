// Customer Dashboard Controller
import {
  listCustomerRequests,
  listCustomerReviews,
  getCustomerDoc,
  updateCustomerDoc,
  updateUserDoc,
} from './database.js';
import { deleteCurrentAccount, logoutUser } from './auth.js';
import { ACTIVE_REQUEST_STATUSES, SERVICE_METHODS, TANZANIA_REGIONS } from './constants.js';
import { openRequestDetailModal, renderRequestStatusBadge } from './bookings.js';
import { renderReviewCard, openReviewModal } from './reviews.js';
import { renderNotificationsPanel } from './notifications.js';
import {
  escapeHtml,
  formatDateTime,
  showToast,
  parseReadableError,
  getParam,
  toggleTheme,
  icon,
  promptAction,
} from './utilities.js';
import { clampStr } from './validation.js';

export async function mountCustomerDashboard(authState) {
  const { user, profile } = authState;
  const contentEl = document.getElementById('cd-content');
  const titleEl = document.getElementById('cd-page-title');
  document.getElementById('cd-user-name').textContent = profile?.fullName || user.displayName || user.email || 'Customer';

  let requests = [];
  let reviews = [];
  let customerDoc = null;
  let activeTab = getParam('tab') || 'requests';

  async function refreshData() {
    [requests, reviews, customerDoc] = await Promise.all([
      listCustomerRequests(user.uid).catch(() => []),
      listCustomerReviews(user.uid).catch(() => []),
      getCustomerDoc(user.uid).catch(() => null),
    ]);
    const activeCount = requests.filter((r) => ACTIVE_REQUEST_STATUSES.includes(r.status) || r.status === 'pending').length;
    const doneCount = requests.filter((r) => r.status === 'completed').length;
    const cancelCount = requests.filter((r) => r.status === 'cancelled' || r.status === 'rejected').length;

    document.getElementById('cd-cnt-all').textContent = String(requests.length);
    document.getElementById('cd-cnt-active').textContent = String(activeCount);
    document.getElementById('cd-cnt-done').textContent = String(doneCount);
    document.getElementById('cd-cnt-cancel').textContent = String(cancelCount);

    document.getElementById('cd-stat-total').textContent = String(requests.length);
    document.getElementById('cd-stat-active').textContent = String(activeCount);
    document.getElementById('cd-stat-done').textContent = String(doneCount);
    document.getElementById('cd-stat-reviews').textContent = String(reviews.length);
  }

  function renderRequestsList(list, emptyHeading, emptyText) {
    if (!list.length) {
      contentEl.innerHTML = `
        <div class="empty-state">
          ${icon('calendar', 36)}
          <h3>${escapeHtml(emptyHeading)}</h3>
          <p>${escapeHtml(emptyText)}</p>
          <a href="find-technician.html" class="btn btn-primary">Find a Technician</a>
        </div>
      `;
      return;
    }

    contentEl.innerHTML = `
      <div class="request-list">
        ${list.map((r) => `
          <article class="request-card">
            <div class="request-card-head">
              <div>
                <div class="row-wrap">
                  <strong class="mono">${escapeHtml(r.referenceCode)}</strong>
                  ${renderRequestStatusBadge(r.status)}
                </div>
                <h3 class="mt-2" style="font-size:1.05rem;">${escapeHtml(r.deviceType)} ${escapeHtml(r.deviceBrand || '')}</h3>
                <div class="meta-line mt-2">
                  <span>Technician: <strong>${escapeHtml(r.technicianName)}</strong></span>
                  <span class="meta-sep">·</span>
                  <span>${escapeHtml(SERVICE_METHODS[r.serviceMethod]?.label || r.serviceMethod)}</span>
                  <span class="meta-sep">·</span>
                  <span>${escapeHtml(formatDateTime(r.createdAt))}</span>
                </div>
              </div>
              <div class="row-wrap">
                <button type="button" class="btn btn-outline btn-sm" data-open-req="${escapeHtml(r.id)}">View Details & Chat</button>
                ${r.status === 'completed' && !r.reviewed ? `<button type="button" class="btn btn-success btn-sm" data-review-req="${escapeHtml(r.id)}">Leave Review</button>` : ''}
              </div>
            </div>
            <p class="text-sm text-secondary">${escapeHtml(r.problemDescription.slice(0, 180))}${r.problemDescription.length > 180 ? '...' : ''}</p>
          </article>
        `).join('')}
      </div>
    `;

    contentEl.querySelectorAll('[data-open-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const req = requests.find((x) => x.id === btn.getAttribute('data-open-req'));
        if (req) openRequestDetailModal(req, { user, profile, role: 'customer', onUpdated: async () => { await refreshData(); renderTab(activeTab); } });
      });
    });

    contentEl.querySelectorAll('[data-review-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const req = requests.find((x) => x.id === btn.getAttribute('data-review-req'));
        if (req) openReviewModal({ request: req, user, profile, onSubmitted: async () => { await refreshData(); renderTab(activeTab); } });
      });
    });
  }

  function renderSettings() {
    const c = customerDoc || {};
    contentEl.innerHTML = `
      <div class="stack-6">
        <form id="cd-profile-form" class="card stack-4">
          <div class="card-header"><h2>Profile Details</h2></div>
          <div class="form-grid-2">
            <div class="field">
              <label for="cp-name">Full Name</label>
              <input id="cp-name" type="text" class="input" required value="${escapeHtml(c.fullName || profile?.fullName || '')}" />
            </div>
            <div class="field">
              <label for="cp-phone">Phone Number</label>
              <input id="cp-phone" type="tel" class="input mono" required value="${escapeHtml(c.phone || profile?.phone || '')}" />
            </div>
            <div class="field">
              <label for="cp-email">Email</label>
              <input id="cp-email" type="email" class="input" value="${escapeHtml(c.email || profile?.email || user.email || '')}" readonly />
            </div>
            <div class="field">
              <label for="cp-region">Region</label>
              <select id="cp-region" class="select">
                <option value="">Select region</option>
                ${TANZANIA_REGIONS.map((r) => `<option value="${escapeHtml(r)}" ${c.region === r ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="cp-district">District</label>
              <input id="cp-district" type="text" class="input" value="${escapeHtml(c.district || '')}" />
            </div>
            <div class="field">
              <label for="cp-city">City / Area</label>
              <input id="cp-city" type="text" class="input" value="${escapeHtml(c.city || '')}" />
            </div>
          </div>
          <div class="field">
            <label for="cp-address">Default Pickup / Delivery Address</label>
            <input id="cp-address" type="text" class="input" maxlength="300" value="${escapeHtml(c.defaultAddress || '')}" />
          </div>
          <div class="row-wrap">
            <button type="submit" class="btn btn-primary">Save Changes</button>
            <button type="button" class="btn btn-outline" id="cp-theme-toggle">Toggle Dark / Light Mode</button>
          </div>
        </form>

        <div class="card stack-3">
          <h3>Account Management</h3>
          <p class="text-sm text-secondary">Deleting your account removes your personal customer profile. For security, you may be asked to sign in again first.</p>
          <div class="row-wrap">
            <button type="button" class="btn btn-outline" id="cp-logout-btn">Sign Out</button>
            <button type="button" class="btn btn-danger" id="cp-delete-btn">Delete Account</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('cp-theme-toggle')?.addEventListener('click', () => {
      const next = toggleTheme();
      updateUserDoc(user.uid, { darkMode: next === 'dark' }).catch(() => {});
    });

    document.getElementById('cp-logout-btn')?.addEventListener('click', () => logoutUser());

    document.getElementById('cp-delete-btn')?.addEventListener('click', async () => {
      const confirmInput = await promptAction({
        title: 'Delete Customer Account',
        label: 'Type DELETE to permanently remove your customer account.',
        placeholder: 'DELETE',
        confirmLabel: 'Delete Account',
        required: true,
        matchValue: 'DELETE',
      });
      if (confirmInput !== 'DELETE') return;
      try {
        await deleteCurrentAccount('customer');
        window.location.href = 'index.html';
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });

    document.getElementById('cd-profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = clampStr(document.getElementById('cp-name').value, 120);
      const phone = clampStr(document.getElementById('cp-phone').value, 30);
      const region = clampStr(document.getElementById('cp-region').value, 80);
      const district = clampStr(document.getElementById('cp-district').value, 80);
      const city = clampStr(document.getElementById('cp-city').value, 80);
      const defaultAddress = clampStr(document.getElementById('cp-address').value, 300);
      try {
        await Promise.all([
          updateUserDoc(user.uid, { fullName, phone }),
          updateCustomerDoc(user.uid, { fullName, phone, region, district, city, defaultAddress }),
        ]);
        document.getElementById('cd-user-name').textContent = fullName;
        showToast('Profile saved.', 'success');
        await refreshData();
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });
  }

  async function renderTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.dash-nav-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });

    if (tab === 'requests') {
      titleEl.textContent = 'My Service Requests';
      renderRequestsList(requests, 'No service requests yet', 'Find a registered electronics technician and submit your first repair request.');
    } else if (tab === 'active') {
      titleEl.textContent = 'Active Repairs';
      const list = requests.filter((r) => ACTIVE_REQUEST_STATUSES.includes(r.status) || r.status === 'pending');
      renderRequestsList(list, 'No active repairs', 'Active and pending repair bookings will appear here.');
    } else if (tab === 'completed') {
      titleEl.textContent = 'Completed Repairs';
      const list = requests.filter((r) => r.status === 'completed');
      renderRequestsList(list, 'No completed repairs yet', 'Once a technician completes your repair, you can submit a verified review here.');
    } else if (tab === 'cancelled') {
      titleEl.textContent = 'Cancelled & Rejected Requests';
      const list = requests.filter((r) => r.status === 'cancelled' || r.status === 'rejected');
      renderRequestsList(list, 'No cancelled requests', 'Any cancelled or declined service requests are listed here.');
    } else if (tab === 'reviews') {
      titleEl.textContent = 'My Verified Reviews';
      if (!reviews.length) {
        contentEl.innerHTML = `<div class="empty-state">${icon('star', 36)}<h3>No reviews submitted yet</h3><p>Complete a repair request to leave a verified rating and review.</p></div>`;
      } else {
        contentEl.innerHTML = `<div class="card">${reviews.map((r) => renderReviewCard(r)).join('')}</div>`;
      }
    } else if (tab === 'notifications') {
      titleEl.textContent = 'Notifications';
      await renderNotificationsPanel(contentEl, user.uid);
    } else if (tab === 'settings') {
      titleEl.textContent = 'Profile & Account Settings';
      renderSettings();
    }
  }

  document.querySelectorAll('.dash-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => renderTab(btn.getAttribute('data-tab')));
  });

  await refreshData();
  await renderTab(activeTab);

  const openReqId = getParam('req');
  if (openReqId) {
    const match = requests.find((r) => r.id === openReqId);
    if (match) {
      openRequestDetailModal(match, { user, profile, role: 'customer', onUpdated: async () => { await refreshData(); renderTab(activeTab); } });
    }
  }
}
