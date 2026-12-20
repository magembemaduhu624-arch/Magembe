// Technician Dashboard Controller
import { initAppShell } from '../app.js';
import { requireAuth, calculateTechnicianCompletion, deleteCurrentAccount, logoutUser } from '../auth.js';
import {
  getTechnicianPublic,
  getTechnicianPrivate,
  listCategories,
  listTechnicianServices,
  listTechnicianRequests,
  listTechnicianReviews,
  updateTechnicianAvailability,
  updateTechnicianProfile,
  updateUserDoc,
  saveService,
  deleteService,
  uploadImage,
} from '../database.js';
import {
  TANZANIA_REGIONS,
  WORKING_DAYS,
  ACTIVE_REQUEST_STATUSES,
  VERIFICATION_STATES,
  SERVICE_METHODS,
  PRICING_METHODS,
} from '../constants.js';
import { openRequestDetailModal, renderRequestStatusBadge } from '../bookings.js';
import { renderReviewCard, openReplyModal, computeRatingStats } from '../reviews.js';
import { renderNotificationsPanel } from '../notifications.js';
import {
  escapeHtml,
  formatDateTime,
  formatMoney,
  formatStars,
  getParam,
  openModal,
  showToast,
  parseReadableError,
  toggleTheme,
  icon,
  confirmAction,
  promptAction,
} from '../utilities.js';
import { clampStr, parseOptionalPrice, validateImageFile } from '../validation.js';

initAppShell('');

