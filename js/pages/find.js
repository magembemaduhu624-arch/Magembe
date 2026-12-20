// Find a Technician page controller
import { initAppShell } from '../app.js';
import { listCategories, listActiveTechnicians, listAllActiveServices } from '../database.js';
import { TANZANIA_REGIONS } from '../constants.js';
import { filterAndSortTechnicians } from '../search.js';
import { renderTechnicianCard, renderSkeletonCards } from '../technicians.js';
import { getParam, escapeHtml, icon } from '../utilities.js';

initAppShell('find');

let allTechs = [];
let allServices = [];
let categoryMap = {};

const els = {
  q: document.getElementById('f-query'),
  category: document.getElementById('f-category'),
  service: document.getElementById('f-service'),
  region: document.getElementById('f-region'),
  district: document.getElementById('f-district'),
  city: document.getElementById('f-city'),
  availability: document.getElementById('f-availability'),
  method: document.getElementById('f-method'),
  verified: document.getElementById('f-verified'),
  sort: document.getElementById('f-sort'),
  reset: document.getElementById('filter-reset-btn'),
  count: document.getElementById('results-count'),
  grid: document.getElementById('results-grid'),
};

els.region.innerHTML += TANZANIA_REGIONS.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');

function applyFilters() {
  const filters = {
    q: els.q.value,
    category: els.category.value,
    service: els.service.value,
    region: els.region.value,
    district: els.district.value,
    city: els.city.value,
    availability: els.availability.value,
    serviceMethod: els.method.value,
    verifiedOnly: els.verified.checked,
    sort: els.sort.value,
  };

  const results = filterAndSortTechnicians(allTechs, allServices, filters);
  els.count.textContent = `${results.length} technician${results.length === 1 ? '' : 's'} found`;

  if (!results.length) {
    els.grid.style.gridTemplateColumns = '1fr';
    els.grid.innerHTML = `
      <div class="empty-state">
        ${icon('search', 38)}
        <h3>No matching technicians</h3>
        <p>${allTechs.length ? 'Try clearing one or more filters to broaden your search.' : 'No technicians have registered yet. Are you an electronics specialist?'}</p>
        ${allTechs.length
          ? '<button type="button" class="btn btn-outline" id="empty-reset-btn">Clear Filters</button>'
          : '<a href="technician-register.html" class="btn btn-primary">Become a Technician</a>'
        }
      </div>
    `;
    document.getElementById('empty-reset-btn')?.addEventListener('click', resetFilters);
    return;
  }

  els.grid.style.gridTemplateColumns = window.innerWidth <= 640 ? '1fr' : 'repeat(2, minmax(0, 1fr))';
  els.grid.innerHTML = results.map((t) => renderTechnicianCard(t, categoryMap)).join('');
}

function resetFilters() {
  els.q.value = '';
  els.category.value = '';
  els.service.value = '';
  els.region.value = '';
  els.district.value = '';
  els.city.value = '';
  els.availability.value = '';
  els.method.value = '';
  els.verified.checked = false;
  els.sort.value = 'available';
  applyFilters();
}

[els.q, els.service, els.district, els.city].forEach((input) => {
  input.addEventListener('input', applyFilters);
});
[els.category, els.region, els.availability, els.method, els.verified, els.sort].forEach((input) => {
  input.addEventListener('change', applyFilters);
});
els.reset.addEventListener('click', resetFilters);

window.addEventListener('resize', () => {
  if (allTechs.length) applyFilters();
});

async function init() {
  els.grid.innerHTML = renderSkeletonCards(4);
  const [categories, techs, services] = await Promise.all([
    listCategories(),
    listActiveTechnicians({ max: 100 }),
    listAllActiveServices({ max: 150 }).catch(() => []),
  ]);

  categoryMap = Object.fromEntries(categories.map((c) => [c.id, c]));
  allTechs = techs;
  allServices = services;

  els.category.innerHTML = '<option value="">All Categories</option>' +
    categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');

  // Hydrate initial filters from URL query params
  const urlCat = getParam('category');
  const urlReg = getParam('region');
  const urlAvail = getParam('availability');
  const urlQ = getParam('q');
  if (urlCat) els.category.value = urlCat;
  if (urlReg) els.region.value = urlReg;
  if (urlAvail) els.availability.value = urlAvail;
  if (urlQ) els.q.value = urlQ;

  applyFilters();
}

init().catch((err) => {
  console.error(err);
  els.count.textContent = 'Error loading technicians';
  els.grid.innerHTML = `<div class="alert alert-error">${icon('alert-circle', 18)}<span>Failed to load technician directory. Please refresh.</span></div>`;
});
