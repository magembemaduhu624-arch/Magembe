// Fundi Kijanjani — Shared Shell (Header, Mobile Drawer, Footer, Notifications)
import { subscribeAuth, logoutUser, getDashboardUrl } from './auth.js';
import { subscribeNotifications, markNotificationRead } from './database.js';
import {
  applyTheme,
  getSavedTheme,
  toggleTheme,
  brandLogoSvg,
  icon,
  escapeHtml,
  getInitials,
  safeUrl,
  safeInternalPath,
  formatRelativeTime,
} from './utilities.js';

let notifUnsub = null;
let latestNotifications = [];

export function initAppShell(activeNav = 'home') {
  applyTheme(getSavedTheme());
  renderHeader(activeNav);
  renderFooter();

  subscribeAuth(({ user, profile, isAdmin, ready }) => {
    if (!ready) return;
    updateHeaderAuth(user, profile, isAdmin);
    if (notifUnsub) {
      notifUnsub();
      notifUnsub = null;
    }
    if (user) {
      notifUnsub = subscribeNotifications(user.uid, (items) => {
        latestNotifications = items;
        updateNotifBell(items);
      });
    } else {
      latestNotifications = [];
      updateNotifBell([]);
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.account-menu')) {
      document.getElementById('fk-account-dropdown')?.setAttribute('hidden', '');
    }
    if (!e.target.closest('.notif-menu')) {
      document.getElementById('fk-notif-dropdown')?.setAttribute('hidden', '');
    }
  });
}

function renderHeader(activeNav) {
  const host = document.getElementById('site-header-root');
  if (!host) return;

  const links = [
    { key: 'home', label: 'Home', href: 'index.html' },
    { key: 'find', label: 'Find a Technician', href: 'find-technician.html' },
    { key: 'categories', label: 'Categories', href: 'index.html#categories' },
    { key: 'how', label: 'How It Works', href: 'index.html#how-it-works' },
    { key: 'tech-reg', label: 'Become a Technician', href: 'technician-register.html' },
  ];

  host.innerHTML = `
    <header class="site-header">
      <div class="header-inner">
        <a href="index.html" class="brand-link" aria-label="Fundi Kijanjani Home">
          ${brandLogoSvg('brand-logo-svg')}
          <span>Fundi <span class="brand-accent">Kijanjani</span></span>
        </a>

        <nav class="main-nav" aria-label="Primary navigation">
          ${links.map((l) => `
            <a href="${l.href}" class="nav-link ${activeNav === l.key ? 'active' : ''}">${l.label}</a>
          `).join('')}
        </nav>

        <div class="header-actions" id="fk-header-actions">
          <a href="login.html" class="nav-link hide-mobile">Login</a>
          <a href="customer-register.html" class="btn btn-primary btn-sm hide-mobile">Register</a>
          <button type="button" class="icon-btn mobile-menu-btn" id="fk-mobile-open" aria-label="Open menu">
            ${icon('menu', 20)}
          </button>
        </div>
      </div>
    </header>

    <div class="mobile-drawer" id="fk-mobile-drawer" hidden>
      <div class="mobile-drawer-panel">
        <div class="mobile-drawer-header">
          <a href="index.html" class="brand-link">${brandLogoSvg('brand-logo-svg')}<span>Fundi <span class="brand-accent">Kijanjani</span></span></a>
          <button type="button" class="icon-btn" id="fk-mobile-close" aria-label="Close menu">${icon('x', 20)}</button>
        </div>
        ${links.map((l) => `
          <a href="${l.href}" class="mobile-nav-link ${activeNav === l.key ? 'active' : ''}">${l.label}</a>
        `).join('')}
        <div class="dropdown-divider"></div>
        <div id="fk-mobile-auth-links" class="stack-2">
          <a href="login.html" class="btn btn-outline btn-block">Login</a>
          <a href="customer-register.html" class="btn btn-primary btn-block">Register as Customer</a>
          <a href="technician-register.html" class="btn btn-navy btn-block">Register as Technician</a>
        </div>
        <div class="dropdown-divider"></div>
        <button type="button" class="mobile-nav-link" id="fk-mobile-theme-btn" style="border:none;background:none;width:100%;text-align:left;cursor:pointer;">
          ${icon(getSavedTheme() === 'dark' ? 'sun' : 'moon', 18)}
          <span>${getSavedTheme() === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </div>
    </div>
  `;

  const drawer = document.getElementById('fk-mobile-drawer');
  document.getElementById('fk-mobile-open')?.addEventListener('click', () => {
    drawer?.removeAttribute('hidden');
  });
  document.getElementById('fk-mobile-close')?.addEventListener('click', () => {
    drawer?.setAttribute('hidden', '');
  });
  drawer?.addEventListener('click', (e) => {
    if (e.target === drawer) drawer.setAttribute('hidden', '');
  });
  document.getElementById('fk-mobile-theme-btn')?.addEventListener('click', () => {
    const next = toggleTheme();
    syncThemeLabels(next);
  });
}

