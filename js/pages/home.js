// Homepage bootstrap — loads live categories, technicians, and verified reviews from Firestore
import { initAppShell } from '../app.js';
import { listCategories, listActiveTechnicians, listPublishedReviews } from '../database.js';
import { TANZANIA_REGIONS } from '../constants.js';
import { renderTechnicianCard, renderSkeletonCards } from '../technicians.js';
import { renderReviewCard } from '../reviews.js';
import { heroArtworkSvg, icon, escapeHtml } from '../utilities.js';

initAppShell('home');

document.getElementById('hero-artwork-slot').innerHTML = heroArtworkSvg();
document.getElementById('ben-icon-1').innerHTML = icon('shield', 22);
document.getElementById('ben-icon-2').innerHTML = icon('star', 22);
document.getElementById('ben-icon-3').innerHTML = icon('users', 22);
document.getElementById('ben-icon-4').innerHTML = icon('truck', 22);

const regionSelect = document.getElementById('home-region');
regionSelect.innerHTML += TANZANIA_REGIONS.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');

document.getElementById('home-search-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const params = new URLSearchParams();
  const category = document.getElementById('home-category').value;
  const region = document.getElementById('home-region').value;
  const availability = document.getElementById('home-availability').value;
  if (category) params.set('category', category);
  if (region) params.set('region', region);
  if (availability) params.set('availability', availability);
  window.location.href = `find-technician.html${params.toString() ? `?${params.toString()}` : ''}`;
});

async function loadHomepageData() {
  const catGrid = document.getElementById('home-categories-grid');
  const techGrid = document.getElementById('home-technicians-grid');
  const revWrap = document.getElementById('home-reviews-container');
  const catSelect = document.getElementById('home-category');

  techGrid.innerHTML = renderSkeletonCards(3);

  const [categories, technicians, reviews] = await Promise.all([
    listCategories(),
    listActiveTechnicians({ max: 6 }),
    listPublishedReviews({ max: 6 }).catch(() => []),
  ]);

  const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c]));

  catSelect.innerHTML = '<option value="">All Categories</option>' +
    categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');

  catGrid.innerHTML = categories.map((c) => `
    <a href="find-technician.html?category=${encodeURIComponent(c.id)}" class="category-card">
      <div class="category-icon">${icon(c.icon || 'wrench', 22)}</div>
      <h3>${escapeHtml(c.name)}</h3>
      <p class="category-meta">${escapeHtml(c.nameSw || c.description || '')}</p>
    </a>
  `).join('');

  if (!technicians.length) {
    techGrid.style.gridTemplateColumns = '1fr';
    techGrid.innerHTML = `
      <div class="empty-state">
        ${icon('wrench', 38)}
        <h3>No technicians registered yet</h3>
        <p>Fundi Kijanjani only displays genuine registered technician profiles. Be among the first electronics specialists to publish your services and receive customer requests.</p>
        <a href="technician-register.html" class="btn btn-primary">Register as a Technician</a>
      </div>
    `;
  } else {
    const sorted = [...technicians].sort((a, b) => {
      const w = { available: 0, busy: 1, unavailable: 2 };
      const diff = (w[a.availability] ?? 2) - (w[b.availability] ?? 2);
      if (diff !== 0) return diff;
      return (b.verificationStatus === 'verified' ? 1 : 0) - (a.verificationStatus === 'verified' ? 1 : 0);
    });
    techGrid.innerHTML = sorted.slice(0, 6).map((t) => renderTechnicianCard(t, categoryMap)).join('');
  }

  if (!reviews.length) {
    revWrap.innerHTML = `
      <div class="empty-state">
        ${icon('star', 36)}
        <h3>Verified reviews will appear here</h3>
        <p>We never display fabricated testimonials. Once customers complete real repair requests and submit feedback, verified reviews are published here automatically.</p>
      </div>
    `;
  } else {
    revWrap.innerHTML = `
      <div class="card">
        ${reviews.slice(0, 6).map((r) => renderReviewCard(r)).join('')}
      </div>
    `;
  }
}

loadHomepageData().catch((err) => {
  console.error(err);
  document.getElementById('home-technicians-grid').innerHTML = `
    <div class="alert alert-error">${icon('alert-circle', 18)}<span>Unable to load live technicians right now. Please refresh shortly.</span></div>
  `;
});
