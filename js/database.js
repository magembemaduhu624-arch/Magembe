// Fundi Kijanjani — Firestore Data Access Layer
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  onSnapshot,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, handleFirestoreError, OperationType } from './firebase-config.js';
import { DEFAULT_CATEGORIES } from './constants.js';
import { generateDocId, generateReferenceCode } from './utilities.js';
import { clampStr } from './validation.js';

// ---------- Storage Uploads ----------
export async function uploadImage(path, file) {
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// ---------- Categories ----------
export async function listCategories({ includeInactive = false } = {}) {
  try {
    const q = query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return includeInactive ? [] : DEFAULT_CATEGORIES;
    }
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return includeInactive ? items : items.filter((c) => c.active !== false);
  } catch (err) {
    // Public fallback so read-only homepage filtering still renders the 13 standard labels
    if (!includeInactive) return DEFAULT_CATEGORIES;
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }
}

export async function saveCategory(catId, payload) {
  const id = catId || clampStr(payload.slug, 80);
  const path = `categories/${id}`;
  try {
    const refDoc = doc(db, 'categories', id);
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      await updateDoc(refDoc, {
        name: clampStr(payload.name, 100),
        nameSw: clampStr(payload.nameSw || '', 100),
        slug: clampStr(payload.slug, 80),
        description: clampStr(payload.description || '', 300),
        icon: clampStr(payload.icon || 'wrench', 40),
        sortOrder: Math.max(0, Math.min(999, Number(payload.sortOrder) || 1)),
        active: Boolean(payload.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        name: clampStr(payload.name, 100),
        nameSw: clampStr(payload.nameSw || '', 100),
        slug: clampStr(payload.slug, 80),
        description: clampStr(payload.description || '', 300),
        icon: clampStr(payload.icon || 'wrench', 40),
        sortOrder: Math.max(0, Math.min(999, Number(payload.sortOrder) || 1)),
        active: payload.active !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCategory(catId) {
  try {
    await deleteDoc(doc(db, 'categories', catId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
  }
}

export async function seedDefaultCategories() {
  const batch = writeBatch(db);
  for (const cat of DEFAULT_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      nameSw: cat.nameSw,
      slug: cat.slug,
      description: cat.description,
      icon: cat.icon,
      sortOrder: cat.sortOrder,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'categories');
  }
}

// ---------- Users & Profiles ----------
export async function getUserDoc(uid) {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function updateUserDoc(uid, data) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function getCustomerDoc(uid) {
  try {
    const snap = await getDoc(doc(db, 'customers', uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `customers/${uid}`);
  }
}

export async function updateCustomerDoc(uid, data) {
  try {
    await updateDoc(doc(db, 'customers', uid), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customers/${uid}`);
  }
}

// ---------- Technicians ----------
export async function getTechnicianPublic(techId) {
  try {
    const snap = await getDoc(doc(db, 'technicians', techId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `technicians/${techId}`);
  }
}

export async function getTechnicianPrivate(techId) {
  try {
    const snap = await getDoc(doc(db, 'technicians', techId, 'private', 'info'));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `technicians/${techId}/private/info`);
  }
}

export async function listActiveTechnicians({ max = 100 } = {}) {
  try {
    const q = query(
      collection(db, 'technicians'),
      where('accountStatus', '==', 'active'),
      limit(max),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'technicians');
  }
}

export async function listAllTechniciansAdmin({ max = 100 } = {}) {
  try {
    const q = query(collection(db, 'technicians'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'technicians');
  }
}

export async function updateTechnicianAvailability(techId, availability) {
  try {
    await updateDoc(doc(db, 'technicians', techId), {
      availability,
      availabilityUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `technicians/${techId}`);
  }
}

export async function updateTechnicianProfile(techId, publicData, privateData = null) {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'technicians', techId), {
      ...publicData,
      updatedAt: serverTimestamp(),
    });
    if (privateData) {
      batch.set(doc(db, 'technicians', techId, 'private', 'info'), {
        uid: techId,
        phone: clampStr(privateData.phone || '', 30),
        email: clampStr(privateData.email || '', 160),
        whatsapp: clampStr(privateData.whatsapp || '', 30),
        physicalAddress: clampStr(privateData.physicalAddress || '', 300),
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `technicians/${techId}`);
  }
}

export async function adminUpdateTechnicianStatus(techId, updates) {
  try {
    await updateDoc(doc(db, 'technicians', techId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `technicians/${techId}`);
  }
}

// ---------- Technician Services ----------
export async function listTechnicianServices(techId, { includeInactive = false } = {}) {
  try {
    const constraints = [where('technicianId', '==', techId)];
    if (!includeInactive) constraints.push(where('active', '==', true));
    constraints.push(limit(50));
    const snap = await getDocs(query(collection(db, 'services'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'services');
  }
}

export async function listAllActiveServices({ max = 150 } = {}) {
  try {
    const q = query(collection(db, 'services'), where('active', '==', true), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'services');
  }
}

export async function saveService(serviceId, data) {
  const id = serviceId || generateDocId('svc');
  try {
    const refDoc = doc(db, 'services', id);
    if (serviceId) {
      await updateDoc(refDoc, {
        categoryId: clampStr(data.categoryId, 80),
        title: clampStr(data.title, 120),
        description: clampStr(data.description || '', 600),
        price: data.price === '' || data.price === null || data.price === undefined ? null : Number(data.price),
        pricingMethod: data.pricingMethod,
        currency: data.currency || 'TZS',
        estimatedDuration: clampStr(data.estimatedDuration || '', 80),
        active: Boolean(data.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        technicianId: data.technicianId,
        categoryId: clampStr(data.categoryId, 80),
        title: clampStr(data.title, 120),
        description: clampStr(data.description || '', 600),
        price: data.price === '' || data.price === null || data.price === undefined ? null : Number(data.price),
        pricingMethod: data.pricingMethod || 'fixed',
        currency: data.currency || 'TZS',
        estimatedDuration: clampStr(data.estimatedDuration || '', 80),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `services/${id}`);
  }
}

export async function deleteService(serviceId) {
  try {
    await deleteDoc(doc(db, 'services', serviceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `services/${serviceId}`);
  }
}

// ---------- Service Requests ----------
export async function createServiceRequest(payload) {
  const requestId = payload.requestId || generateDocId('req');
  const referenceCode = generateReferenceCode();
  const batch = writeBatch(db);
  batch.set(doc(db, 'serviceRequests', requestId), {
    referenceCode,
    customerId: payload.customerId,
    customerName: clampStr(payload.customerName, 120),
    customerPhone: clampStr(payload.customerPhone, 30),
    technicianId: payload.technicianId,
    technicianName: clampStr(payload.technicianName, 120),
    categoryId: clampStr(payload.categoryId, 80),
    deviceType: clampStr(payload.deviceType, 100),
    deviceBrand: clampStr(payload.deviceBrand || '', 80),
    deviceModel: clampStr(payload.deviceModel || '', 100),
    problemDescription: clampStr(payload.problemDescription, 2000),
    deviceCondition: clampStr(payload.deviceCondition || '', 500),
    photoUrls: Array.isArray(payload.photoUrls) ? payload.photoUrls.slice(0, 5) : [],
    serviceMethod: payload.serviceMethod,
    customerLocation: clampStr(payload.customerLocation, 240),
    pickupLocation: clampStr(payload.pickupLocation || '', 240),
    deliveryLocation: clampStr(payload.deliveryLocation || '', 240),
    preferredDate: clampStr(payload.preferredDate || '', 40),
    status: 'pending',
    technicianNotes: '',
    estimatedCost: null,
    reviewed: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'serviceRequests', requestId, 'events', generateDocId('evt')), {
    actorId: payload.customerId,
    actorRole: 'customer',
    status: 'pending',
    note: 'Service request submitted.',
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'notifications', generateDocId('ntf')), {
    recipientId: payload.technicianId,
    senderId: payload.customerId,
    type: 'request_submitted',
    title: `New Request: ${referenceCode}`,
    message: clampStr(`${payload.customerName} requested ${payload.deviceType} repair (${payload.customerLocation}).`, 500),
    link: `technician-dashboard.html?tab=requests&req=${requestId}`,
    relatedId: requestId,
    isRead: false,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return { id: requestId, referenceCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `serviceRequests/${requestId}`);
  }
}

export async function listCustomerRequests(customerId) {
  try {
    const q = query(
      collection(db, 'serviceRequests'),
      where('customerId', '==', customerId),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'serviceRequests');
  }
}

export async function listTechnicianRequests(technicianId) {
  try {
    const q = query(
      collection(db, 'serviceRequests'),
      where('technicianId', '==', technicianId),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'serviceRequests');
  }
}

export async function listAllRequestsAdmin() {
  try {
    const q = query(collection(db, 'serviceRequests'), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'serviceRequests');
  }
}

export async function updateRequestStatus({
  requestId,
  newStatus,
  actorId,
  actorRole,
  recipientId,
  referenceCode,
  note = '',
  technicianNotes = undefined,
  estimatedCost = undefined,
}) {
  const batch = writeBatch(db);
  const reqRef = doc(db, 'serviceRequests', requestId);
  const updateFields = {
    status: newStatus,
    updatedAt: serverTimestamp(),
  };
  if (actorRole === 'technician' || actorRole === 'admin') {
    if (technicianNotes !== undefined) updateFields.technicianNotes = clampStr(technicianNotes, 1000);
    if (estimatedCost !== undefined) {
      updateFields.estimatedCost = estimatedCost === '' || estimatedCost === null ? null : Number(estimatedCost);
    }
  }
  batch.update(reqRef, updateFields);
  batch.set(doc(db, 'serviceRequests', requestId, 'events', generateDocId('evt')), {
    actorId,
    actorRole,
    status: newStatus,
    note: clampStr(note || `Status updated to ${newStatus.replace(/_/g, ' ')}.`, 500),
    createdAt: serverTimestamp(),
  });
  if (recipientId && recipientId !== actorId) {
    const dest = actorRole === 'customer' ? 'technician-dashboard.html' : 'customer-dashboard.html';
    batch.set(doc(db, 'notifications', generateDocId('ntf')), {
      recipientId,
      senderId: actorId,
      type: `status_${newStatus}`,
      title: `Request ${referenceCode}: ${newStatus.replace(/_/g, ' ')}`,
      message: clampStr(note || `Your service request status is now ${newStatus.replace(/_/g, ' ')}.`, 500),
      link: `${dest}?tab=requests&req=${requestId}`,
      relatedId: requestId,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `serviceRequests/${requestId}`);
  }
}

export async function listRequestEvents(requestId) {
  try {
    const q = query(
      collection(db, 'serviceRequests', requestId, 'events'),
      orderBy('createdAt', 'asc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `serviceRequests/${requestId}/events`);
  }
}

export function subscribeRequestMessages(requestId, onUpdate, onError) {
  const q = query(
    collection(db, 'serviceRequests', requestId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => onUpdate(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, `serviceRequests/${requestId}/messages`);
    },
  );
}

export async function sendRequestMessage(requestId, { senderId, senderName, senderRole, body, recipientId, referenceCode }) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'serviceRequests', requestId, 'messages', generateDocId('msg')), {
    senderId,
    senderName: clampStr(senderName, 120),
    senderRole,
    body: clampStr(body, 1500),
    createdAt: serverTimestamp(),
  });
  if (recipientId && recipientId !== senderId) {
    const dest = senderRole === 'customer' ? 'technician-dashboard.html' : 'customer-dashboard.html';
    batch.set(doc(db, 'notifications', generateDocId('ntf')), {
      recipientId,
      senderId,
      type: 'new_message',
      title: `New message on ${referenceCode}`,
      message: clampStr(`${senderName}: ${body}`, 500),
      link: `${dest}?tab=requests&req=${requestId}`,
      relatedId: requestId,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `serviceRequests/${requestId}/messages`);
  }
}

// ---------- Reviews ----------
export async function listTechnicianReviews(techId, { includeAll = false } = {}) {
  try {
    const constraints = [where('technicianId', '==', techId)];
    if (!includeAll) constraints.push(where('status', '==', 'published'));
    constraints.push(limit(100));
    const snap = await getDocs(query(collection(db, 'reviews'), ...constraints));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function listPublishedReviews({ max = 12 } = {}) {
  try {
    const q = query(collection(db, 'reviews'), where('status', '==', 'published'), limit(max));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function listCustomerReviews(customerId) {
  try {
    const q = query(collection(db, 'reviews'), where('customerId', '==', customerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function listAllReviewsAdmin() {
  try {
    const q = query(collection(db, 'reviews'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function submitVerifiedReview({ requestId, customerId, customerName, technicianId, rating, comment }) {
  // Review doc ID strictly equals requestId (1:1 enforced by firestore.rules!)
  const batch = writeBatch(db);
  batch.set(doc(db, 'reviews', requestId), {
    requestId,
    customerId,
    customerName: clampStr(customerName, 120),
    technicianId,
    rating: Number(rating),
    comment: clampStr(comment, 1200),
    technicianResponse: '',
    respondedAt: null,
    status: 'published',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'serviceRequests', requestId), {
    reviewed: true,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'notifications', generateDocId('ntf')), {
    recipientId: technicianId,
    senderId: customerId,
    type: 'review_submitted',
    title: 'New verified customer review',
    message: clampStr(`${customerName} left a ${rating}-star review.`, 500),
    link: `technician-dashboard.html?tab=reviews`,
    relatedId: requestId,
    isRead: false,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${requestId}`);
  }
}

export async function respondToReview(reviewId, technicianResponse) {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      technicianResponse: clampStr(technicianResponse, 800),
      respondedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function moderateReview(reviewId, status) {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

// ---------- Notifications ----------
export async function listNotifications(recipientId, max = 40) {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', recipientId),
      orderBy('createdAt', 'desc'),
      limit(max),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export function subscribeNotifications(recipientId, onUpdate) {
  const q = query(
    collection(db, 'notifications'),
    where('recipientId', '==', recipientId),
    orderBy('createdAt', 'desc'),
    limit(25),
  );
  return onSnapshot(
    q,
    (snap) => onUpdate(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => console.warn('Notification listener error:', err.message),
  );
}

export async function markNotificationRead(notificationId) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function createNotification({ recipientId, senderId, type, title, message, link = '', relatedId = '' }) {
  try {
    await setDoc(doc(db, 'notifications', generateDocId('ntf')), {
      recipientId,
      senderId,
      type: clampStr(type, 50),
      title: clampStr(title, 120),
      message: clampStr(message, 500),
      link: clampStr(link, 240),
      relatedId: clampStr(relatedId, 128),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

// ---------- Reports ----------
export async function submitReport({ reporterId, targetType, targetId, reason, details }) {
  try {
    await setDoc(doc(db, 'reports', generateDocId('rpt')), {
      reporterId,
      targetType,
      targetId: clampStr(targetId, 128),
      reason: clampStr(reason, 120),
      details: clampStr(details || '', 1500),
      status: 'open',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

export async function listReportsAdmin() {
  try {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function updateReportAdmin(reportId, status, adminNotes) {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNotes: clampStr(adminNotes || '', 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

// ---------- Admin Collections ----------
export async function listCustomersAdmin() {
  try {
    const snap = await getDocs(query(collection(db, 'customers'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customers');
  }
}

export async function getPlatformSettings() {
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'general'));
    return snap.exists() ? snap.data() : {
      supportPhone: '',
      supportEmail: 'support@fundikijanjani.co.tz',
      supportHours: 'Daily: 7:00 AM – 10:00 PM EAT',
      maintenanceMode: false,
      allowNewRegistrations: true,
    };
  } catch {
    return {
      supportPhone: '',
      supportEmail: 'support@fundikijanjani.co.tz',
      supportHours: 'Daily: 7:00 AM – 10:00 PM EAT',
      maintenanceMode: false,
      allowNewRegistrations: true,
    };
  }
}

export async function savePlatformSettings(settings) {
  try {
    await setDoc(doc(db, 'platformSettings', 'general'), {
      supportPhone: clampStr(settings.supportPhone || '', 30),
      supportEmail: clampStr(settings.supportEmail || '', 160),
      supportHours: clampStr(settings.supportHours || '', 120),
      maintenanceMode: Boolean(settings.maintenanceMode),
      allowNewRegistrations: settings.allowNewRegistrations !== false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platformSettings/general');
  }
}

export async function writeAuditLog({ actorId, actorEmail, action, targetType = '', targetId = '', summary }) {
  try {
    await setDoc(doc(db, 'auditLogs', generateDocId('log')), {
      actorId,
      actorEmail: clampStr(actorEmail || '', 160),
      action: clampStr(action, 80),
      targetType: clampStr(targetType, 60),
      targetId: clampStr(targetId, 128),
      summary: clampStr(summary, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'auditLogs');
  }
}

export async function listAuditLogsAdmin() {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}
