// Fundi Kijanjani — Search, Filter & Sort Engine
import { SERVICE_METHODS } from './constants.js';

export function filterAndSortTechnicians(technicians, services, filters) {
  const queryText = String(filters.q || '').trim().toLowerCase();
  const category = String(filters.category || '').trim();
  const region = String(filters.region || '').trim().toLowerCase();
  const district = String(filters.district || '').trim().toLowerCase();
  const city = String(filters.city || '').trim().toLowerCase();
  const availability = String(filters.availability || '').trim();
  const serviceMethod = String(filters.serviceMethod || '').trim();
  const verifiedOnly = Boolean(filters.verifiedOnly);
  const serviceText = String(filters.service || '').trim().toLowerCase();

  // Build map of techId -> searchable service titles
  const svcTextByTech = new Map();
  for (const s of services || []) {
    const prev = svcTextByTech.get(s.technicianId) || '';
    svcTextByTech.set(s.technicianId, `${prev} ${s.title || ''} ${s.description || ''}`.toLowerCase());
  }

  let results = (technicians || []).filter((t) => {
    if (t.accountStatus !== 'active') return false;
    if (verifiedOnly && t.verificationStatus !== 'verified') return false;

    if (category) {
      const cats = Array.isArray(t.categories) ? t.categories : [];
      if (t.mainCategory !== category && !cats.includes(category)) return false;
    }
    if (region && String(t.region || '').toLowerCase() !== region) return false;
    if (district && !String(t.district || '').toLowerCase().includes(district)) return false;
    if (city && !String(t.city || '').toLowerCase().includes(city)) return false;
    if (availability && t.availability !== availability) return false;

    if (serviceMethod) {
      const methodDef = SERVICE_METHODS[serviceMethod];
      if (methodDef && !t.serviceOptions?.[methodDef.techOpt]) return false;
    }

    if (serviceText) {
      const techSvc = svcTextByTech.get(t.id) || '';
      const skillsText = (t.skills || []).join(' ').toLowerCase();
      if (!techSvc.includes(serviceText) && !skillsText.includes(serviceText) && !String(t.description || '').toLowerCase().includes(serviceText)) {
        return false;
      }
    }

    if (queryText) {
      const hay = [
        t.fullName,
        t.title,
        t.description,
        t.region,
        t.district,
        t.city,
        ...(t.skills || []),
        svcTextByTech.get(t.id) || '',
      ].join(' ').toLowerCase();
      if (!hay.includes(queryText)) return false;
    }

    return true;
  });

  const availWeight = { available: 0, busy: 1, unavailable: 2 };
  const sort = filters.sort || 'available';

  results.sort((a, b) => {
    if (sort === 'available') {
      const diff = (availWeight[a.availability] ?? 2) - (availWeight[b.availability] ?? 2);
      if (diff !== 0) return diff;
      return (b.verificationStatus === 'verified' ? 1 : 0) - (a.verificationStatus === 'verified' ? 1 : 0);
    }
    if (sort === 'highest_rated') {
      const diff = (Number(b.ratingAvg) || 0) - (Number(a.ratingAvg) || 0);
      if (diff !== 0) return diff;
      return (Number(b.reviewCount) || 0) - (Number(a.reviewCount) || 0);
    }
    if (sort === 'most_experienced') {
      return (Number(b.yearsExperience) || 0) - (Number(a.yearsExperience) || 0);
    }
    if (sort === 'recently_active') {
      const tb = b.availabilityUpdatedAt?.seconds || b.updatedAt?.seconds || 0;
      const ta = a.availabilityUpdatedAt?.seconds || a.updatedAt?.seconds || 0;
      return tb - ta;
    }
    return 0;
  });

  return results;
}
