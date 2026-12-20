// Fundi Kijanjani — Verified Reviews & Abuse Reporting
import { submitVerifiedReview, submitReport, respondToReview } from './database.js';
import { validateReviewForm } from './validation.js';
import {
  escapeHtml,
  formatStars,
  formatDate,
  openModal,
  showToast,
  parseReadableError,
  icon,
} from './utilities.js';

export function computeRatingStats(reviews = []) {
  const pub = reviews.filter((r) => r.status === 'published');
  if (!pub.length) return { avg: 0, count: 0 };
  const sum = pub.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  return { avg: sum / pub.length, count: pub.length };
}

export function renderReviewCard(review, { canReply = false, canReport = false } = {}) {
  return `
    <article class="review-card" data-review-id="${escapeHtml(review.id)}">
      <div class="row-wrap" style="justify-content:space-between;">
        <div>
          <strong>${escapeHtml(review.customerName || 'Verified Customer')}</strong>
          <span class="meta-sep"> · </span>
          <span class="text-xs text-muted">${escapeHtml(formatDate(review.createdAt))}</span>
          <span class="meta-sep"> · </span>
          <span class="text-xs" style="color:var(--status-available-fg);font-weight:600;">Verified repair</span>
        </div>
        <span class="stars" aria-label="${review.rating} out of 5 stars">${formatStars(review.rating)}</span>
      </div>
      <p class="text-sm mt-2">${escapeHtml(review.comment)}</p>
      ${review.technicianResponse ? `
        <div class="review-reply">
          <div class="text-xs font-bold mb-2">Technician Response</div>
          <p class="text-sm">${escapeHtml(review.technicianResponse)}</p>
        </div>
      ` : ''}
      <div class="row-wrap mt-2">
        ${canReply && !review.technicianResponse ? `<button type="button" class="btn btn-outline btn-sm" data-reply-review="${escapeHtml(review.id)}">Reply to Review</button>` : ''}
        ${canReport ? `<button type="button" class="btn btn-ghost btn-sm" data-report-review="${escapeHtml(review.id)}">${icon('flag', 14)} Report</button>` : ''}
      </div>
    </article>
  `;
}

export function openReviewModal({ request, user, profile, onSubmitted }) {
  let rating = 5;
  const { body, close } = openModal({
    title: `Review ${request.technicianName}`,
    contentHtml: `
      <form id="fk-review-form" class="stack-4">
        <p class="text-sm text-secondary">
          Your review is tied to completed booking <strong class="mono">${escapeHtml(request.referenceCode)}</strong>.
        </p>
        <div class="field">
          <label>Rating <span class="required">*</span></label>
          <div class="star-picker" role="radiogroup" aria-label="Star rating">
            ${[1, 2, 3, 4, 5].map((n) => `
              <button type="button" class="star-btn active" data-star="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>
            `).join('')}
          </div>
        </div>
        <div class="field">
          <label for="fk-review-comment">Your Review <span class="required">*</span></label>
          <textarea id="fk-review-comment" class="textarea" maxlength="1200" placeholder="Describe the repair quality, turnaround time, and communication..." required></textarea>
        </div>
        <div id="fk-review-error" class="alert alert-error" hidden></div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="fk-review-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Submit Verified Review</button>
        </div>
      </form>
    `,
  });

  const paintStars = (val) => {
    body.querySelectorAll('.star-btn').forEach((btn) => {
      const n = Number(btn.getAttribute('data-star'));
      btn.classList.toggle('active', n <= val);
    });
  };

  body.querySelectorAll('.star-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      rating = Number(btn.getAttribute('data-star'));
      paintStars(rating);
    });
  });

  body.querySelector('#fk-review-cancel')?.addEventListener('click', close);

  body.querySelector('#fk-review-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const comment = body.querySelector('#fk-review-comment').value.trim();
    const errEl = body.querySelector('#fk-review-error');
    const errs = validateReviewForm({ rating, comment });
    if (errs.length) {
      errEl.textContent = errs.join(' ');
      errEl.removeAttribute('hidden');
      return;
    }
    errEl.setAttribute('hidden', '');
    try {
      await submitVerifiedReview({
        requestId: request.id,
        customerId: user.uid,
        customerName: profile?.fullName || user.displayName || 'Customer',
        technicianId: request.technicianId,
        rating,
        comment,
      });
      showToast('Thank you! Your verified review has been published.', 'success');
      close();
      if (typeof onSubmitted === 'function') onSubmitted();
    } catch (err) {
      errEl.textContent = parseReadableError(err);
      errEl.removeAttribute('hidden');
    }
  });
}

export function openReplyModal(reviewId, onSaved) {
  const { body, close } = openModal({
    title: 'Reply to Customer Review',
    contentHtml: `
      <form id="fk-reply-form" class="stack-4">
        <div class="field">
          <label for="fk-reply-text">Public Response</label>
          <textarea id="fk-reply-text" class="textarea" maxlength="800" required placeholder="Thank the customer or share helpful context..."></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="fk-reply-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Post Response</button>
        </div>
      </form>
    `,
  });
  body.querySelector('#fk-reply-cancel')?.addEventListener('click', close);
  body.querySelector('#fk-reply-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await respondToReview(reviewId, body.querySelector('#fk-reply-text').value.trim());
      showToast('Response posted.', 'success');
      close();
      if (onSaved) onSaved();
    } catch (err) {
      showToast(parseReadableError(err), 'error');
    }
  });
}

export function openReportModal({ reporterId, targetType, targetId, label = 'content' }) {
  const { body, close } = openModal({
    title: `Report ${label}`,
    contentHtml: `
      <form id="fk-report-form" class="stack-4">
        <div class="field">
          <label for="fk-report-reason">Reason <span class="required">*</span></label>
          <select id="fk-report-reason" class="select" required>
            <option value="">Select a reason</option>
            <option value="Abusive or offensive content">Abusive or offensive content</option>
            <option value="Fake or fraudulent listing">Fake or fraudulent listing</option>
            <option value="Spam or misleading info">Spam or misleading info</option>
            <option value="Service complaint">Service complaint</option>
            <option value="Privacy violation">Privacy violation</option>
          </select>
        </div>
        <div class="field">
          <label for="fk-report-details">Additional Details</label>
          <textarea id="fk-report-details" class="textarea" maxlength="1500" placeholder="Help our moderators investigate..."></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="fk-report-cancel">Cancel</button>
          <button type="submit" class="btn btn-danger">Submit Report</button>
        </div>
      </form>
    `,
  });
  body.querySelector('#fk-report-cancel')?.addEventListener('click', close);
  body.querySelector('#fk-report-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const reason = body.querySelector('#fk-report-reason').value;
    const details = body.querySelector('#fk-report-details').value.trim();
    if (!reason) return;
    try {
      await submitReport({ reporterId, targetType, targetId, reason, details });
      showToast('Report submitted for administrator review.', 'success');
      close();
    } catch (err) {
      showToast(parseReadableError(err), 'error');
    }
  });
}
