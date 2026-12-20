// Fundi Kijanjani — Input Validation (Synchronized with firebase-blueprint.json)

export function clampStr(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function isValidEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim()) && String(email).length <= 160;
}

export function isValidPhone(phone) {
  const cleaned = String(phone || '').trim();
  const digits = cleaned.replace(/[^\d]/g, '');
  return digits.length >= 9 && digits.length <= 15 && cleaned.length <= 30;
}

export function isValidSlug(slug) {
  return /^[a-z0-9\-]+$/.test(String(slug || '')) && String(slug).length >= 2 && String(slug).length <= 80;
}

export function validateImageFile(file) {
  if (!file) return { valid: false, error: 'No file selected.' };
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return { valid: false, error: 'Only JPEG, PNG, or WebP images are allowed.' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { valid: false, error: 'Image must be smaller than 5 MB.' };
  }
  return { valid: true };
}

export function parseOptionalPrice(val) {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 100000000) return null;
  return Math.round(num);
}

export function validateTechnicianForm(data) {
  const errors = [];
  if (!data.fullName || data.fullName.trim().length < 2) errors.push('Full name must be at least 2 characters.');
  if (!data.title || data.title.trim().length < 2) errors.push('Professional title is required.');
  if (!data.mainCategory) errors.push('Please choose a main service category.');
  if (!isValidPhone(data.phone)) errors.push('Please enter a valid phone number (9–15 digits).');
  if (!data.region) errors.push('Please select your region.');
  if (data.email && !isValidEmail(data.email)) errors.push('Please enter a valid email address.');
  const exp = Number(data.yearsExperience);
  if (Number.isNaN(exp) || exp < 0 || exp > 60) errors.push('Years of experience must be between 0 and 60.');
  return errors;
}

export function validateServiceRequestForm(data) {
  const errors = [];
  if (!data.technicianId) errors.push('Please select a technician.');
  if (!data.categoryId) errors.push('Please select a service category.');
  if (!data.deviceType || data.deviceType.trim().length < 2) errors.push('Device type is required.');
  if (!data.problemDescription || data.problemDescription.trim().length < 10) {
    errors.push('Please describe the problem (at least 10 characters).');
  }
  if (!data.customerLocation || data.customerLocation.trim().length < 2) errors.push('Your location is required.');
  if (!isValidPhone(data.customerPhone)) errors.push('Please enter a valid contact phone number.');
  if (!data.serviceMethod) errors.push('Please choose a preferred service method.');
  return errors;
}

export function validateReviewForm({ rating, comment }) {
  const errors = [];
  const r = Number(rating);
  if (!Number.isInteger(r) || r < 1 || r > 5) errors.push('Please choose a star rating from 1 to 5.');
  if (!comment || comment.trim().length < 5) errors.push('Please write a review of at least 5 characters.');
  if (comment && comment.length > 1200) errors.push('Review must be under 1,200 characters.');
  return errors;
}
