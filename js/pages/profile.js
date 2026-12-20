// Public Technician Profile Page
import { initAppShell } from '../app.js';
import {
  getTechnicianPublic,
  listCategories,
  listTechnicianServices,
  listTechnicianReviews,
} from '../database.js';
import { waitForAuth } from '../auth.js';
import { SERVICE_METHODS, PRICING_METHODS } from '../constants.js';
import { renderAvailabilityBadge, renderVerificationLabel } from '../technicians.js';
import { renderReviewCard, computeRatingStats, openReportModal } from '../reviews.js';
import {
  getParam,
  escapeHtml,
  safeUrl,
  getInitials,
  formatMoney,
  formatStars,
  formatRelativeTime,
  icon,
  showToast,
} from '../utilities.js';

initAppShell('find');

async function loadProfile() {
  const root = document.getElementById('profile-root');
  const techId = getParam('id');
  if (!techId) {
    root.innerHTML = `
      <div class="empty-state">
        ${icon('user', 36)}
        <h3>No technician selected</h3>
        <p>Please choose a registered technician from our directory.</p>
        <a href="find-technician.html" class="btn btn-primary">Find a Technician</a>
      </div>
    `;
    return;
  }

  const [tech, categories, services, reviews, authState] = await Promise.all([
    getTechnicianPublic(techId),
    listCategories(),
    listTechnicianServices(techId).catch(() => []),
    listTechnicianReviews(techId).catch(() => []),
    waitForAuth(),
  ]);

  if (!tech || tech.accountStatus === 'suspended') {
    root.innerHTML = `
      <div class="empty-state">
        ${icon('alert-circle', 36)}
        <h3>Technician profile unavailable</h3>
        <p>This technician profile could not be found or is currently inactive.</p>
        <a href="find-technician.html" class="btn btn-primary">Browse Technicians</a>
      </div>
    `;
    return;
  }

  document.title = `${tech.fullName} — Fundi Kijanjani`;
  const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c]));
  const stats = computeRatingStats(reviews);
  const loc = [tech.city, tech.district, tech.region, tech.country || 'Tanzania'].filter(Boolean).join(', ');
  const showPhone = Boolean(tech.contactPrefs?.showPhone && tech.publicPhone);
  const showEmail = Boolean(tech.contactPrefs?.showEmail && tech.publicEmail);
  const updatedStr = formatRelativeTime(tech.availabilityUpdatedAt);

  const photoHtml = tech.photoURL
    ? `<img src="${escapeHtml(safeUrl(tech.photoURL))}" alt="${escapeHtml(tech.fullName)}" referrerpolicy="no-referrer" />`
    : escapeHtml(getInitials(tech.fullName));

  const offeredMethods = Object.values(SERVICE_METHODS).filter((m) => tech.serviceOptions?.[m.techOpt]);
  const techCats = (Array.isArray(tech.categories) && tech.categories.length ? tech.categories : [tech.mainCategory])
    .map((cid) => categoryMap[cid]?.name || cid);

  root.innerHTML = `
    <div class="mb-4">
      <a href="find-technician.html" class="text-sm font-semibold" style="color:var(--brand-primary);">&larr; Back to Find a Technician</a>
    </div>

    <div class="profile-layout" style="padding:0;">
      <div class="stack-6">
        <section class="card">
          <div class="profile-header-card">
            <div class="profile-photo-lg">${photoHtml}</div>
            <div class="stack-3">
              <div>
                <div class="row-wrap">
                  <h1 style="font-size:1.75rem;">${escapeHtml(tech.fullName)}</h1>
                  ${renderVerificationLabel(tech.verificationStatus)}
                </div>
                <p class="text-secondary mt-2" style="font-size:1rem;">${escapeHtml(tech.title)}</p>
              </div>

              <div class="row-wrap">
                ${renderAvailabilityBadge(tech.availability)}
                ${updatedStr ? `<span class="text-xs text-muted">Last updated ${escapeHtml(updatedStr)}</span>` : ''}
              </div>

              <div class="rating-inline">
                ${stats.count > 0
                  ? `<span class="stars">${formatStars(stats.avg)}</span><strong>${stats.avg.toFixed(1)} / 5</strong><span class="text-muted">(${stats.count} verified review${stats.count === 1 ? '' : 's'})</span>`
                  : '<span class="text-sm text-muted">No verified reviews yet</span>'
                }
              </div>

              <div class="meta-line">
                <span>${icon('map-pin', 14)} ${escapeHtml(loc)}</span>
                ${tech.yearsExperience ? `<span class="meta-sep">·</span><span>${tech.yearsExperience} years experience</span>` : ''}
              </div>

              <div class="row-wrap mt-2">
                <a href="service-request.html?tech=${encodeURIComponent(tech.id)}" class="btn btn-primary">${icon('calendar', 16)} Request Service</a>
                ${showPhone ? `<a href="tel:${encodeURIComponent(tech.publicPhone.replace(/[^\d+]/g, ''))}" class="btn btn-navy">${icon('phone', 16)} Call</a>` : ''}
                ${showEmail ? `<a href="mailto:${encodeURIComponent(tech.publicEmail)}" class="btn btn-outline">${icon('mail', 16)} Email</a>` : ''}
              </div>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header"><h2>About</h2></div>
          <p class="text-secondary" style="white-space:pre-line;">${escapeHtml(tech.description || 'This technician has not added a detailed biography yet.')}</p>
          <div class="mt-4">
            <div class="text-xs text-muted font-semibold mb-2">Categories</div>
            <p class="text-sm font-semibold">${escapeHtml(techCats.join(' · '))}</p>
          </div>
          ${Array.isArray(tech.skills) && tech.skills.length ? `
            <div class="mt-4">
              <div class="text-xs text-muted font-semibold mb-2">Skills & Specializations</div>
              <p class="text-sm">${escapeHtml(tech.skills.join(' · '))}</p>
            </div>
          ` : ''}
        </section>

        <section class="card">
          <div class="card-header"><h2>Services & Pricing</h2></div>
          ${services.length ? `
            <div class="service-list">
              ${services.map((s) => `
                <div class="service-row">
                  <div>
                    <div class="font-bold">${escapeHtml(s.title)}</div>
                    <div class="text-xs text-muted">${escapeHtml(categoryMap[s.categoryId]?.name || s.categoryId)}${s.estimatedDuration ? ` · ${escapeHtml(s.estimatedDuration)}` : ''}</div>
                    ${s.description ? `<p class="text-sm text-secondary mt-2">${escapeHtml(s.description)}</p>` : ''}
                  </div>
                  <div class="service-price">
                    ${s.price != null ? escapeHtml(formatMoney(s.price, s.currency || 'TZS')) : escapeHtml(PRICING_METHODS[s.pricingMethod] || 'Upon inspection')}
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <p class="text-sm text-secondary">
              ${tech.startingPrice != null
                ? `Starting price: <strong class="mono">${escapeHtml(formatMoney(tech.startingPrice, tech.currency || 'TZS'))}</strong> (${escapeHtml(PRICING_METHODS[tech.pricingMethod] || 'Inspection')}). Contact technician for an exact quote.`
                : 'No itemized price list published yet. Submit a service request for a tailored diagnosis quote.'}
            </p>
          `}
        </section>

        <section class="card">
          <div class="card-header">
            <h2>Verified Customer Reviews (${stats.count})</h2>
          </div>
          ${reviews.length
            ? reviews.map((r) => renderReviewCard(r, { canReport: Boolean(authState.user) })).join('')
            : '<p class="text-sm text-muted">No verified reviews yet. Only customers with a completed booking can review this technician.</p>'
          }
        </section>
      </div>

      <aside class="stack-4">
        <div class="card stack-3">
          <h3>Service Options</h3>
          ${offeredMethods.length
            ? `<ul class="checklist">${offeredMethods.map((m) => `<li>${icon('check-circle', 16)}<span><strong>${escapeHtml(m.label)}</strong></span></li>`).join('')}</ul>`
            : '<p class="text-sm text-muted">No delivery options specified yet. Confirm with technician when requesting.</p>'
          }
        </div>

        <div class="card stack-3">
          <h3>Working Hours</h3>
          <div class="text-sm font-semibold">${escapeHtml(tech.workingHours || 'Contact for schedule')}</div>
          ${Array.isArray(tech.workingDays) && tech.workingDays.length ? `<div class="text-xs text-muted">${escapeHtml(tech.workingDays.join(' · '))}</div>` : ''}
        </div>

        <div class="card stack-3">
          <h3>Contact Information</h3>
          ${showPhone ? `<div class="tech-contact-row">${icon('phone', 16)}<span class="mono">${escapeHtml(tech.publicPhone)}</span></div>` : ''}
          ${showEmail ? `<div class="tech-contact-row">${icon('mail', 16)}<span>${escapeHtml(tech.publicEmail)}</span></div>` : ''}
          ${(!showPhone && !showEmail) ? '<p class="text-sm text-muted">Direct contact details are hidden by technician privacy settings. Please use Request Service to connect.</p>' : ''}
          <a href="service-request.html?tech=${encodeURIComponent(tech.id)}" class="btn btn-primary btn-block mt-2">Omba Huduma / Request Service</a>
        </div>

        <div class="card stack-2">
          <h3>Service Area</h3>
          <p class="text-sm text-secondary">${icon('map-pin', 14)} ${escapeHtml(loc)}</p>
          <p class="text-xs text-muted">Private street addresses are kept confidential. Coordinate exact drop-off or pickup details inside your service request.</p>
        </div>

        <button type="button" class="btn btn-ghost btn-sm" id="report-tech-btn">${icon('flag', 14)} Report this profile</button>
      </aside>
    </div>
  `;

  root.querySelectorAll('[data-report-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!authState.user) {
        showToast('Please sign in to report a review.', 'warning');
        return;
      }
      openReportModal({
        reporterId: authState.user.uid,
        targetType: 'review',
        targetId: btn.getAttribute('data-report-review'),
        label: 'Review',
      });
    });
  });

  document.getElementById('report-tech-btn')?.addEventListener('click', () => {
    if (!authState.user) {
      showToast('Please sign in to submit a report.', 'warning');
      return;
    }
    openReportModal({
      reporterId: authState.user.uid,
      targetType: 'technician',
      targetId: tech.id,
      label: 'Technician Profile',
    });
  });
}

loadProfile().catch((err) => {
  console.error(err);
  document.getElementById('profile-root').innerHTML = `<div class="alert alert-error">${icon('alert-circle', 18)}<span>Could not load technician profile.</span></div>`;
});