function updateHeaderAuth(user, profile, isAdmin) {
  const actions = document.getElementById('fk-header-actions');
  const mobileAuth = document.getElementById('fk-mobile-auth-links');
  if (!actions) return;

  if (!user) {
    actions.innerHTML = `
      <a href="login.html" class="nav-link hide-mobile">Login</a>
      <a href="customer-register.html" class="btn btn-primary btn-sm hide-mobile">Register</a>
      <button type="button" class="icon-btn mobile-menu-btn" id="fk-mobile-open" aria-label="Open menu">${icon('menu', 20)}</button>
    `;
    document.getElementById('fk-mobile-open')?.addEventListener('click', () => {
      document.getElementById('fk-mobile-drawer')?.removeAttribute('hidden');
    });
    return;
  }

  const displayName = profile?.fullName || user.displayName || user.email || 'Account';
  const dashUrl = getDashboardUrl(profile, isAdmin);
  const avatarHtml = profile?.photoURL || user.photoURL
    ? `<img src="${escapeHtml(safeUrl(profile?.photoURL || user.photoURL))}" alt="${escapeHtml(displayName)}" referrerpolicy="no-referrer" />`
    : escapeHtml(getInitials(displayName));

  actions.innerHTML = `
    <div class="account-menu notif-menu">
      <button type="button" class="icon-btn" id="fk-notif-btn" aria-label="Notifications">
        ${icon('bell', 18)}
        <span class="notif-count" id="fk-notif-badge" hidden>0</span>
      </button>
      <div class="dropdown-panel notif-panel" id="fk-notif-dropdown" hidden>
        <div class="notif-panel-header">
          <strong class="text-sm">Notifications</strong>
          <a href="${dashUrl}?tab=notifications" class="text-xs font-semibold" style="color:var(--brand-primary);">View all</a>
        </div>
        <div class="notif-panel-list" id="fk-notif-list">
          <div class="text-sm text-muted" style="padding:20px;text-align:center;">No notifications yet.</div>
        </div>
      </div>
    </div>

    <div class="account-menu hide-mobile">
      <button type="button" class="account-trigger" id="fk-account-btn" aria-expanded="false">
        <span class="account-avatar">${avatarHtml}</span>
        <span class="account-name-truncate">${escapeHtml(displayName.split(' ')[0])}</span>
      </button>
      <div class="dropdown-panel" id="fk-account-dropdown" hidden>
        <div style="padding:8px 12px;">
          <div class="text-sm font-bold">${escapeHtml(displayName)}</div>
          <div class="text-xs text-muted">${escapeHtml(isAdmin ? 'Administrator' : (profile?.role === 'technician' ? 'Technician' : 'Customer'))}</div>
        </div>
        <div class="dropdown-divider"></div>
        <a href="${dashUrl}" class="dropdown-item">${icon('layout', 16)} Dashboard</a>
        <a href="service-request.html" class="dropdown-item">${icon('calendar', 16)} Request Service</a>
        ${isAdmin ? `<a href="admin-dashboard.html" class="dropdown-item">${icon('shield', 16)} Admin Panel</a>` : ''}
        <div class="dropdown-divider"></div>
        <button type="button" class="dropdown-item danger" id="fk-logout-btn">${icon('log-out', 16)} Sign Out</button>
      </div>
    </div>

    <button type="button" class="icon-btn mobile-menu-btn" id="fk-mobile-open" aria-label="Open menu">${icon('menu', 20)}</button>
  `;

  document.getElementById('fk-mobile-open')?.addEventListener('click', () => {
    document.getElementById('fk-mobile-drawer')?.removeAttribute('hidden');
  });

  document.getElementById('fk-account-btn')?.addEventListener('click', () => {
    const panel = document.getElementById('fk-account-dropdown');
    document.getElementById('fk-notif-dropdown')?.setAttribute('hidden', '');
    panel?.toggleAttribute('hidden');
  });

  document.getElementById('fk-notif-btn')?.addEventListener('click', () => {
    const panel = document.getElementById('fk-notif-dropdown');
    document.getElementById('fk-account-dropdown')?.setAttribute('hidden', '');
    panel?.toggleAttribute('hidden');
  });

  document.getElementById('fk-logout-btn')?.addEventListener('click', () => logoutUser());

  if (mobileAuth) {
    mobileAuth.innerHTML = `
      <a href="${dashUrl}" class="btn btn-primary btn-block">Open Dashboard</a>
      <a href="service-request.html" class="btn btn-outline btn-block">Request Service</a>
      ${isAdmin ? `<a href="admin-dashboard.html" class="btn btn-navy btn-block">Admin Panel</a>` : ''}
      <button type="button" class="btn btn-outline btn-block" id="fk-mobile-logout">Sign Out</button>
    `;
    document.getElementById('fk-mobile-logout')?.addEventListener('click', () => logoutUser());
  }

  updateNotifBell(latestNotifications);
}

