// Fundi Kijanjani — Authentication, Roles & Protected Route Guards
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  deleteUser,
} from 'firebase/auth';
import { doc, getDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase-config.js';
import { ADMIN_EMAIL } from './constants.js';
import { clampStr } from './validation.js';
import { safeInternalPath } from './utilities.js';

let currentUser = null;
let currentProfile = null;
let currentIsAdmin = false;
let authReady = false;
const listeners = new Set();

function notify() {
  for (const fn of listeners) {
    fn({ user: currentUser, profile: currentProfile, isAdmin: currentIsAdmin, ready: authReady });
  }
}

async function resolveAdminFlag(user) {
  if (!user) return false;
  if (user.emailVerified && user.email === ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (user) {
    try {
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      currentProfile = userSnap.exists() ? { id: userSnap.id, ...userSnap.data() } : null;
      currentIsAdmin = await resolveAdminFlag(user);
    } catch {
      currentProfile = null;
      currentIsAdmin = user.emailVerified && user.email === ADMIN_EMAIL;
    }
  } else {
    currentProfile = null;
    currentIsAdmin = false;
  }
  authReady = true;
  notify();
});

export function subscribeAuth(callback) {
  listeners.add(callback);
  if (authReady) {
    callback({ user: currentUser, profile: currentProfile, isAdmin: currentIsAdmin, ready: true });
  }
  return () => listeners.delete(callback);
}

export function waitForAuth() {
  if (authReady) {
    return Promise.resolve({ user: currentUser, profile: currentProfile, isAdmin: currentIsAdmin });
  }
  return new Promise((resolve) => {
    const unsub = subscribeAuth((state) => {
      if (state.ready) {
        unsub();
        resolve({ user: state.user, profile: state.profile, isAdmin: state.isAdmin });
      }
    });
  });
}

export async function refreshProfile() {
  if (!currentUser) return null;
  const userSnap = await getDoc(doc(db, 'users', currentUser.uid));
  currentProfile = userSnap.exists() ? { id: userSnap.id, ...userSnap.data() } : null;
  currentIsAdmin = await resolveAdminFlag(currentUser);
  notify();
  return currentProfile;
}

export async function signInWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  currentUser = cred.user;
  await refreshProfile();
  return { user: cred.user, profile: currentProfile, isAdmin: currentIsAdmin };
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  currentUser = cred.user;
  await refreshProfile();
  return { user: cred.user, profile: currentProfile, isAdmin: currentIsAdmin };
}

export async function signupWithEmail(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Email verification best-effort
  }
  return cred.user;
}

export async function requestPasswordReset(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser() {
  await signOut(auth);
  window.location.href = 'index.html';
}

export function getDashboardUrl(profile, isAdmin) {
  if (isAdmin) return 'admin-dashboard.html';
  if (profile?.role === 'technician') return 'technician-dashboard.html';
  return 'customer-dashboard.html';
}

export function redirectAfterAuth(profile, isAdmin) {
  const next = new URLSearchParams(window.location.search).get('next');
  if (next) {
    window.location.href = safeInternalPath(next, getDashboardUrl(profile, isAdmin));
    return;
  }
  window.location.href = getDashboardUrl(profile, isAdmin);
}

export async function createCustomerRecords(user, { fullName, phone, email = '', region = '', district = '', city = '' }) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', user.uid), {
    uid: user.uid,
    role: 'customer',
    fullName: clampStr(fullName, 120),
    phone: clampStr(phone, 30),
    email: clampStr(email || user.email || '', 160),
    photoURL: user.photoURL && user.photoURL.startsWith('https://') ? user.photoURL : '',
    status: 'active',
    darkMode: document.documentElement.classList.contains('dark'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'customers', user.uid), {
    uid: user.uid,
    fullName: clampStr(fullName, 120),
    phone: clampStr(phone, 30),
    email: clampStr(email || user.email || '', 160),
    region: clampStr(region, 80),
    district: clampStr(district, 80),
    city: clampStr(city, 80),
    defaultAddress: '',
    accountStatus: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    await refreshProfile();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
  }
}

export function calculateTechnicianCompletion(t) {
  const checks = [
    Boolean(t.fullName && t.fullName.length >= 2),
    Boolean(t.title && t.title.length >= 2),
    Boolean(t.photoURL),
    Boolean(t.mainCategory),
    Boolean(t.description && t.description.length >= 20),
    Boolean(Array.isArray(t.skills) && t.skills.length > 0),
    Boolean(t.region && (t.district || t.city)),
    Boolean(t.workingHours),
    Boolean(t.serviceOptions && Object.values(t.serviceOptions).some(Boolean)),
    Boolean(t.startingPrice !== null && t.startingPrice !== undefined),
  ];
  const score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return Math.max(0, Math.min(100, score));
}

