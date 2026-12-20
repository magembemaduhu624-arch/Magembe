// Fundi Kijanjani — Safe DOM Utilities, Formatters, Theme & Icons

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeUrl(url, fallback = '') {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function safeInternalPath(path, fallback = 'index.html') {
  if (!path || typeof path !== 'string') return fallback;
  const trimmed = path.trim();
  if (/^[a-zA-Z0-9_\-]+\.html(\?[a-zA-Z0-9_\-=&%.+]*)?$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function getParam(name) {
  return new URLSearchParams(window.location.search).get(name) || '';
}

export function getInitials(name) {
  const parts = String(name || 'FK').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'FK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatMoney(amount, currency = 'TZS') {
  if (amount === null || amount === undefined || amount === '' || Number.isNaN(Number(amount))) {
    return 'Upon inspection';
  }
  const num = Number(amount);
  return `${currency} ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function formatDate(timestamp) {
  if (!timestamp) return '—';
  const date = typeof timestamp?.toDate === 'function'
    ? timestamp.toDate()
    : timestamp instanceof Date
      ? timestamp
      : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(timestamp) {
  if (!timestamp) return '—';
  const date = typeof timestamp?.toDate === 'function'
    ? timestamp.toDate()
    : timestamp instanceof Date
      ? timestamp
      : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  const date = typeof timestamp?.toDate === 'function'
    ? timestamp.toDate()
    : timestamp instanceof Date
      ? timestamp
      : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return formatDate(date);
}

export function formatStars(rating) {
  const rounded = Math.round(Number(rating) || 0);
  return '★'.repeat(Math.max(0, Math.min(5, rounded))) + '☆'.repeat(Math.max(0, 5 - rounded));
}

export function generateReferenceCode() {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i += 1) {
    rand += chars[arr[i] % chars.length];
  }
  return `FK-${year}-${rand}`;
}

export function generateDocId(prefix = 'id') {
  const cleanPrefix = String(prefix).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  const rand = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 16) : String(Date.now());
  return `${cleanPrefix}_${rand}`;
}

// Theme Manager (light/dark UI preference only)
export function getSavedTheme() {
  try {
    return localStorage.getItem('fk_theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', mode);
  document.documentElement.classList.toggle('dark', mode === 'dark');
  try {
    localStorage.setItem('fk_theme', mode);
  } catch {
    // ignore storage errors
  }
}

export function toggleTheme() {
  const next = getSavedTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

// Toast Notification System
function getToastContainer() {
  let el = document.getElementById('fk-toast-container');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fk-toast-container';
    el.className = 'toast-container';
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  return el;
}

export function showToast(message, type = 'info', durationMs = 4500) {
  const container = getToastContainer();
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const span = document.createElement('span');
  span.textContent = String(message || '');
  const closeBtn = document.createElement('button');
  closeBtn.className = 'toast-close';
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => toast.remove());
  toast.append(span, closeBtn);
  container.appendChild(toast);
  if (durationMs > 0) {
    setTimeout(() => toast.remove(), durationMs);
  }
}

// Reusable Modal Helper
export function openModal({ title, contentHtml, wide = false, onClose }) {
  closeModal();
  const backdrop = document.createElement('div');
  backdrop.id = 'fk-active-modal';
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.innerHTML = `
    <div class="modal-dialog ${wide ? 'wide' : ''}">
      <div class="modal-header">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="icon-btn" id="fk-modal-close" aria-label="Close modal">
          ${icon('x')}
        </button>
      </div>
      <div id="fk-modal-body">${contentHtml}</div>
    </div>
  `;
  const handleClose = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onEsc);
    if (typeof onClose === 'function') onClose();
  };
  const onEsc = (e) => {
    if (e.key === 'Escape') handleClose();
  };
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) handleClose();
  });
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(backdrop);
  backdrop.querySelector('#fk-modal-close')?.addEventListener('click', handleClose);
  return { backdrop, body: backdrop.querySelector('#fk-modal-body'), close: handleClose };
}

export function closeModal() {
  const existing = document.getElementById('fk-active-modal');
  if (existing) existing.remove();
}

export function confirmAction({ title = 'Confirm Action', message, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const { body, close } = openModal({
      title,
      contentHtml: `
        <div class="stack-4">
          <p class="text-sm text-secondary">${escapeHtml(message)}</p>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="fk-cf-cancel">Cancel</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="fk-cf-ok">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      `,
      onClose: () => finish(false),
    });
    body.querySelector('#fk-cf-cancel')?.addEventListener('click', () => { close(); finish(false); });
    body.querySelector('#fk-cf-ok')?.addEventListener('click', () => { close(); finish(true); });
  });
}

export function promptAction({ title, label, placeholder = '', confirmLabel = 'Submit', required = false, matchValue = null }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const { body, close } = openModal({
      title,
      contentHtml: `
        <form id="fk-pr-form" class="stack-4">
          <div class="field">
            <label for="fk-pr-input">${escapeHtml(label)}</label>
            <input id="fk-pr-input" type="text" class="input" placeholder="${escapeHtml(placeholder)}" ${required ? 'required' : ''} />
            <div id="fk-pr-err" class="field-error" hidden></div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="fk-pr-cancel">Cancel</button>
            <button type="submit" class="btn ${matchValue === 'DELETE' ? 'btn-danger' : 'btn-primary'}">${escapeHtml(confirmLabel)}</button>
          </div>
        </form>
      `,
      onClose: () => finish(null),
    });
    body.querySelector('#fk-pr-cancel')?.addEventListener('click', () => { close(); finish(null); });
    body.querySelector('#fk-pr-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = body.querySelector('#fk-pr-input').value.trim();
      if (matchValue && val !== matchValue) {
        const err = body.querySelector('#fk-pr-err');
        err.textContent = `Please type ${matchValue} exactly to confirm.`;
        err.removeAttribute('hidden');
        return;
      }
      close();
      finish(val);
    });
    setTimeout(() => body.querySelector('#fk-pr-input')?.focus(), 40);
  });
}

export function parseReadableError(err) {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.error) {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'You do not have permission to perform this action.';
      }
      return parsed.error;
    }
  } catch {
    // not JSON
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Please log in instead.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In now, or enable Email/Password under Firebase Console → Authentication → Sign-in method.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return raw || 'Something went wrong. Please try again.';
}

// Brand Logo SVG (Tools + Electronics motif)
export function brandLogoSvg(className = 'brand-logo-svg') {
  return `
    <svg class="${escapeHtml(className)}" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="url(#fkLogoGrad)"/>
      <path d="M12.5 27.5L22 18" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M24.2 10.6C25.8 9.9 27.7 10.2 29 11.5C30.1 12.6 30.5 14.2 30 15.6L26.8 14.4L25.4 15.8L26.6 19C25.2 19.5 23.6 19.1 22.5 18C21.2 16.7 20.9 14.8 21.6 13.2L24.2 10.6Z" fill="#7DD3FC"/>
      <path d="M12.2 12.2L27.8 27.8" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="11.5" cy="11.5" r="2.2" fill="#FFFFFF"/>
      <circle cx="28.5" cy="28.5" r="2.5" fill="#7DD3FC"/>
      <circle cx="10.5" cy="29.5" r="2" fill="#38BDF8"/>
      <defs>
        <linearGradient id="fkLogoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stop-color="#1D4ED8"/>
          <stop offset="1" stop-color="#0B1F44"/>
        </linearGradient>
      </defs>
    </svg>
  `;
}

// Inline Hero Artwork SVG (Laptop, Desktop Tower, Smartphone, Repair Gear & Wrench)
export function heroArtworkSvg() {
  return `
    <svg class="hero-artwork" viewBox="0 0 520 380" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustration of electronics repair tools with laptop, desktop tower, and smartphone">
      <circle cx="286" cy="186" r="158" fill="rgba(56,189,248,0.12)" stroke="rgba(147,197,253,0.22)" stroke-width="1.5"/>
      <circle cx="286" cy="186" r="120" fill="rgba(29,78,216,0.22)" stroke="rgba(147,197,253,0.18)" stroke-width="1"/>
      <!-- Desktop tower -->
      <rect x="330" y="64" width="112" height="218" rx="12" fill="#0B1F44" stroke="#60A5FA" stroke-opacity="0.45" stroke-width="2"/>
      <rect x="348" y="88" width="76" height="12" rx="4" fill="#1E3A8A"/>
      <rect x="348" y="112" width="76" height="12" rx="4" fill="#1E3A8A"/>
      <circle cx="386" cy="156" r="10" fill="#1D4ED8" stroke="#7DD3FC" stroke-width="2"/>
      <rect x="348" y="186" width="76" height="68" rx="6" fill="#0F2A56"/>
      <path d="M360 202H412M360 216H412M360 230H412M360 244H412" stroke="#38BDF8" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>
      <!-- Laptop -->
      <rect x="92" y="108" width="276" height="178" rx="14" fill="#0F2A56" stroke="#93C5FD" stroke-opacity="0.65" stroke-width="2.5"/>
      <rect x="108" y="124" width="244" height="146" rx="6" fill="url(#fkScreenGrad)"/>
      <!-- Crossed wrench & screwdriver inside laptop screen -->
      <g transform="translate(230 197)">
        <circle r="44" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
        <path d="M-20 20L16 -16" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M-20 -20L20 20" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>
        <circle cx="-18" cy="-18" r="7" fill="#7DD3FC"/>
        <circle cx="18" cy="18" r="7" fill="#7DD3FC"/>
        <path d="M12 -22C18 -25 25 -22 27 -16L20 -13L17 -10L20 -3C14 -1 7 -4 5 -10C3 -16 6 -20 12 -22Z" fill="#FFFFFF"/>
      </g>
      <!-- Laptop base -->
      <path d="M58 292H402L382 316H78L58 292Z" fill="#E2E8F0"/>
      <rect x="190" y="292" width="80" height="8" rx="4" fill="#94A3B8"/>
      <!-- Smartphone -->
      <rect x="332" y="168" width="102" height="176" rx="18" fill="#0B1F44" stroke="#93C5FD" stroke-opacity="0.85" stroke-width="2.5"/>
      <rect x="342" y="182" width="82" height="148" rx="10" fill="url(#fkPhoneGrad)"/>
      <rect x="369" y="173" width="28" height="4" rx="2" fill="#475569"/>
      <!-- Gear inside smartphone -->
      <g transform="translate(383 248)">
        <circle r="22" stroke="#FFFFFF" stroke-width="5" stroke-dasharray="8 6"/>
        <circle r="10" fill="#7DD3FC"/>
      </g>
      <rect x="360" y="294" width="46" height="8" rx="4" fill="rgba(255,255,255,0.65)"/>
      <rect x="368" y="309" width="30" height="6" rx="3" fill="rgba(125,211,252,0.75)"/>
      <!-- Floating circuit nodes -->
      <path d="M68 184H92M68 184V142L96 142" stroke="#7DD3FC" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>
      <circle cx="68" cy="184" r="5" fill="#7DD3FC"/>
      <circle cx="96" cy="142" r="4" fill="#38BDF8"/>
      <path d="M448 118H474V162" stroke="#7DD3FC" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round"/>
      <circle cx="474" cy="162" r="5" fill="#7DD3FC"/>
      <defs>
        <linearGradient id="fkScreenGrad" x1="108" y1="124" x2="352" y2="270" gradientUnits="userSpaceOnUse">
          <stop stop-color="#2563EB"/>
          <stop offset="1" stop-color="#1E3A8A"/>
        </linearGradient>
        <linearGradient id="fkPhoneGrad" x1="342" y1="182" x2="424" y2="330" gradientUnits="userSpaceOnUse">
          <stop stop-color="#1D4ED8"/>
          <stop offset="1" stop-color="#0F2A56"/>
        </linearGradient>
      </defs>
    </svg>
  `;
}

// Crisp Lucide-style inline SVG icon set
const ICONS = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  'message-circle': '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  tablet: '<rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
  tv: '<rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/>',
  wifi: '<path d="M5 13a10 10 0 0 1 14 0"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 20 0"/><line x1="12" x2="12.01" y1="20" y2="20"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2M9 2v2M15 20v2M9 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>',
  'hard-drive': '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  layout: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  'file-text': '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-14.07 7.07 1.41-1.41m11.32-11.32 1.41-1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  'alert-circle': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  send: '<line x1="22" x2="11" y1="2" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
};

export function icon(name, size = 18) {
  const path = ICONS[name] || ICONS.wrench;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