function updateNotifBell(items) {
  const badge = document.getElementById('fk-notif-badge');
  const listEl = document.getElementById('fk-notif-list');
  if (!badge || !listEl) return;

  const unread = items.filter((n) => !n.isRead).length;
  if (unread > 0) {
    badge.textContent = unread > 9 ? '9+' : String(unread);
    badge.removeAttribute('hidden');
  } else {
    badge.setAttribute('hidden', '');
  }

  if (!items.length) {
    listEl.innerHTML = '<div class="text-sm text-muted" style="padding:20px;text-align:center;">No notifications yet.</div>';
    return;
  }

  listEl.innerHTML = items.slice(0, 8).map((n) => {
    const href = safeInternalPath(n.link, '#');
    return `
      <a href="${href}" class="notif-item ${n.isRead ? '' : 'unread'}" data-notif-id="${escapeHtml(n.id)}">
        <div class="notif-item-title">${escapeHtml(n.title)}</div>
        <div class="notif-item-msg">${escapeHtml(n.message)}</div>
        <div class="notif-item-time">${escapeHtml(formatRelativeTime(n.createdAt))}</div>
      </a>
    `;
  }).join('');

  listEl.querySelectorAll('[data-notif-id]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-notif-id');
      if (id) markNotificationRead(id).catch(() => {});
    });
  });
}

function renderFooter() {
  const host = document.getElementById('site-footer-root');
  if (!host) return;
  const theme = getSavedTheme();

  host.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="index.html" class="footer-brand">${brandLogoSvg('brand-logo-svg')}<span>Fundi Kijanjani</span></a>
            <p class="text-sm" style="max-width:34ch;color:#94a3b8;">
              Find a Technician. Fix Your Device. With Confidence. Connecting customers across Tanzania with registered electronics repair specialists.
            </p>
          </div>
          <div>
            <h4>Marketplace</h4>
            <ul class="footer-links">
              <li><a href="find-technician.html">Find a Technician</a></li>
              <li><a href="index.html#categories">Device Categories</a></li>
              <li><a href="index.html#how-it-works">How It Works</a></li>
              <li><a href="service-request.html">Request Repair</a></li>
            </ul>
          </div>
          <div>
            <h4>Accounts</h4>
            <ul class="footer-links">
              <li><a href="technician-register.html">Become a Technician</a></li>
              <li><a href="customer-register.html">Customer Registration</a></li>
              <li><a href="login.html">Sign In</a></li>
              <li><a href="customer-dashboard.html">Customer Dashboard</a></li>
              <li><a href="technician-dashboard.html">Technician Dashboard</a></li>
            </ul>
          </div>
          <div>
            <h4>Legal & Support</h4>
            <ul class="footer-links">
              <li><a href="privacy.html">Privacy Policy</a></li>
              <li><a href="terms.html">Terms of Service</a></li>
              <li><a href="mailto:support@fundikijanjani.co.tz">support@fundikijanjani.co.tz</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} Fundi Kijanjani. All rights reserved.</span>
          <button type="button" class="theme-toggle-btn" id="fk-footer-theme-btn">
            ${icon(theme === 'dark' ? 'sun' : 'moon', 15)}
            <span>${theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>
      </div>
    </footer>
  `;

  document.getElementById('fk-footer-theme-btn')?.addEventListener('click', () => {
    const next = toggleTheme();
    syncThemeLabels(next);
  });
}

function syncThemeLabels(mode) {
  const footerBtn = document.getElementById('fk-footer-theme-btn');
  if (footerBtn) {
    footerBtn.innerHTML = `${icon(mode === 'dark' ? 'sun' : 'moon', 15)}<span>${mode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>`;
  }
  const mobileBtn = document.getElementById('fk-mobile-theme-btn');
  if (mobileBtn) {
    mobileBtn.innerHTML = `${icon(mode === 'dark' ? 'sun' : 'moon', 18)}<span>${mode === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>`;
  }
}
