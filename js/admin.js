// Protected Administrator Dashboard Module
import {
  listAllTechniciansAdmin,
  listCustomersAdmin,
  listCategories,
  listAllRequestsAdmin,
  listAllReviewsAdmin,
  listReportsAdmin,
  listAuditLogsAdmin,
  getPlatformSettings,
  savePlatformSettings,
  adminUpdateTechnicianStatus,
  saveCategory,
  deleteCategory,
  seedDefaultCategories,
  moderateReview,
  updateReportAdmin,
  writeAuditLog,
  createNotification,
} from './database.js';
import { openRequestDetailModal, renderRequestStatusBadge } from './bookings.js';
import {
  escapeHtml,
  formatDateTime,
  formatStars,
  openModal,
  showToast,
  parseReadableError,
  icon,
  confirmAction,
  promptAction,
} from './utilities.js';
import { isValidSlug } from './validation.js';

export async function mountAdminDashboard(authState) {
  const contentEl = document.getElementById('ad-content');
  const titleEl = document.getElementById('ad-page-title');

  if (authState.denied) {
    document.getElementById('admin-shell').innerHTML = `
      <main class="container" style="grid-column:1 / -1;padding:64px 24px;">
        <div class="empty-state">
          ${icon('shield', 42)}
          <h3>Administrator Access Denied</h3>
          <p>Your account does not hold verified administrator permissions. Access is strictly enforced server-side.</p>
          <a href="index.html" class="btn btn-primary">Return Home</a>
        </div>
      </main>
    `;
    return;
  }

  const { user, profile } = authState;
  document.getElementById('ad-user-name').textContent = profile?.fullName || user.email || 'Admin';

  let techs = [], customers = [], categories = [], requests = [], reviews = [], reports = [], logs = [], settings = {};
  let activeTab = 'overview';

  async function refreshAll() {
    [techs, customers, categories, requests, reviews, reports, logs, settings] = await Promise.all([
      listAllTechniciansAdmin().catch(() => []),
      listCustomersAdmin().catch(() => []),
      listCategories({ includeInactive: true }).catch(() => []),
      listAllRequestsAdmin().catch(() => []),
      listAllReviewsAdmin().catch(() => []),
      listReportsAdmin().catch(() => []),
      listAuditLogsAdmin().catch(() => []),
      getPlatformSettings(),
    ]);
    document.getElementById('ad-cnt-techs').textContent = String(techs.length);
    document.getElementById('ad-cnt-custs').textContent = String(customers.length);
    document.getElementById('ad-cnt-reports').textContent = String(reports.filter((r) => r.status === 'open').length);
  }

  async function logAction(action, targetType, targetId, summary) {
    await writeAuditLog({
      actorId: user.uid,
      actorEmail: user.email || '',
      action,
      targetType,
      targetId,
      summary,
    }).catch(() => {});
  }

  function renderOverview() {
    const pendingTechs = techs.filter((t) => t.verificationStatus === 'pending').length;
    const verifiedTechs = techs.filter((t) => t.verificationStatus === 'verified').length;
    const openReports = reports.filter((r) => r.status === 'open').length;
    contentEl.innerHTML = `
      <div class="dash-stats">
        <div class="stat-tile"><div class="stat-label">Registered Technicians</div><div class="stat-value">${techs.length}</div></div>
        <div class="stat-tile"><div class="stat-label">Pending Verifications</div><div class="stat-value">${pendingTechs}</div></div>
        <div class="stat-tile"><div class="stat-label">Verified Technicians</div><div class="stat-value">${verifiedTechs}</div></div>
        <div class="stat-tile"><div class="stat-label">Open Reports</div><div class="stat-value">${openReports}</div></div>
      </div>
      <div class="dash-stats">
        <div class="stat-tile"><div class="stat-label">Registered Customers</div><div class="stat-value">${customers.length}</div></div>
        <div class="stat-tile"><div class="stat-label">Service Requests</div><div class="stat-value">${requests.length}</div></div>
        <div class="stat-tile"><div class="stat-label">Completed Repairs</div><div class="stat-value">${requests.filter((r) => r.status === 'completed').length}</div></div>
        <div class="stat-tile"><div class="stat-label">Published Reviews</div><div class="stat-value">${reviews.filter((r) => r.status === 'published').length}</div></div>
      </div>
      <div class="card">
        <div class="card-header"><h3>Quick Actions</h3></div>
        <div class="row-wrap">
          <button type="button" class="btn btn-primary btn-sm" id="qa-verify">Review Pending Technicians (${pendingTechs})</button>
          <button type="button" class="btn btn-outline btn-sm" id="qa-seed-cats">Seed 13 Official Categories</button>
          <button type="button" class="btn btn-outline btn-sm" id="qa-reports">Open Reports (${openReports})</button>
        </div>
      </div>
    `;
    document.getElementById('qa-verify')?.addEventListener('click', () => renderTab('technicians'));
    document.getElementById('qa-reports')?.addEventListener('click', () => renderTab('reports'));
    document.getElementById('qa-seed-cats')?.addEventListener('click', async () => {
      try {
        await seedDefaultCategories();
        await logAction('seed_categories', 'categories', 'all', 'Seeded the 13 default electronics repair categories.');
        showToast('13 official categories saved to Firestore.', 'success');
        await refreshAll();
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });
  }

  function renderTechnicians() {
    if (!techs.length) {
      contentEl.innerHTML = `<div class="empty-state"><h3>No technicians registered yet</h3><p>When technicians submit registration forms, they will appear here for verification.</p></div>`;
      return;
    }
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Technician</th>
              <th>Category</th>
              <th>Region</th>
              <th>Availability</th>
              <th>Verification</th>
              <th>Account</th>
              <th class="num">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${techs.map((t) => `
              <tr>
                <td>
                  <strong>${escapeHtml(t.fullName)}</strong>
                  <div class="text-xs text-muted">${escapeHtml(t.title)}</div>
                </td>
                <td>${escapeHtml(t.mainCategory)}</td>
                <td>${escapeHtml(t.region || '—')}</td>
                <td>${escapeHtml(t.availability)}</td>
                <td><span class="wf-status wf-${escapeHtml(t.verificationStatus)}">${escapeHtml(t.verificationStatus)}</span></td>
                <td><span class="wf-status wf-${escapeHtml(t.accountStatus)}">${escapeHtml(t.accountStatus)}</span></td>
                <td class="num">
                  <div class="row-wrap" style="justify-content:flex-end;">
                    <a href="technician-profile.html?id=${encodeURIComponent(t.id)}" class="btn btn-ghost btn-sm">View</a>
                    ${t.verificationStatus !== 'verified' ? `<button type="button" class="btn btn-success btn-sm" data-verify="${escapeHtml(t.id)}">Verify</button>` : ''}
                    ${t.verificationStatus !== 'rejected' ? `<button type="button" class="btn btn-outline btn-sm" data-reject="${escapeHtml(t.id)}">Reject</button>` : ''}
                    ${t.accountStatus === 'active'
                      ? `<button type="button" class="btn btn-danger btn-sm" data-suspend="${escapeHtml(t.id)}">Suspend</button>`
                      : `<button type="button" class="btn btn-primary btn-sm" data-restore="${escapeHtml(t.id)}">Restore</button>`
                    }
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    const act = async (id, updates, notifTitle, notifMsg, auditAction) => {
      try {
        await adminUpdateTechnicianStatus(id, updates);
        await createNotification({
          recipientId: id,
          senderId: user.uid,
          type: auditAction,
          title: notifTitle,
          message: notifMsg,
          link: 'technician-dashboard.html',
          relatedId: id,
        });
        await logAction(auditAction, 'technicians', id, `${auditAction} on technician ${id}`);
        showToast('Technician status updated.', 'success');
        await refreshAll();
        renderTechnicians();
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    };

    contentEl.querySelectorAll('[data-verify]').forEach((b) => b.addEventListener('click', () => {
      act(b.getAttribute('data-verify'), { verificationStatus: 'verified', verificationNotes: 'Verified by administrator.' }, 'Profile Verified', 'Congratulations! Your technician profile is now verified on Fundi Kijanjani.', 'verify_technician');
    }));
    contentEl.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', async () => {
      const reason = await promptAction({
        title: 'Reject Technician Verification',
        label: 'Reason for rejection (shown to technician)',
        placeholder: 'e.g. Please add clear skills and contact information.',
        confirmLabel: 'Reject Verification',
      });
      if (reason === null) return;
      act(b.getAttribute('data-reject'), { verificationStatus: 'rejected', verificationNotes: reason || 'Incomplete credentials.' }, 'Verification Update', `Your verification was rejected: ${reason || 'Incomplete credentials.'}`, 'reject_technician');
    }));
    contentEl.querySelectorAll('[data-suspend]').forEach((b) => b.addEventListener('click', () => {
      act(b.getAttribute('data-suspend'), { accountStatus: 'suspended', verificationStatus: 'suspended', availability: 'unavailable' }, 'Account Suspended', 'Your technician account has been suspended by an administrator.', 'suspend_technician');
    }));
    contentEl.querySelectorAll('[data-restore]').forEach((b) => b.addEventListener('click', () => {
      act(b.getAttribute('data-restore'), { accountStatus: 'active', verificationStatus: 'pending' }, 'Account Restored', 'Your account has been restored and is pending verification.', 'restore_technician');
    }));
  }

  function renderCustomers() {
    if (!customers.length) {
      contentEl.innerHTML = `<div class="empty-state"><h3>No customers registered yet</h3><p>Customer accounts will appear here as users sign up.</p></div>`;
      return;
    }
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Region</th><th>Status</th><th>Joined</th></tr></thead>
          <tbody>
            ${customers.map((c) => `
              <tr>
                <td><strong>${escapeHtml(c.fullName)}</strong></td>
                <td class="mono">${escapeHtml(c.phone || '—')}</td>
                <td>${escapeHtml(c.email || '—')}</td>
                <td>${escapeHtml(c.region || '—')}</td>
                <td><span class="wf-status wf-${escapeHtml(c.accountStatus)}">${escapeHtml(c.accountStatus)}</span></td>
                <td>${escapeHtml(formatDateTime(c.createdAt))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderCategories() {
    contentEl.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2>Device Categories (${categories.length})</h2>
          <div class="row-wrap">
            <button type="button" class="btn btn-outline btn-sm" id="cat-seed-btn">Seed 13 Official Categories</button>
            <button type="button" class="btn btn-primary btn-sm" id="cat-add-btn">Add Category</button>
          </div>
        </div>
        <div class="table-wrap" style="border:none;">
          <table class="data-table">
            <thead><tr><th>Order</th><th>Name</th><th>Swahili</th><th>Slug</th><th>Status</th><th class="num">Actions</th></tr></thead>
            <tbody>
              ${categories.map((c) => `
                <tr>
                  <td class="mono">${c.sortOrder}</td>
                  <td><strong>${escapeHtml(c.name)}</strong></td>
                  <td>${escapeHtml(c.nameSw || '—')}</td>
                  <td class="mono">${escapeHtml(c.slug)}</td>
                  <td><span class="wf-status ${c.active ? 'wf-active' : 'wf-hidden'}">${c.active ? 'Active' : 'Hidden'}</span></td>
                  <td class="num">
                    <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${escapeHtml(c.id)}">Edit</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-del-cat="${escapeHtml(c.id)}">${icon('trash', 15)}</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    document.getElementById('cat-seed-btn')?.addEventListener('click', async () => {
      await seedDefaultCategories();
      await logAction('seed_categories', 'categories', 'all', 'Seeded default categories.');
      showToast('13 official categories seeded.', 'success');
      await refreshAll();
      renderCategories();
    });
    document.getElementById('cat-add-btn')?.addEventListener('click', () => openCategoryModal());
    contentEl.querySelectorAll('[data-edit-cat]').forEach((b) => {
      b.addEventListener('click', () => openCategoryModal(categories.find((x) => x.id === b.getAttribute('data-edit-cat'))));
    });
    contentEl.querySelectorAll('[data-del-cat]').forEach((b) => {
      b.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete Category',
          message: 'Delete this device category from the marketplace?',
          confirmLabel: 'Delete Category',
          danger: true,
        });
        if (!ok) return;
        await deleteCategory(b.getAttribute('data-del-cat'));
        showToast('Category deleted.', 'success');
        await refreshAll();
        renderCategories();
      });
    });
  }

  function openCategoryModal(cat = null) {
    const { body, close } = openModal({
      title: cat ? 'Edit Category' : 'Add Category',
      contentHtml: `
        <form id="cat-form" class="stack-4">
          <div class="field"><label for="cf-name">Category Name</label><input id="cf-name" class="input" required value="${escapeHtml(cat?.name || '')}" /></div>
          <div class="field"><label for="cf-sw">Swahili Name</label><input id="cf-sw" class="input" value="${escapeHtml(cat?.nameSw || '')}" /></div>
          <div class="form-grid-2">
            <div class="field"><label for="cf-slug">Slug (lowercase, hyphens)</label><input id="cf-slug" class="input mono" required ${cat ? 'readonly' : ''} value="${escapeHtml(cat?.slug || '')}" placeholder="smart-home-repair" /></div>
            <div class="field"><label for="cf-order">Sort Order</label><input id="cf-order" type="number" class="input mono" value="${cat?.sortOrder ?? categories.length + 1}" /></div>
          </div>
          <div class="field"><label for="cf-desc">Description</label><textarea id="cf-desc" class="textarea" maxlength="300">${escapeHtml(cat?.description || '')}</textarea></div>
          <label class="check-item"><input type="checkbox" id="cf-active" ${cat?.active !== false ? 'checked' : ''} /> Active</label>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="cf-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Category</button>
          </div>
        </form>
      `,
    });
    body.querySelector('#cf-cancel')?.addEventListener('click', close);
    body.querySelector('#cat-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const slug = body.querySelector('#cf-slug').value.trim().toLowerCase();
      if (!isValidSlug(slug)) {
        showToast('Slug must use lowercase letters, numbers, and hyphens only.', 'error');
        return;
      }
      await saveCategory(cat?.id || null, {
        name: body.querySelector('#cf-name').value.trim(),
        nameSw: body.querySelector('#cf-sw').value.trim(),
        slug,
        icon: cat?.icon || 'wrench',
        sortOrder: Number(body.querySelector('#cf-order').value) || 1,
        description: body.querySelector('#cf-desc').value.trim(),
        active: body.querySelector('#cf-active').checked,
      });
      await logAction('save_category', 'categories', slug, `Saved category ${slug}`);
      showToast('Category saved.', 'success');
      close();
      await refreshAll();
      renderCategories();
    });
  }

  function renderRequests() {
    if (!requests.length) {
      contentEl.innerHTML = `<div class="empty-state"><h3>No service requests yet</h3><p>Platform service requests will appear here.</p></div>`;
      return;
    }
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Ref</th><th>Device</th><th>Customer</th><th>Technician</th><th>Status</th><th>Date</th><th class="num">Action</th></tr></thead>
          <tbody>
            ${requests.map((r) => `
              <tr>
                <td class="mono"><strong>${escapeHtml(r.referenceCode)}</strong></td>
                <td>${escapeHtml(r.deviceType)}</td>
                <td>${escapeHtml(r.customerName)}</td>
                <td>${escapeHtml(r.technicianName)}</td>
                <td>${renderRequestStatusBadge(r.status)}</td>
                <td>${escapeHtml(formatDateTime(r.createdAt))}</td>
                <td class="num"><button type="button" class="btn btn-outline btn-sm" data-open-req="${escapeHtml(r.id)}">Manage</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    contentEl.querySelectorAll('[data-open-req]').forEach((b) => {
      b.addEventListener('click', () => {
        const req = requests.find((x) => x.id === b.getAttribute('data-open-req'));
        if (req) openRequestDetailModal(req, { user, profile, role: 'admin', onUpdated: async () => { await refreshAll(); renderRequests(); } });
      });
    });
  }

  function renderReviews() {
    if (!reviews.length) {
      contentEl.innerHTML = `<div class="empty-state"><h3>No reviews yet</h3><p>Submitted reviews will appear here for moderation.</p></div>`;
      return;
    }
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Customer</th><th>Rating</th><th>Comment</th><th>Status</th><th class="num">Moderate</th></tr></thead>
          <tbody>
            ${reviews.map((r) => `
              <tr>
                <td><strong>${escapeHtml(r.customerName)}</strong></td>
                <td><span class="stars">${formatStars(r.rating)}</span></td>
                <td>${escapeHtml(r.comment.slice(0, 120))}</td>
                <td><span class="wf-status wf-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span></td>
                <td class="num">
                  <div class="row-wrap" style="justify-content:flex-end;">
                    <button type="button" class="btn btn-success btn-sm" data-mod-rev="${escapeHtml(r.id)}" data-st="published">Publish</button>
                    <button type="button" class="btn btn-outline btn-sm" data-mod-rev="${escapeHtml(r.id)}" data-st="hidden">Hide</button>
                    <button type="button" class="btn btn-danger btn-sm" data-mod-rev="${escapeHtml(r.id)}" data-st="removed">Remove</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    contentEl.querySelectorAll('[data-mod-rev]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.getAttribute('data-mod-rev');
        const st = b.getAttribute('data-st');
        await moderateReview(id, st);
        await logAction('moderate_review', 'reviews', id, `Changed review ${id} status to ${st}`);
        showToast(`Review marked ${st}.`, 'success');
        await refreshAll();
        renderReviews();
      });
    });
  }

  function renderReports() {
    if (!reports.length) {
      contentEl.innerHTML = `<div class="empty-state"><h3>No open complaints or reports</h3><p>Reports filed against reviews or profiles will appear here.</p></div>`;
      return;
    }
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Type</th><th>Target</th><th>Reason</th><th>Status</th><th>Date</th><th class="num">Resolve</th></tr></thead>
          <tbody>
            ${reports.map((r) => `
              <tr>
                <td>${escapeHtml(r.targetType)}</td>
                <td class="mono">${escapeHtml(r.targetId)}</td>
                <td><strong>${escapeHtml(r.reason)}</strong><div class="text-xs text-muted">${escapeHtml(r.details || '')}</div></td>
                <td><span class="wf-status wf-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span></td>
                <td>${escapeHtml(formatDateTime(r.createdAt))}</td>
                <td class="num">
                  <div class="row-wrap" style="justify-content:flex-end;">
                    <button type="button" class="btn btn-success btn-sm" data-rep="${escapeHtml(r.id)}" data-st="resolved">Resolve</button>
                    <button type="button" class="btn btn-outline btn-sm" data-rep="${escapeHtml(r.id)}" data-st="dismissed">Dismiss</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    contentEl.querySelectorAll('[data-rep]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.getAttribute('data-rep');
        const st = b.getAttribute('data-st');
        const notes = await promptAction({
          title: `Mark Report ${st}`,
          label: 'Resolution notes (optional)',
          placeholder: 'Summary of action taken...',
          confirmLabel: 'Save Resolution',
        });
        if (notes === null) return;
        await updateReportAdmin(id, st, notes);
        await logAction('update_report', 'reports', id, `Marked report ${id} as ${st}`);
        showToast(`Report ${st}.`, 'success');
        await refreshAll();
        renderReports();
      });
    });
  }

  function renderSettings() {
    contentEl.innerHTML = `
      <form id="ps-form" class="card stack-4">
        <div class="card-header"><h2>Platform Settings</h2></div>
        <div class="form-grid-2">
          <div class="field"><label for="ps-phone">Support Phone</label><input id="ps-phone" class="input mono" value="${escapeHtml(settings.supportPhone || '')}" /></div>
          <div class="field"><label for="ps-email">Support Email</label><input id="ps-email" type="email" class="input" value="${escapeHtml(settings.supportEmail || '')}" /></div>
        </div>
        <div class="field"><label for="ps-hours">Support Hours</label><input id="ps-hours" class="input" value="${escapeHtml(settings.supportHours || '')}" /></div>
        <label class="check-item"><input type="checkbox" id="ps-reg" ${settings.allowNewRegistrations !== false ? 'checked' : ''} /> Allow new customer & technician registrations</label>
        <label class="check-item"><input type="checkbox" id="ps-maint" ${settings.maintenanceMode ? 'checked' : ''} /> Maintenance mode banner</label>
        <button type="submit" class="btn btn-primary">Save Settings</button>
      </form>
    `;
    document.getElementById('ps-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await savePlatformSettings({
          supportPhone: document.getElementById('ps-phone').value.trim(),
          supportEmail: document.getElementById('ps-email').value.trim(),
          supportHours: document.getElementById('ps-hours').value.trim(),
          allowNewRegistrations: document.getElementById('ps-reg').checked,
          maintenanceMode: document.getElementById('ps-maint').checked,
        });
        await logAction('update_settings', 'platformSettings', 'general', 'Updated platform settings.');
        showToast('Platform settings saved.', 'success');
        await refreshAll();
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });
  }

  function renderLogs() {
    if (!logs.length) {
      contentEl.innerHTML = `<div class="empty-state"><h3>No audit logs recorded yet</h3><p>Administrative actions are permanently logged here.</p></div>`;
      return;
    }
    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Summary</th></tr></thead>
          <tbody>
            ${logs.map((l) => `
              <tr>
                <td class="mono text-xs">${escapeHtml(formatDateTime(l.createdAt))}</td>
                <td>${escapeHtml(l.actorEmail || l.actorId)}</td>
                <td class="mono">${escapeHtml(l.action)}</td>
                <td>${escapeHtml(l.summary)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.dash-nav-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    const titles = {
      overview: 'Admin Analytics',
      technicians: 'Manage Technicians',
      customers: 'Manage Customers',
      categories: 'Manage Categories',
      requests: 'All Service Requests',
      reviews: 'Review Moderation',
      reports: 'Reports & Complaints',
      settings: 'Platform Settings',
      logs: 'Immutable Audit Logs',
    };
    titleEl.textContent = titles[tab] || 'Admin Dashboard';
    if (tab === 'overview') renderOverview();
    else if (tab === 'technicians') renderTechnicians();
    else if (tab === 'customers') renderCustomers();
    else if (tab === 'categories') renderCategories();
    else if (tab === 'requests') renderRequests();
    else if (tab === 'reviews') renderReviews();
    else if (tab === 'reports') renderReports();
    else if (tab === 'settings') renderSettings();
    else if (tab === 'logs') renderLogs();
  }

  document.querySelectorAll('.dash-nav-btn').forEach((b) => b.addEventListener('click', () => renderTab(b.getAttribute('data-tab'))));
  await refreshAll();
  renderTab(activeTab);
}
