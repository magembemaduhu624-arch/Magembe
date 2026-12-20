// Service Request submission controller
import { initAppShell } from '../app.js';
import {
  listActiveTechnicians,
  listCategories,
  createServiceRequest,
  getPlatformSettings,
  uploadImage,
} from '../database.js';
import { waitForAuth } from '../auth.js';
import { SERVICE_METHODS } from '../constants.js';
import { validateServiceRequestForm, validateImageFile } from '../validation.js';
import {
  getParam,
  escapeHtml,
  generateDocId,
  parseReadableError,
  showToast,
  icon,
} from '../utilities.js';

initAppShell('');

document.getElementById('req-banner-icon').innerHTML = icon('calendar', 28);
document.getElementById('sr-benefits-list').innerHTML = [
  'Direct booking with registered technicians',
  'Unique tracking reference generated instantly',
  'Clear pickup & delivery options before booking',
  'Live status timeline & secure messaging',
].map((b) => `<li>${icon('check-circle', 16)}<span>${escapeHtml(b)}</span></li>`).join('');

let techs = [];
let currentAuth = { user: null, profile: null };
const techSel = document.getElementById('sr-tech');
const catSel = document.getElementById('sr-category');
const methodSel = document.getElementById('sr-method');
const summaryEl = document.getElementById('sr-tech-summary');
const pickupFields = document.getElementById('sr-pickup-fields');
const errEl = document.getElementById('sr-error');