export async function createTechnicianRecords(user, data) {
  const contactPrefs = {
    showPhone: Boolean(data.showPhone),
    showEmail: Boolean(data.showEmail),
    showWhatsapp: false,
    phoneAvailable: Boolean(data.phoneAvailable),
    whatsappAvailable: false,
    emailAvailable: Boolean(data.emailAvailable),
  };

  const publicDoc = {
    uid: user.uid,
    fullName: clampStr(data.fullName, 120),
    title: clampStr(data.title, 120),
    photoURL: data.photoURL && data.photoURL.startsWith('https://') ? data.photoURL : '',
    mainCategory: clampStr(data.mainCategory, 80),
    categories: Array.isArray(data.categories) ? data.categories.slice(0, 13) : [clampStr(data.mainCategory, 80)],
    yearsExperience: Math.max(0, Math.min(60, Math.round(Number(data.yearsExperience) || 0))),
    description: clampStr(data.description || '', 2000),
    skills: Array.isArray(data.skills) ? data.skills.slice(0, 20) : [],
    country: clampStr(data.country || 'Tanzania', 80),
    region: clampStr(data.region || '', 80),
    district: clampStr(data.district || '', 80),
    city: clampStr(data.city || '', 80),
    showMapLocation: false,
    mapLat: null,
    mapLng: null,
    workingHours: clampStr(data.workingHours || '', 120),
    workingDays: Array.isArray(data.workingDays) ? data.workingDays.slice(0, 7) : [],
    serviceOptions: {
      dropOff: Boolean(data.serviceOptions?.dropOff),
      homeVisit: Boolean(data.serviceOptions?.homeVisit),
      pickup: Boolean(data.serviceOptions?.pickup),
      delivery: Boolean(data.serviceOptions?.delivery),
      remote: Boolean(data.serviceOptions?.remote),
    },
    startingPrice: data.startingPrice === null || data.startingPrice === '' || data.startingPrice === undefined
      ? null
      : Number(data.startingPrice),
    pricingMethod: data.pricingMethod || 'inspection',
    currency: data.currency || 'TZS',
    availability: 'unavailable',
    availabilityUpdatedAt: serverTimestamp(),
    verificationStatus: 'pending',
    verificationNotes: '',
    accountStatus: 'active',
    publicPhone: contactPrefs.showPhone ? clampStr(data.phone || '', 30) : '',
    publicEmail: contactPrefs.showEmail ? clampStr(data.email || user.email || '', 160) : '',
    publicWhatsapp: '',
    contactPrefs,
    ratingAvg: 0,
    reviewCount: 0,
    profileCompletion: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  publicDoc.profileCompletion = calculateTechnicianCompletion(publicDoc);

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', user.uid), {
    uid: user.uid,
    role: 'technician',
    fullName: clampStr(data.fullName, 120),
    phone: clampStr(data.phone, 30),
    email: clampStr(data.email || user.email || '', 160),
    photoURL: publicDoc.photoURL,
    status: 'active',
    darkMode: document.documentElement.classList.contains('dark'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'technicians', user.uid), publicDoc);
  batch.set(doc(db, 'technicians', user.uid, 'private', 'info'), {
    uid: user.uid,
    phone: clampStr(data.phone || '', 30),
    email: clampStr(data.email || user.email || '', 160),
    whatsapp: '',
    physicalAddress: clampStr(data.physicalAddress || '', 300),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await refreshProfile();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `technicians/${user.uid}`);
  }
}

export async function deleteCurrentAccount(role) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in.');
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', user.uid));
  if (role === 'technician') {
    batch.delete(doc(db, 'technicians', user.uid, 'private', 'info'));
    batch.delete(doc(db, 'technicians', user.uid));
  } else if (role === 'customer') {
    batch.delete(doc(db, 'customers', user.uid));
  }
  await batch.commit();
  await deleteUser(user);
}

export async function requireAuth({ redirect = true } = {}) {
  const state = await waitForAuth();
  if (!state.user && redirect) {
    const next = encodeURIComponent(window.location.pathname.split('/').pop() + window.location.search);
    window.location.href = `login.html?next=${next}`;
    return null;
  }
  return state;
}

export async function requireAdmin() {
  const state = await waitForAuth();
  if (!state.user) {
    const next = encodeURIComponent('admin-dashboard.html');
    window.location.href = `login.html?next=${next}`;
    return null;
  }
  if (!state.isAdmin) {
    return { ...state, denied: true };
  }
  return state;
}
