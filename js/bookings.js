// Fundi Kijanjani — Service Request Detail Modal, Timeline & Live Messaging
import {
  listRequestEvents,
  subscribeRequestMessages,
  sendRequestMessage,
  updateRequestStatus,
} from './database.js';
import { REQUEST_STATUSES, STATUS_LABEL_MAP, SERVICE_METHODS } from './constants.js';
import {
  escapeHtml,
  formatDateTime,
  formatMoney,
  safeUrl,
  openModal,
  showToast,
  parseReadableError,
  icon,
} from './utilities.js';
import { openReviewModal } from './reviews.js';

export function renderRequestStatusBadge(status) {
  const label = STATUS_LABEL_MAP[status] || status;
  return `<span class="wf-status wf-${escapeHtml(status)}">${escapeHtml(label)}</span>`;
}

export async function openRequestDetailModal(req, { user, profile, role, onUpdated }) {
  let msgUnsub = null;
  const isTerminal = ['completed', 'rejected', 'cancelled'].includes(req.status);
  const methodLabel = SERVICE_METHODS[req.serviceMethod]?.label || req.serviceMethod;
  const canTechManage = role === 'technician' && !isTerminal;
  const canAdminManage = role === 'admin';
  const canCustomerCancel = role === 'customer' && ['pending', 'accepted', 'awaiting_device', 'awaiting_customer_approval'].includes(req.status);
  const canCustomerReview = role === 'customer' && req.status === 'completed' && !req.reviewed;

  const photosHtml = Array.isArray(req.photoUrls) && req.photoUrls.length
    ? `<div class="photo-upload-preview">${req.photoUrls.map((u) => `
        <a href="${escapeHtml(safeUrl(u))}" target="_blank" rel="noopener noreferrer">
          <img src="${escapeHtml(safeUrl(u))}" alt="Device photo" class="photo-thumb" referrerpolicy="no-referrer" />
        </a>
      `).join('')}</div>`
    : '';

  const techStatusOptions = REQUEST_STATUSES
    .filter((s) => s.key !== 'cancelled' && (req.status === 'pending' || s.key !== 'pending'))
    .map((s) => `<option value="${s.key}" ${s.key === req.status ? 'selected' : ''}>${escapeHtml(s.label)}</option>`)
    .join('');

  const { body, close } = openModal({
    title: `Request ${req.referenceCode}`,
    wide: true,
    contentHtml: `
      <div class="stack-4">
        <div class="row-wrap" style="justify-content:space-between;">
          ${renderRequestStatusBadge(req.status)}
          <span class="text-xs text-muted">Submitted ${escapeHtml(formatDateTime(req.createdAt))}</span>
        </div>

        <div class="form-grid-2" style="font-size:0.9rem;">
          <div>
            <div class="text-xs text-muted font-semibold">Device</div>
            <div class="font-semibold">${escapeHtml(req.deviceType)} ${escapeHtml(req.deviceBrand || '')} ${escapeHtml(req.deviceModel || '')}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-semibold">Service Method</div>
            <div class="font-semibold">${escapeHtml(methodLabel)}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-semibold">Customer</div>
            <div>${escapeHtml(req.customerName)} · <span class="mono">${escapeHtml(req.customerPhone)}</span></div>
          </div>
          <div>
            <div class="text-xs text-muted font-semibold">Technician</div>
            <div>${escapeHtml(req.technicianName)}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-semibold">Location</div>
            <div>${escapeHtml(req.customerLocation)}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-semibold">Estimated Cost</div>
            <div class="mono font-semibold">${req.estimatedCost != null ? escapeHtml(formatMoney(req.estimatedCost)) : 'Pending quote'}</div>
          </div>
        </div>

        <div>
          <div class="text-xs text-muted font-semibold mb-2">Problem Description</div>
          <p class="text-sm">${escapeHtml(req.problemDescription)}</p>
          ${req.deviceCondition ? `<p class="text-xs text-muted mt-2">Condition: ${escapeHtml(req.deviceCondition)}</p>` : ''}
          ${req.pickupLocation ? `<p class="text-xs text-muted mt-2">Pickup location: ${escapeHtml(req.pickupLocation)}</p>` : ''}
          ${req.deliveryLocation ? `<p class="text-xs text-muted mt-2">Delivery location: ${escapeHtml(req.deliveryLocation)}</p>` : ''}
          ${photosHtml}
        </div>

        ${req.technicianNotes ? `
          <div class="alert alert-info">
            ${icon('wrench', 16)}
            <div><strong>Technician Notes:</strong> ${escapeHtml(req.technicianNotes)}</div>
          </div>
        ` : ''}

        ${(canTechManage || canAdminManage) ? `
          <form id="fk-req-update-form" class="card" style="padding:16px;background:var(--bg-subtle);">
            <h4 class="mb-2">Update Repair Progress</h4>
            <div class="form-grid-2">
              <div class="field">
                <label for="req-next-status">New Status</label>
                <select id="req-next-status" class="select">${canAdminManage ? REQUEST_STATUSES.map((s) => `<option value="${s.key}" ${s.key === req.status ? 'selected' : ''}>${escapeHtml(s.label)}</option>`).join('') : techStatusOptions}</select>
              </div>
              <div class="field">
                <label for="req-est-cost">Estimated Cost (TZS)</label>
                <input id="req-est-cost" type="number" min="0" class="input mono" value="${req.estimatedCost ?? ''}" placeholder="e.g. 45000" />
              </div>
            </div>
            <div class="field mt-3">
              <label for="req-tech-notes">Technician Notes / Timeline Update</label>
              <textarea id="req-tech-notes" class="textarea" style="min-height:74px;" placeholder="Share diagnosis or update details...">${escapeHtml(req.technicianNotes || '')}</textarea>
            </div>
            <div class="row-wrap mt-3">
              <button type="submit" class="btn btn-primary btn-sm">Save Update</button>
              ${req.status === 'pending' && role === 'technician' ? `
                <button type="button" class="btn btn-success btn-sm" id="fk-quick-accept">Accept Request</button>
                <button type="button" class="btn btn-danger btn-sm" id="fk-quick-reject">Reject</button>
              ` : ''}
            </div>
          </form>
        ` : ''}

        <div class="row-wrap">
          ${canCustomerCancel ? `<button type="button" class="btn btn-danger btn-sm" id="fk-customer-cancel">Cancel Request</button>` : ''}
          ${canCustomerReview ? `<button type="button" class="btn btn-success btn-sm" id="fk-leave-review">${icon('star', 16)} Leave Verified Review</button>` : ''}
          ${req.reviewed ? `<span class="wf-status wf-completed">Verified review submitted</span>` : ''}
        </div>

        <div>
          <h4 class="mb-2">Repair Timeline</h4>
          <div id="fk-req-timeline" class="timeline"><span class="text-xs text-muted">Loading timeline...</span></div>
        </div>

        <div>
          <h4 class="mb-2">Messages</h4>
          <div id="fk-req-messages" class="chat-box"><span class="text-xs text-muted">Loading conversation...</span></div>
          <form id="fk-req-msg-form" class="chat-compose">
            <input id="fk-req-msg-input" type="text" class="input" maxlength="1500" placeholder="Write a message..." required />
            <button type="submit" class="btn btn-primary btn-sm">${icon('send', 16)} Send</button>
          </form>
        </div>
      </div>
    `,
    onClose: () => {
      if (msgUnsub) msgUnsub();
    },
  });

  // Load events
  listRequestEvents(req.id).then((events) => {
    const el = body.querySelector('#fk-req-timeline');
    if (!el) return;
    if (!events.length) {
      el.innerHTML = '<span class="text-xs text-muted">No status events yet.</span>';
      return;
    }
    el.innerHTML = events.map((ev) => `
      <div class="timeline-item">
        <span class="timeline-dot" aria-hidden="true"></span>
        <div>
          <div class="text-sm font-semibold">${escapeHtml(STATUS_LABEL_MAP[ev.status] || ev.status)} <span class="text-xs text-muted">· ${escapeHtml(formatDateTime(ev.createdAt))}</span></div>
          ${ev.note ? `<div class="text-xs text-secondary">${escapeHtml(ev.note)}</div>` : ''}
        </div>
      </div>
    `).join('');
  }).catch(() => {});

  // Subscribe live messages
  msgUnsub = subscribeRequestMessages(req.id, (msgs) => {
    const box = body.querySelector('#fk-req-messages');
    if (!box) return;
    if (!msgs.length) {
      box.innerHTML = '<span class="text-xs text-muted">No messages yet. Start the conversation below.</span>';
      return;
    }
    box.innerHTML = msgs.map((m) => `
      <div class="chat-msg ${m.senderId === user.uid ? 'mine' : ''}">
        <div class="chat-msg-meta">${escapeHtml(m.senderName)} · ${escapeHtml(formatDateTime(m.createdAt))}</div>
        <div>${escapeHtml(m.body)}</div>
      </div>
    `).join('');
    box.scrollTop = box.scrollHeight;
  });

  // Message submit
  body.querySelector('#fk-req-msg-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = body.querySelector('#fk-req-msg-input');
    const text = input.value.trim();
    if (!text) return;
    const recipientId = role === 'customer' ? req.technicianId : req.customerId;
    try {
      await sendRequestMessage(req.id, {
        senderId: user.uid,
        senderName: profile?.fullName || user.displayName || 'User',
        senderRole: role,
        body: text,
        recipientId,
        referenceCode: req.referenceCode,
      });
      input.value = '';
    } catch (err) {
      showToast(parseReadableError(err), 'error');
    }
  });

  // Status update helper
  const doStatusUpdate = async (newStatus, noteText, notesVal, costVal) => {
    const recipientId = role === 'customer' ? req.technicianId : req.customerId;
    try {
      await updateRequestStatus({
        requestId: req.id,
        newStatus,
        actorId: user.uid,
        actorRole: role,
        recipientId,
        referenceCode: req.referenceCode,
        note: noteText,
        technicianNotes: notesVal,
        estimatedCost: costVal,
      });
      showToast(`Request updated to ${STATUS_LABEL_MAP[newStatus] || newStatus}.`, 'success');
      close();
      if (typeof onUpdated === 'function') onUpdated();
    } catch (err) {
      showToast(parseReadableError(err), 'error');
    }
  };

  body.querySelector('#fk-req-update-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextStatus = body.querySelector('#req-next-status').value;
    const costVal = body.querySelector('#req-est-cost').value.trim();
    const notesVal = body.querySelector('#req-tech-notes').value.trim();
    doStatusUpdate(nextStatus, notesVal || `Status changed to ${STATUS_LABEL_MAP[nextStatus]}.`, notesVal, costVal);
  });

  body.querySelector('#fk-quick-accept')?.addEventListener('click', () => {
    doStatusUpdate('accepted', 'Technician accepted the service request.');
  });

  body.querySelector('#fk-quick-reject')?.addEventListener('click', () => {
    doStatusUpdate('rejected', 'Technician declined this service request.');
  });

  body.querySelector('#fk-customer-cancel')?.addEventListener('click', () => {
    doStatusUpdate('cancelled', 'Customer cancelled the service request.');
  });

  body.querySelector('#fk-leave-review')?.addEventListener('click', () => {
    close();
    openReviewModal({
      request: req,
      user,
      profile,
      onSubmitted: onUpdated,
    });
  });
}
