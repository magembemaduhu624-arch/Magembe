// Technician Registration controller
import { initAppShell } from '../app.js';
import { listCategories, uploadImage } from '../database.js';
import {
  waitForAuth,
  signInWithGoogle,
  signupWithEmail,
  createTechnicianRecords,
  redirectAfterAuth,
} from '../auth.js';
import { TANZANIA_REGIONS, WORKING_DAYS } from '../constants.js';
import {
  validateTechnicianForm,
  validateImageFile,
  parseOptionalPrice,
} from '../validation.js';
import { escapeHtml, parseReadableError, showToast } from '../utilities.js';

initAppShell('tech-reg');

let googleUser = null;
const errEl = document.getElementById('t-reg-error');
const showErr = (msg) => {
  errEl.textContent = msg;
  errEl.removeAttribute('hidden');
  errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

async function init() {
  const [categories, authState] = await Promise.all([listCategories(), waitForAuth()]);

  if (authState.user && authState.profile) {
    redirectAfterAuth(authState.profile, authState.isAdmin);
    return;
  }

  if (authState.user && !authState.profile) {
    applyGoogleUser(authState.user);
  }

  document.getElementById('t-region').innerHTML = '<option value="">Select region</option>' +
    TANZANIA_REGIONS.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');

  document.getElementById('t-main-cat').innerHTML = '<option value="">Select category</option>' +
    categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');

  document.getElementById('t-extra-cats').innerHTML = categories.map((c) => `
    <label class="check-item">
      <input type="checkbox" name="extraCat" value="${escapeHtml(c.id)}" />
      <span>${escapeHtml(c.name)}</span>
    </label>
  `).join('');

  document.getElementById('t-working-days').innerHTML = WORKING_DAYS.map((d) => `
    <label class="check-item" style="padding:7px 12px;">
      <input type="checkbox" name="workDay" value="${d}" ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].includes(d) ? 'checked' : ''} />
      <span>${d}</span>
    </label>
  `).join('');
}

function applyGoogleUser(user) {
  googleUser = user;
  document.getElementById('t-name').value = document.getElementById('t-name').value || user.displayName || '';
  document.getElementById('t-email').value = user.email || '';
  document.getElementById('t-email').readOnly = true;
  document.getElementById('t-password-row').setAttribute('hidden', '');
  document.getElementById('tech-google-btn').setAttribute('hidden', '');
  showToast('Identity verified with Google. Complete the remaining fields to publish your technician profile.', 'info');
}

document.getElementById('tech-google-btn')?.addEventListener('click', async () => {
  try {
    const { user, profile, isAdmin } = await signInWithGoogle();
    if (profile) {
      redirectAfterAuth(profile, isAdmin);
      return;
    }
    applyGoogleUser(user);
  } catch (err) {
    showErr(parseReadableError(err));
  }
});

document.getElementById('tech-reg-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  errEl.setAttribute('hidden', '');

  const fullName = document.getElementById('t-name').value.trim();
  const phone = document.getElementById('t-phone').value.trim();
  const email = document.getElementById('t-email').value.trim();
  const password = document.getElementById('t-password').value;
  const confirmPassword = document.getElementById('t-confirm-password').value;
  const title = document.getElementById('t-title').value.trim();
  const mainCategory = document.getElementById('t-main-cat').value;
  const extraCats = Array.from(document.querySelectorAll('input[name="extraCat"]:checked')).map((el) => el.value);
  const categories = Array.from(new Set([mainCategory, ...extraCats])).filter(Boolean).slice(0, 13);
  const yearsExperience = Number(document.getElementById('t-exp').value);
  const skills = document.getElementById('t-skills').value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20);
  const description = document.getElementById('t-desc').value.trim();
  const country = document.getElementById('t-country').value.trim() || 'Tanzania';
  const region = document.getElementById('t-region').value;
  const district = document.getElementById('t-district').value.trim();
  const city = document.getElementById('t-city').value.trim();
  const physicalAddress = document.getElementById('t-address').value.trim();
  const startingPrice = parseOptionalPrice(document.getElementById('t-price').value);
  const currency = document.getElementById('t-currency').value;
  const pricingMethod = document.getElementById('t-pricing-method').value;
  const workingHours = document.getElementById('t-hours').value.trim();
  const workingDays = Array.from(document.querySelectorAll('input[name="workDay"]:checked')).map((el) => el.value);

  const errors = validateTechnicianForm({ fullName, title, mainCategory, phone, email, region, yearsExperience });
  if (!googleUser) {
    if (!email) errors.push('Email address is required.');
    if (!password || password.length < 6) errors.push('Password must be at least 6 characters.');
    if (password !== confirmPassword) errors.push('Passwords do not match.');
  }
  const photoInput = document.getElementById('t-photo');
  const photoFile = photoInput.files?.[0] || null;
  if (photoFile) {
    const check = validateImageFile(photoFile);
    if (!check.valid) errors.push(check.error);
  }
  if (errors.length) return showErr(errors.join(' '));

  const btn = document.getElementById('t-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Creating profile...';

  try {
    const user = googleUser || await signupWithEmail(email, password);
    let photoURL = user.photoURL && user.photoURL.startsWith('https://') ? user.photoURL : '';
    if (photoFile) {
      try {
        photoURL = await uploadImage(`technicians/${user.uid}/profile/${Date.now()}_${photoFile.name.replace(/[^a-zA-Z0-9.\-_]/g, '')}`, photoFile);
      } catch (uploadErr) {
        console.warn('Photo upload skipped:', uploadErr);
        showToast('Profile created, though the photo upload failed. You can upload it later from your dashboard.', 'warning');
      }
    }

    await createTechnicianRecords(user, {
      fullName,
      phone,
      email: email || user.email || '',
      whatsapp: '',
      photoURL,
      title,
      mainCategory,
      categories,
      yearsExperience,
      skills,
      description,
      country,
      region,
      district,
      city,
      physicalAddress,
      mapLat: null,
      mapLng: null,
      showMapLocation: false,
      startingPrice,
      currency,
      pricingMethod,
      workingHours,
      workingDays,
      serviceOptions: {
        dropOff: document.getElementById('opt-dropoff').checked,
        homeVisit: document.getElementById('opt-homevisit').checked,
        pickup: document.getElementById('opt-pickup').checked,
        delivery: document.getElementById('opt-delivery').checked,
        remote: document.getElementById('opt-remote').checked,
      },
      showPhone: document.getElementById('pref-show-phone').checked,
      showEmail: document.getElementById('pref-show-email').checked,
      showWhatsapp: false,
      phoneAvailable: document.getElementById('pref-show-phone').checked,
      whatsappAvailable: false,
      emailAvailable: document.getElementById('pref-show-email').checked,
    });

    showToast('Technician profile submitted! Your account is now Pending admin verification.', 'success');
    window.location.href = 'technician-dashboard.html';
  } catch (err) {
    showErr(parseReadableError(err));
    btn.disabled = false;
    btn.textContent = 'Create Technician Profile';
  }
});

init().catch((err) => showErr(parseReadableError(err)));
