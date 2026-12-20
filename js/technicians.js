// Fundi Kijanjani — Technician Cards & Availability Helpers
import { AVAILABILITY_STATES, SERVICE_METHODS } from './constants.js';
import {
  escapeHtml,
  safeUrl,
  getInitials,
  formatMoney,
  formatStars,
  formatRelativeTime,
  icon,
} from './utilities.js';

export function renderAvailabilityBadge(state = 'unavailable') {
  const meta = AVAILABILITY_STATES[state] || AVAILABILITY_STATES.unavailable;
  return `
    <span class="tech-status-line ${meta.className}">
      <span class="status-dot" aria-hidden="true"></span>
      <span>${escapeHtml(meta.label)}</span>
    </span>
  `;
}

export function renderVerificationLabel(status) {
  if (status === 'verified') {
    return `<span class="verified-label" title="Verified by Fundi Kiganjani Admin">${icon('check-circle', 15)}<span>Verified</span></span>`;
  }
  if (status === 'pending') {
    return `<span class="text-xs text-muted">Pending verification</span>`;
  }
  return '';
}

export function renderServiceOptionsLine(serviceOptions = {}) {
  const labels = Object.values(SERVICE_METHODS)
    .filter((m) => serviceOptions?.[m.techOpt])
    .map((m) => m.label);
  return labels.length ? labels.join(' · ') : '';
}

export function renderTechnicianCard(tech, categoryMap = {}, ratingStats = null) {
  const name = escapeHtml(tech.fullName || 'Technician');
  const title = escapeHtml(tech.title || 'Electronics Technician');
  const catLabel = categoryMap[tech.mainCategory]?.name || tech.mainCategory || 'Electronics';
  const loc = [tech.city || tech.district, tech.region].filter(Boolean).join(', ') || tech.country || 'Tanzania';
  const exp = Number(tech.yearsExperience) || 0;
  const reviewCount = ratingStats ? ratingStats.count : (Number(tech.reviewCount) || 0);
  const ratingAvg = ratingStats ? ratingStats.avg : (Number(tech.ratingAvg) || 0);
  const updatedStr = formatRelativeTime(tech.availabilityUpdatedAt);

  const photoHtml = tech.photoURL
    ? `<img src="${escapeHtml(safeUrl(tech.photoURL))}" alt="${name}" referrerpolicy="no-referrer" />`
    : escapeHtml(getInitials(tech.fullName));

  const showPhone = Boolean(tech.contactPrefs?.showPhone && tech.publicPhone);
  const showEmail = Boolean(tech.contactPrefs?.showEmail && tech.publicEmail);
  const telHref = showPhone ? `tel:${encodeURIComponent(tech.publicPhone.replace(/[^\d+]/g, ''))}` : '';

  const contactRows = [];
  if (showPhone) {
    contactRows.push(`<div class="tech-contact-row">${icon('phone', 14)}<span class="tabular-nums">${escapeHtml(tech.publicPhone)}</span></div>`);
  }
  if (showEmail) {
    contactRows.push(`<div class="tech-contact-row">${icon('mail', 14)}<span>${escapeHtml(tech.publicEmail)}</span></div>`);
  }
  contactRows.push(`<div class="tech-contact-row">${icon('map-pin', 14)}<span>${escapeHtml(loc)}</span></div>`);

  const priceLine = tech.startingPrice !== null && tech.startingPrice !== undefined
    ? `From ${escapeHtml(formatMoney(tech.startingPrice, tech.currency || 'TZS'))}`
    : '';

  return `
    <article class="tech-card">
      <div class="tech-card-top">
        <div class="tech-avatar">${photoHtml}</div>
        <div class="tech-card-id">
          <div class="tech-card-name-row">
            <a href="technician-profile.html?id=${encodeURIComponent(tech.id)}" class="tech-card-name">${name}</a>
            ${renderVerificationLabel(tech.verificationStatus)}
          </div>
          <div class="tech-card-title">${title}</div>
          <div class="row-wrap" style="gap:8px;margin-top:4px;">
            ${renderAvailabilityBadge(tech.availability)}
            ${updatedStr ? `<span class="text-xs text-muted">Updated ${escapeHtml(updatedStr)}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="meta-line">
        <span>${escapeHtml(catLabel)}</span>
        ${exp > 0 ? `<span class="meta-sep">·</span><span>${exp} yr${exp === 1 ? '' : 's'} exp</span>` : ''}
      </div>

      <div class="rating-inline">
        ${reviewCount > 0
          ? `<span class="stars" aria-label="${ratingAvg.toFixed(1)} out of 5 stars">${formatStars(ratingAvg)}</span><strong>${ratingAvg.toFixed(1)}</strong><span class="text-muted">(${reviewCount} verified review${reviewCount === 1 ? '' : 's'})</span>`
          : `<span class="text-sm text-muted">No verified reviews yet</span>`
        }
      </div>

      <div class="tech-contact-list">
        ${contactRows.join('')}
        ${priceLine ? `<div class="tech-price-row mono">${priceLine}</div>` : ''}
      </div>

      <div class="tech-card-actions">
        <a href="technician-profile.html?id=${encodeURIComponent(tech.id)}" class="btn btn-outline btn-sm">View Profile</a>
        <a href="service-request.html?tech=${encodeURIComponent(tech.id)}" class="btn btn-primary btn-sm">Request Service</a>
        ${showPhone ? `<a href="${telHref}" class="btn btn-navy btn-sm span-2">${icon('phone', 15)} Call Technician</a>` : ''}
      </div>
    </article>
  `;
}

export function renderSkeletonCards(count = 3) {
  return Array.from({ length: count }).map(() => `
    <div class="tech-card" aria-hidden="true">
      <div class="tech-card-top">
        <div class="skeleton" style="width:68px;height:68px;border-radius:50%;flex-shrink:0;"></div>
        <div class="stack-2" style="flex:1;">
          <div class="skeleton" style="height:18px;width:70%;"></div>
          <div class="skeleton" style="height:14px;width:55%;"></div>
          <div class="skeleton" style="height:24px;width:45%;"></div>
        </div>
      </div>
      <div class="skeleton" style="height:14px;width:85%;"></div>
      <div class="skeleton" style="height:56px;width:100%;"></div>
      <div class="skeleton" style="height:36px;width:100%;"></div>
    </div>
  `).join('');
}