function showErr(msg) {
  errEl.textContent = msg;
  errEl.removeAttribute('hidden');
  errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function syncTechnicianOptions() {
  const selectedId = techSel.value;
  const tech = techs.find((t) => t.id === selectedId);
  if (!tech) {
    summaryEl.setAttribute('hidden', '');
    methodSel.innerHTML = '<option value="">Select a technician first</option>';
    pickupFields.setAttribute('hidden', '');
    return;
  }

  const offered = Object.values(SERVICE_METHODS).filter((m) => tech.serviceOptions?.[m.techOpt]);
  summaryEl.innerHTML = `
    ${icon('user', 16)}
    <div>
      <strong>${escapeHtml(tech.fullName)}</strong> — ${escapeHtml(tech.title)} (${escapeHtml(tech.availability || 'unavailable')}).
      ${tech.region ? `Location: ${escapeHtml([tech.city || tech.district, tech.region].filter(Boolean).join(', '))}.` : ''}
    </div>
  `;
  summaryEl.removeAttribute('hidden');

  if (!offered.length) {
    methodSel.innerHTML = '<option value="drop_off">Customer Drop-off (confirm with technician)</option>';
  } else {
    methodSel.innerHTML = offered.map((m) => `<option value="${m.key}">${escapeHtml(m.label)} — ${escapeHtml(m.description)}</option>`).join('');
  }

  if (tech.mainCategory && !catSel.value) {
    catSel.value = tech.mainCategory;
  }
  syncPickupVisibility();
}

function syncPickupVisibility() {
  const m = methodSel.value;
  if (m === 'pickup' || m === 'delivery') {
    pickupFields.removeAttribute('hidden');
  } else {
    pickupFields.setAttribute('hidden', '');
  }
}

techSel.addEventListener('change', syncTechnicianOptions);
methodSel.addEventListener('change', syncPickupVisibility);

document.getElementById('sr-photos')?.addEventListener('change', (e) => {
  const preview = document.getElementById('sr-photo-preview');
  preview.innerHTML = '';
  const files = Array.from(e.target.files || []).slice(0, 5);
  for (const file of files) {
    const check = validateImageFile(file);
    if (!check.valid) {
      showToast(check.error, 'warning');
      continue;
    }
    const img = document.createElement('img');
    img.className = 'photo-thumb';
    img.alt = file.name;
    img.src = URL.createObjectURL(file);
    preview.appendChild(img);
  }
});

async function init() {
  const [techList, categories, authState, settings] = await Promise.all([
    listActiveTechnicians({ max: 100 }),
    listCategories(),
    waitForAuth(),
    getPlatformSettings(),
  ]);

  techs = techList;
  currentAuth = authState;

  if (settings.supportPhone || settings.supportEmail) {
    const supportEl = document.getElementById('sr-support-text');
    supportEl.innerHTML = `${escapeHtml(settings.supportHours || 'Support available')}<br/>${settings.supportPhone ? `<strong class="mono">${escapeHtml(settings.supportPhone)}</strong><br/>` : ''}${escapeHtml(settings.supportEmail || '')}`;
  }

  if (!authState.user) {
    document.getElementById('req-auth-warning').removeAttribute('hidden');
  } else if (authState.profile?.phone) {
    document.getElementById('sr-phone').value = authState.profile.phone;
  }

  catSel.innerHTML = '<option value="">Select category</option>' +
    categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');

  if (!techs.length) {
    techSel.innerHTML = '<option value="">No registered technicians available yet</option>';
    document.getElementById('sr-submit-btn').disabled = true;
    return;
  }

  techSel.innerHTML = '<option value="">Select a technician</option>' +
    techs.map((t) => {
      const loc = t.region ? ` — ${t.region}` : '';
      return `<option value="${escapeHtml(t.id)}">${escapeHtml(t.fullName)} (${escapeHtml(t.title)}${escapeHtml(loc)})</option>`;
    }).join('');

  const preTech = getParam('tech');
  if (preTech && techs.some((t) => t.id === preTech)) {
    techSel.value = preTech;
    syncTechnicianOptions();
  }
}

document.getElementById('service-request-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  errEl.setAttribute('hidden', '');

  if (!currentAuth.user) {
    const next = encodeURIComponent(`service-request.html${window.location.search}`);
    window.location.href = `login.html?next=${next}`;
    return;
  }

  const tech = techs.find((t) => t.id === techSel.value);
  if (tech && tech.id === currentAuth.user.uid) {
    return showErr('You cannot submit a service request to your own technician account.');
  }

  const payload = {
    technicianId: techSel.value,
    technicianName: tech?.fullName || '',
    categoryId: catSel.value,
    deviceType: document.getElementById('sr-device-type').value.trim(),
    deviceBrand: document.getElementById('sr-brand').value.trim(),
    deviceModel: document.getElementById('sr-model').value.trim(),
    problemDescription: document.getElementById('sr-problem').value.trim(),
    deviceCondition: document.getElementById('sr-condition').value.trim(),
    serviceMethod: methodSel.value,
    preferredDate: document.getElementById('sr-date').value,
    customerLocation: document.getElementById('sr-location').value.trim(),
    pickupLocation: document.getElementById('sr-pickup').value.trim(),
    deliveryLocation: document.getElementById('sr-delivery').value.trim(),
    customerPhone: document.getElementById('sr-phone').value.trim(),
  };

  const errors = validateServiceRequestForm(payload);
  if (errors.length) return showErr(errors.join(' '));

  const btn = document.getElementById('sr-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Submitting request...';

  try {
    const requestId = generateDocId('req');
    const files = Array.from(document.getElementById('sr-photos').files || []).slice(0, 5);
    const photoUrls = [];
    for (const f of files) {
      const check = validateImageFile(f);
      if (!check.valid) continue;
      try {
        const url = await uploadImage(`requests/${currentAuth.user.uid}/${requestId}/${Date.now()}_${f.name.replace(/[^a-zA-Z0-9.\-_]/g, '')}`, f);
        photoUrls.push(url);
      } catch (uploadErr) {
        console.warn('Request photo upload failed:', uploadErr);
      }
    }

    const result = await createServiceRequest({
      ...payload,
      requestId,
      photoUrls,
      customerId: currentAuth.user.uid,
      customerName: currentAuth.profile?.fullName || currentAuth.user.displayName || 'Customer',
    });

    showToast(`Request ${result.referenceCode} submitted! The technician has been notified.`, 'success');
    const dest = currentAuth.profile?.role === 'technician' ? 'customer-dashboard.html' : 'customer-dashboard.html';
    window.location.href = `${dest}?tab=requests&req=${encodeURIComponent(result.id)}`;
  } catch (err) {
    showErr(parseReadableError(err));
    btn.disabled = false;
    btn.textContent = 'Tuma Ombi / Submit Service Request';
  }
});

init().catch((err) => showErr(parseReadableError(err)));