requireAuth().then(async (authState) => {
  if (!authState) return;
  const { user, profile } = authState;
  const contentEl = document.getElementById('td-content');
  const titleEl = document.getElementById('td-page-title');

  let tech = await getTechnicianPublic(user.uid);
  if (!tech) {
    contentEl.innerHTML = `
      <div class="empty-state">
        ${icon('wrench', 38)}
        <h3>No technician profile found</h3>
        <p>Your account is not registered as a technician yet. Complete technician registration to manage services and receive repair bookings.</p>
        <a href="technician-register.html" class="btn btn-primary">Become a Technician</a>
      </div>
    `;
    return;
  }

  let privateInfo = null;
  let categories = [];
  let services = [];
  let requests = [];
  let reviews = [];
  let reqFilter = 'all';
  let activeTab = getParam('tab') || 'overview';

  document.getElementById('td-public-profile-link').href = `technician-profile.html?id=${encodeURIComponent(user.uid)}`;

  async function refreshAll() {
    [tech, privateInfo, categories, services, requests, reviews] = await Promise.all([
      getTechnicianPublic(user.uid),
      getTechnicianPrivate(user.uid).catch(() => null),
      listCategories(),
      listTechnicianServices(user.uid, { includeInactive: true }).catch(() => []),
      listTechnicianRequests(user.uid).catch(() => []),
      listTechnicianReviews(user.uid, { includeAll: true }).catch(() => []),
    ]);

    document.getElementById('td-user-name').textContent = tech.fullName;
    syncAvailabilityUI(tech.availability);

    const verMeta = VERIFICATION_STATES[tech.verificationStatus] || VERIFICATION_STATES.pending;
    document.getElementById('td-status-strip').innerHTML = `
      <span class="wf-status ${verMeta.className}">${escapeHtml(verMeta.label)}</span>
      <span class="text-xs text-muted">${escapeHtml(tech.region || 'Location unset')}</span>
    `;

    const bannerEl = document.getElementById('td-verify-banner');
    if (tech.verificationStatus === 'pending') {
      bannerEl.innerHTML = `<div class="alert alert-warning">${icon('alert-circle', 18)}<div><strong>Verification Pending:</strong> Your profile is visible in the directory, and an administrator will review your credentials before granting the Verified badge.</div></div>`;
    } else if (tech.verificationStatus === 'rejected') {
      bannerEl.innerHTML = `<div class="alert alert-error">${icon('alert-circle', 18)}<div><strong>Verification Rejected:</strong> ${escapeHtml(tech.verificationNotes || 'Please update your profile details and contact support.')}</div></div>`;
    } else if (tech.verificationStatus === 'suspended' || tech.accountStatus === 'suspended') {
      bannerEl.innerHTML = `<div class="alert alert-error">${icon('alert-circle', 18)}<div><strong>Account Suspended:</strong> Contact platform administrators for assistance.</div></div>`;
    } else {
      bannerEl.innerHTML = '';
    }

    const pendingCount = requests.filter((r) => r.status === 'pending').length;
    const activeCount = requests.filter((r) => ACTIVE_REQUEST_STATUSES.includes(r.status)).length;
    const doneCount = requests.filter((r) => r.status === 'completed').length;
    const comp = calculateTechnicianCompletion(tech);

    document.getElementById('td-cnt-incoming').textContent = String(pendingCount);
    document.getElementById('td-cnt-services').textContent = String(services.length);
    document.getElementById('td-stat-pending').textContent = String(pendingCount);
    document.getElementById('td-stat-active').textContent = String(activeCount);
    document.getElementById('td-stat-done').textContent = String(doneCount);
    document.getElementById('td-stat-complete').textContent = `${comp}%`;
  }

  function syncAvailabilityUI(state) {
    document.querySelectorAll('.avail-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-state') === state);
    });
  }

  document.querySelectorAll('.avail-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const next = btn.getAttribute('data-state');
      if (tech.accountStatus === 'suspended') {
        showToast('Suspended accounts cannot update availability.', 'error');
        return;
      }
      try {
        await updateTechnicianAvailability(user.uid, next);
        tech.availability = next;
        syncAvailabilityUI(next);
        showToast(`Availability set to ${next.toUpperCase()}.`, 'success');
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });
  });

  function renderOverview() {
    const comp = calculateTechnicianCompletion(tech);
    const stats = computeRatingStats(reviews);
    const incoming = requests.filter((r) => r.status === 'pending').slice(0, 5);
    contentEl.innerHTML = `
      <div class="stack-6">
        <div class="card stack-3">
          <div class="row-wrap" style="justify-content:space-between;">
            <h3>Profile Completion</h3>
            <strong class="mono">${comp}%</strong>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${comp}%;"></div></div>
          <p class="text-sm text-secondary">Complete your bio, photo, skills, pricing, working hours, and service options to help customers book with confidence.</p>
          <div class="row-wrap">
            <button type="button" class="btn btn-outline btn-sm" id="ov-edit-profile">Edit Profile</button>
            <button type="button" class="btn btn-primary btn-sm" id="ov-add-service">Add Service</button>
          </div>
        </div>

        <div class="card stack-3">
          <div class="card-header">
            <h3>Incoming Requests</h3>
            <button type="button" class="btn btn-ghost btn-sm" id="ov-all-req">View All</button>
          </div>
          ${incoming.length ? incoming.map((r) => `
            <div class="service-row">
              <div>
                <strong class="mono">${escapeHtml(r.referenceCode)}</strong> · ${escapeHtml(r.deviceType)}
                <div class="text-xs text-muted">${escapeHtml(r.customerName)} · ${escapeHtml(r.customerLocation)} · ${escapeHtml(formatDateTime(r.createdAt))}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-open-req="${escapeHtml(r.id)}">Review</button>
            </div>
          `).join('') : '<p class="text-sm text-muted">No pending requests right now.</p>'}
        </div>

        <div class="card">
          <h3>Rating Summary</h3>
          <div class="rating-inline mt-2">
            ${stats.count
              ? `<span class="stars">${formatStars(stats.avg)}</span><strong>${stats.avg.toFixed(1)} / 5</strong><span class="text-muted">from ${stats.count} verified review${stats.count === 1 ? '' : 's'}</span>`
              : '<span class="text-sm text-muted">No verified reviews yet.</span>'
            }
          </div>
        </div>
      </div>
    `;
    document.getElementById('ov-edit-profile')?.addEventListener('click', () => renderTab('profile'));
    document.getElementById('ov-add-service')?.addEventListener('click', () => openServiceEditor());
    document.getElementById('ov-all-req')?.addEventListener('click', () => renderTab('requests'));
    contentEl.querySelectorAll('[data-open-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const req = requests.find((x) => x.id === btn.getAttribute('data-open-req'));
        if (req) openRequestDetailModal(req, { user, profile, role: 'technician', onUpdated: async () => { await refreshAll(); renderTab(activeTab); } });
      });
    });
  }

  function renderRequests() {
    const filterTabs = [
      { key: 'all', label: `All (${requests.length})` },
      { key: 'pending', label: `Incoming (${requests.filter((r) => r.status === 'pending').length})` },
      { key: 'active', label: `Active (${requests.filter((r) => ACTIVE_REQUEST_STATUSES.includes(r.status)).length})` },
      { key: 'completed', label: `Completed (${requests.filter((r) => r.status === 'completed').length})` },
      { key: 'rejected', label: `Rejected / Cancelled (${requests.filter((r) => ['rejected', 'cancelled'].includes(r.status)).length})` },
    ];
    let list = requests;
    if (reqFilter === 'pending') list = requests.filter((r) => r.status === 'pending');
    else if (reqFilter === 'active') list = requests.filter((r) => ACTIVE_REQUEST_STATUSES.includes(r.status));
    else if (reqFilter === 'completed') list = requests.filter((r) => r.status === 'completed');
    else if (reqFilter === 'rejected') list = requests.filter((r) => ['rejected', 'cancelled'].includes(r.status));

    contentEl.innerHTML = `
      <div class="filter-tabs">
        ${filterTabs.map((t) => `<button type="button" class="tab-btn ${reqFilter === t.key ? 'active' : ''}" data-rf="${t.key}">${t.label}</button>`).join('')}
      </div>
      ${list.length ? `
        <div class="request-list">
          ${list.map((r) => `
            <article class="request-card">
              <div class="request-card-head">
                <div>
                  <div class="row-wrap">
                    <strong class="mono">${escapeHtml(r.referenceCode)}</strong>
                    ${renderRequestStatusBadge(r.status)}
                  </div>
                  <h3 class="mt-2" style="font-size:1.05rem;">${escapeHtml(r.deviceType)} ${escapeHtml(r.deviceBrand || '')} ${escapeHtml(r.deviceModel || '')}</h3>
                  <div class="meta-line mt-2">
                    <span>Customer: <strong>${escapeHtml(r.customerName)}</strong></span>
                    <span class="meta-sep">·</span>
                    <span class="mono">${escapeHtml(r.customerPhone)}</span>
                    <span class="meta-sep">·</span>
                    <span>${escapeHtml(SERVICE_METHODS[r.serviceMethod]?.label || r.serviceMethod)}</span>
                  </div>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-open-req="${escapeHtml(r.id)}">Manage & Message</button>
              </div>
              <p class="text-sm text-secondary">${escapeHtml(r.problemDescription.slice(0, 220))}</p>
            </article>
          `).join('')}
        </div>
      ` : `<div class="empty-state">${icon('calendar', 36)}<h3>No requests in this view</h3><p>Customer service requests matching this filter will show up here.</p></div>`}
    `;

    contentEl.querySelectorAll('[data-rf]').forEach((b) => {
      b.addEventListener('click', () => {
        reqFilter = b.getAttribute('data-rf');
        renderRequests();
      });
    });
    contentEl.querySelectorAll('[data-open-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const req = requests.find((x) => x.id === btn.getAttribute('data-open-req'));
        if (req) openRequestDetailModal(req, { user, profile, role: 'technician', onUpdated: async () => { await refreshAll(); renderTab(activeTab); } });
      });
    });
  }

  function renderServices() {
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    contentEl.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2>Service Catalog</h2>
          <button type="button" class="btn btn-primary btn-sm" id="add-svc-btn">${icon('plus', 15)} Add Service</button>
        </div>
        ${services.length ? `
          <div class="service-list">
            ${services.map((s) => `
              <div class="service-row">
                <div>
                  <div class="font-bold">${escapeHtml(s.title)} ${!s.active ? '<span class="text-xs text-muted">(Hidden)</span>' : ''}</div>
                  <div class="text-xs text-muted">${escapeHtml(catMap[s.categoryId]?.name || s.categoryId)} · ${escapeHtml(PRICING_METHODS[s.pricingMethod] || s.pricingMethod)}${s.estimatedDuration ? ` · ${escapeHtml(s.estimatedDuration)}` : ''}</div>
                  ${s.description ? `<p class="text-sm text-secondary mt-2">${escapeHtml(s.description)}</p>` : ''}
                </div>
                <div class="row-wrap">
                  <span class="service-price">${s.price != null ? escapeHtml(formatMoney(s.price, s.currency || 'TZS')) : 'Quote'}</span>
                  <button type="button" class="btn btn-outline btn-sm" data-edit-svc="${escapeHtml(s.id)}">Edit</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-del-svc="${escapeHtml(s.id)}" aria-label="Delete service">${icon('trash', 15)}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : '<div class="empty-state"><h3>No services listed yet</h3><p>Add specific repair services and starting prices so customers know what you offer.</p></div>'}
      </div>
    `;
    document.getElementById('add-svc-btn')?.addEventListener('click', () => openServiceEditor());
    contentEl.querySelectorAll('[data-edit-svc]').forEach((b) => {
      b.addEventListener('click', () => openServiceEditor(services.find((x) => x.id === b.getAttribute('data-edit-svc'))));
    });
    contentEl.querySelectorAll('[data-del-svc]').forEach((b) => {
      b.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete Service',
          message: 'Remove this service from your public catalog?',
          confirmLabel: 'Delete Service',
          danger: true,
        });
        if (!ok) return;
        await deleteService(b.getAttribute('data-del-svc'));
        showToast('Service removed.', 'success');
        await refreshAll();
        renderServices();
      });
    });
  }

  function openServiceEditor(svc = null) {
    const { body, close } = openModal({
      title: svc ? 'Edit Service' : 'Add Repair Service',
      contentHtml: `
        <form id="svc-form" class="stack-4">
          <div class="field">
            <label for="sv-title">Service Title <span class="required">*</span></label>
            <input id="sv-title" type="text" class="input" maxlength="120" required value="${escapeHtml(svc?.title || '')}" placeholder="e.g. Laptop Screen Replacement" />
          </div>
          <div class="field">
            <label for="sv-cat">Category <span class="required">*</span></label>
            <select id="sv-cat" class="select" required>
              ${categories.map((c) => `<option value="${escapeHtml(c.id)}" ${(svc?.categoryId || tech.mainCategory) === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-grid-3">
            <div class="field">
              <label for="sv-price">Price</label>
              <input id="sv-price" type="number" min="0" class="input mono" value="${svc?.price ?? ''}" placeholder="e.g. 50000" />
            </div>
            <div class="field">
              <label for="sv-currency">Currency</label>
              <select id="sv-currency" class="select">
                <option value="TZS" ${(svc?.currency || 'TZS') === 'TZS' ? 'selected' : ''}>TZS</option>
                <option value="USD" ${svc?.currency === 'USD' ? 'selected' : ''}>USD</option>
              </select>
            </div>
            <div class="field">
              <label for="sv-method">Pricing</label>
              <select id="sv-method" class="select">
                ${Object.entries(PRICING_METHODS).map(([k, v]) => `<option value="${k}" ${(svc?.pricingMethod || 'fixed') === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="sv-duration">Estimated Turnaround</label>
            <input id="sv-duration" type="text" class="input" maxlength="80" value="${escapeHtml(svc?.estimatedDuration || '')}" placeholder="e.g. 2–4 hours, Same day" />
          </div>
          <div class="field">
            <label for="sv-desc">Description</label>
            <textarea id="sv-desc" class="textarea" maxlength="600">${escapeHtml(svc?.description || '')}</textarea>
          </div>
          <label class="check-item"><input type="checkbox" id="sv-active" ${svc?.active !== false ? 'checked' : ''} /> Active and visible on public profile</label>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="sv-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Service</button>
          </div>
        </form>
      `,
    });
    body.querySelector('#sv-cancel')?.addEventListener('click', close);
    body.querySelector('#svc-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await saveService(svc?.id || null, {
          technicianId: user.uid,
          categoryId: body.querySelector('#sv-cat').value,
          title: body.querySelector('#sv-title').value.trim(),
          description: body.querySelector('#sv-desc').value.trim(),
          price: parseOptionalPrice(body.querySelector('#sv-price').value),
          currency: body.querySelector('#sv-currency').value,
          pricingMethod: body.querySelector('#sv-method').value,
          estimatedDuration: body.querySelector('#sv-duration').value.trim(),
          active: body.querySelector('#sv-active').checked,
        });
        showToast('Service saved.', 'success');
        close();
        await refreshAll();
        renderServices();
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });
  }

  function renderProfileEditor() {
    const priv = privateInfo || {};
    contentEl.innerHTML = `
      <form id="td-profile-form" class="card stack-6">
        <div class="card-header"><h2>Edit Public Profile & Privacy</h2></div>
        <div class="form-grid-2">
          <div class="field"><label for="ep-name">Full Name</label><input id="ep-name" type="text" class="input" required value="${escapeHtml(tech.fullName)}" /></div>
          <div class="field"><label for="ep-title">Professional Title</label><input id="ep-title" type="text" class="input" required value="${escapeHtml(tech.title)}" /></div>
          <div class="field">
            <label for="ep-main-cat">Main Category</label>
            <select id="ep-main-cat" class="select">${categories.map((c) => `<option value="${escapeHtml(c.id)}" ${tech.mainCategory === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</select>
          </div>
          <div class="field"><label for="ep-exp">Years of Experience</label><input id="ep-exp" type="number" min="0" max="60" class="input tabular-nums" value="${tech.yearsExperience || 0}" /></div>
          <div class="field"><label for="ep-photo">Update Profile Photo (max 5MB)</label><input id="ep-photo" type="file" accept="image/jpeg,image/png,image/webp" class="input" style="padding:7px;" /></div>
          <div class="field"><label for="ep-skills">Skills (comma-separated)</label><input id="ep-skills" type="text" class="input" value="${escapeHtml((tech.skills || []).join(', '))}" /></div>
        </div>
        <div class="field">
          <label>Additional Categories</label>
          <div class="checkbox-grid">
            ${categories.map((c) => `<label class="check-item"><input type="checkbox" name="epCat" value="${escapeHtml(c.id)}" ${(tech.categories || []).includes(c.id) ? 'checked' : ''} /> ${escapeHtml(c.name)}</label>`).join('')}
          </div>
        </div>
        <div class="field"><label for="ep-desc">Description</label><textarea id="ep-desc" class="textarea" maxlength="2000">${escapeHtml(tech.description || '')}</textarea></div>

        <div class="form-grid-3">
          <div class="field"><label for="ep-region">Region</label><select id="ep-region" class="select">${TANZANIA_REGIONS.map((r) => `<option value="${escapeHtml(r)}" ${tech.region === r ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select></div>
          <div class="field"><label for="ep-district">District</label><input id="ep-district" type="text" class="input" value="${escapeHtml(tech.district || '')}" /></div>
          <div class="field"><label for="ep-city">City / Area</label><input id="ep-city" type="text" class="input" value="${escapeHtml(tech.city || '')}" /></div>
        </div>
        <div class="field"><label for="ep-address">Private Physical Address (never public)</label><input id="ep-address" type="text" class="input" value="${escapeHtml(priv.physicalAddress || '')}" /></div>

        <div class="form-grid-3">
          <div class="field"><label for="ep-price">Starting Price</label><input id="ep-price" type="number" min="0" class="input mono" value="${tech.startingPrice ?? ''}" /></div>
          <div class="field"><label for="ep-currency">Currency</label><select id="ep-currency" class="select"><option value="TZS" ${tech.currency === 'TZS' ? 'selected' : ''}>TZS</option><option value="USD" ${tech.currency === 'USD' ? 'selected' : ''}>USD</option></select></div>
          <div class="field"><label for="ep-pricing">Pricing Method</label><select id="ep-pricing" class="select">${Object.entries(PRICING_METHODS).map(([k, v]) => `<option value="${k}" ${tech.pricingMethod === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label for="ep-hours">Working Hours</label><input id="ep-hours" type="text" class="input" value="${escapeHtml(tech.workingHours || '')}" /></div>
        <div class="row-wrap">${WORKING_DAYS.map((d) => `<label class="check-item" style="padding:7px 12px;"><input type="checkbox" name="epDay" value="${d}" ${(tech.workingDays || []).includes(d) ? 'checked' : ''} /> ${d}</label>`).join('')}</div>

        <div class="checkbox-grid">
          <label class="check-item"><input type="checkbox" id="ep-dropoff" ${tech.serviceOptions?.dropOff ? 'checked' : ''} /> Drop-off</label>
          <label class="check-item"><input type="checkbox" id="ep-homevisit" ${tech.serviceOptions?.homeVisit ? 'checked' : ''} /> Home Visit</label>
          <label class="check-item"><input type="checkbox" id="ep-pickup" ${tech.serviceOptions?.pickup ? 'checked' : ''} /> Pickup</label>
          <label class="check-item"><input type="checkbox" id="ep-delivery" ${tech.serviceOptions?.delivery ? 'checked' : ''} /> Delivery</label>
          <label class="check-item"><input type="checkbox" id="ep-remote" ${tech.serviceOptions?.remote ? 'checked' : ''} /> Remote Support</label>
        </div>

        <div class="form-grid-2">
          <div class="field"><label for="ep-phone">Private Phone</label><input id="ep-phone" type="tel" class="input mono" value="${escapeHtml(priv.phone || tech.publicPhone || '')}" /></div>
          <div class="field"><label for="ep-email">Private Email</label><input id="ep-email" type="email" class="input" value="${escapeHtml(priv.email || tech.publicEmail || user.email || '')}" /></div>
        </div>
        <div class="checkbox-grid">
          <label class="check-item"><input type="checkbox" id="ep-show-phone" ${tech.contactPrefs?.showPhone ? 'checked' : ''} /> Show phone publicly</label>
          <label class="check-item"><input type="checkbox" id="ep-show-email" ${tech.contactPrefs?.showEmail ? 'checked' : ''} /> Show email publicly</label>
        </div>
        <button type="submit" class="btn btn-primary btn-lg">Save Profile Changes</button>
      </form>
    `;

    document.getElementById('td-profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        let photoURL = tech.photoURL || '';
        const file = document.getElementById('ep-photo').files?.[0];
        if (file) {
          const check = validateImageFile(file);
          if (!check.valid) throw new Error(check.error);
          photoURL = await uploadImage(`technicians/${user.uid}/profile/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '')}`, file);
        }
        const phone = clampStr(document.getElementById('ep-phone').value, 30);
        const email = clampStr(document.getElementById('ep-email').value, 160);
        const showPhone = document.getElementById('ep-show-phone').checked;
        const showEmail = document.getElementById('ep-show-email').checked;
        const mainCategory = document.getElementById('ep-main-cat').value;
        const extraCats = Array.from(document.querySelectorAll('input[name="epCat"]:checked')).map((el) => el.value);

        const publicData = {
          fullName: clampStr(document.getElementById('ep-name').value, 120),
          title: clampStr(document.getElementById('ep-title').value, 120),
          photoURL,
          mainCategory,
          categories: Array.from(new Set([mainCategory, ...extraCats])).slice(0, 13),
          yearsExperience: Math.max(0, Math.min(60, Math.round(Number(document.getElementById('ep-exp').value) || 0))),
          skills: document.getElementById('ep-skills').value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20),
          description: clampStr(document.getElementById('ep-desc').value, 2000),
          region: document.getElementById('ep-region').value,
          district: clampStr(document.getElementById('ep-district').value, 80),
          city: clampStr(document.getElementById('ep-city').value, 80),
          showMapLocation: false,
          mapLat: null,
          mapLng: null,
          startingPrice: parseOptionalPrice(document.getElementById('ep-price').value),
          currency: document.getElementById('ep-currency').value,
          pricingMethod: document.getElementById('ep-pricing').value,
          workingHours: clampStr(document.getElementById('ep-hours').value, 120),
          workingDays: Array.from(document.querySelectorAll('input[name="epDay"]:checked')).map((el) => el.value),
          serviceOptions: {
            dropOff: document.getElementById('ep-dropoff').checked,
            homeVisit: document.getElementById('ep-homevisit').checked,
            pickup: document.getElementById('ep-pickup').checked,
            delivery: document.getElementById('ep-delivery').checked,
            remote: document.getElementById('ep-remote').checked,
          },
          publicPhone: showPhone ? phone : '',
          publicWhatsapp: '',
          publicEmail: showEmail ? email : '',
          contactPrefs: {
            showPhone,
            showWhatsapp: false,
            showEmail,
            phoneAvailable: showPhone,
            whatsappAvailable: false,
            emailAvailable: showEmail,
          },
        };
        publicData.profileCompletion = calculateTechnicianCompletion(publicData);

        await updateTechnicianProfile(user.uid, publicData, {
          phone,
          email,
          whatsapp: '',
          physicalAddress: clampStr(document.getElementById('ep-address').value, 300),
        });
        await updateUserDoc(user.uid, { fullName: publicData.fullName, phone, photoURL });
        showToast('Profile and privacy settings saved.', 'success');
        await refreshAll();
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });
  }

  function renderReviewsTab() {
    if (!reviews.length) {
      contentEl.innerHTML = `<div class="empty-state">${icon('star', 36)}<h3>No reviews yet</h3><p>Verified reviews from completed customer bookings will appear here.</p></div>`;
      return;
    }
    contentEl.innerHTML = `<div class="card">${reviews.map((r) => renderReviewCard(r, { canReply: true })).join('')}</div>`;
    contentEl.querySelectorAll('[data-reply-review]').forEach((b) => {
      b.addEventListener('click', () => openReplyModal(b.getAttribute('data-reply-review'), async () => { await refreshAll(); renderReviewsTab(); }));
    });
  }

  function renderSettingsTab() {
    contentEl.innerHTML = `
      <div class="card stack-4">
        <h3>Account Settings</h3>
        <p class="text-sm text-secondary">Signed in as <strong>${escapeHtml(user.email || user.uid)}</strong>.</p>
        <div class="row-wrap">
          <button type="button" class="btn btn-outline" id="td-theme-btn">Toggle Dark / Light Mode</button>
          <button type="button" class="btn btn-outline" id="td-logout-btn">Sign Out</button>
          <button type="button" class="btn btn-danger" id="td-delete-btn">Delete Technician Account</button>
        </div>
      </div>
    `;
    document.getElementById('td-theme-btn')?.addEventListener('click', () => {
      const next = toggleTheme();
      updateUserDoc(user.uid, { darkMode: next === 'dark' }).catch(() => {});
    });
    document.getElementById('td-logout-btn')?.addEventListener('click', () => logoutUser());
    document.getElementById('td-delete-btn')?.addEventListener('click', async () => {
      const conf = await promptAction({
        title: 'Delete Technician Account',
        label: 'Type DELETE to permanently delete your technician profile and account.',
        placeholder: 'DELETE',
        confirmLabel: 'Delete Account',
        required: true,
        matchValue: 'DELETE',
      });
      if (conf !== 'DELETE') return;
      try {
        await deleteCurrentAccount('technician');
        window.location.href = 'index.html';
      } catch (err) {
        showToast(parseReadableError(err), 'error');
      }
    });
  }

  async function renderTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.dash-nav-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    if (tab === 'overview') { titleEl.textContent = 'Technician Dashboard'; renderOverview(); }
    else if (tab === 'requests') { titleEl.textContent = 'Service Requests'; renderRequests(); }
    else if (tab === 'services') { titleEl.textContent = 'Service Catalog'; renderServices(); }
    else if (tab === 'profile') { titleEl.textContent = 'Profile & Privacy Settings'; renderProfileEditor(); }
    else if (tab === 'reviews') { titleEl.textContent = 'Ratings & Reviews'; renderReviewsTab(); }
    else if (tab === 'notifications') { titleEl.textContent = 'Notifications'; await renderNotificationsPanel(contentEl, user.uid); }
    else if (tab === 'settings') { titleEl.textContent = 'Account Settings'; renderSettingsTab(); }
  }

  document.querySelectorAll('.dash-nav-btn').forEach((b) => b.addEventListener('click', () => renderTab(b.getAttribute('data-tab'))));

  await refreshAll();
  await renderTab(activeTab);

  const openReqId = getParam('req');
  if (openReqId) {
    const match = requests.find((r) => r.id === openReqId);
    if (match) openRequestDetailModal(match, { user, profile, role: 'technician', onUpdated: async () => { await refreshAll(); renderTab(activeTab); } });
  }
});
