// Customer Registration page controller
import { initAppShell } from '../app.js';
import {
  waitForAuth,
  signInWithGoogle,
  signupWithEmail,
  createCustomerRecords,
  redirectAfterAuth,
} from '../auth.js';
import { isValidPhone, isValidEmail } from '../validation.js';
import { parseReadableError, showToast } from '../utilities.js';

initAppShell('');

let googleUser = null;
const errEl = document.getElementById('cust-reg-error');
const showErr = (msg) => {
  errEl.textContent = msg;
  errEl.removeAttribute('hidden');
};

async function checkExistingAuth() {
  const { user, profile, isAdmin } = await waitForAuth();
  if (user && (profile || isAdmin)) {
    redirectAfterAuth(profile, isAdmin);
    return;
  }
  if (user && !profile) {
    googleUser = user;
    document.getElementById('cust-name').value = user.displayName || '';
    document.getElementById('cust-email').value = user.email || '';
    document.getElementById('cust-email').readOnly = true;
    document.getElementById('cust-password-field').setAttribute('hidden', '');
    document.getElementById('cust-password').removeAttribute('required');
    document.getElementById('cust-google-btn').setAttribute('hidden', '');
    showToast('Almost done! Add your phone number to finish setting up your customer account.', 'info');
  }
}

document.getElementById('cust-google-btn')?.addEventListener('click', async () => {
  try {
    const { user, profile, isAdmin } = await signInWithGoogle();
    if (profile || isAdmin) {
      redirectAfterAuth(profile, isAdmin);
      return;
    }
    googleUser = user;
    document.getElementById('cust-name').value = user.displayName || '';
    document.getElementById('cust-email').value = user.email || '';
    document.getElementById('cust-email').readOnly = true;
    document.getElementById('cust-password-field').setAttribute('hidden', '');
    document.getElementById('cust-google-btn').setAttribute('hidden', '');
    document.getElementById('cust-phone').focus();
    showToast('Signed in with Google. Enter your phone number to complete registration.', 'info');
  } catch (err) {
    showErr(parseReadableError(err));
  }
});

document.getElementById('cust-reg-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  errEl.setAttribute('hidden', '');
  const btn = document.getElementById('cust-submit-btn');
  const fullName = document.getElementById('cust-name').value.trim();
  const phone = document.getElementById('cust-phone').value.trim();
  const email = document.getElementById('cust-email').value.trim();
  const password = document.getElementById('cust-password').value;

  if (fullName.length < 2) return showErr('Please enter your full name.');
  if (!isValidPhone(phone)) return showErr('Please enter a valid phone number (9–15 digits).');
  if (email && !isValidEmail(email)) return showErr('Please enter a valid email address.');

  btn.disabled = true;
  btn.textContent = 'Creating account...';

  try {
    let user = googleUser;
    if (!user) {
      if (!email) {
        btn.disabled = false;
        btn.textContent = 'Create Customer Account';
        return showErr('Please use "Continue with Google" or provide an email address so you can sign in and recover your password securely.');
      }
      if (!password || password.length < 6) {
        btn.disabled = false;
        btn.textContent = 'Create Customer Account';
        return showErr('Password must be at least 6 characters.');
      }
      user = await signupWithEmail(email, password);
    }

    await createCustomerRecords(user, { fullName, phone, email: email || user.email || '' });
    showToast('Welcome to Fundi Kijanjani! Your customer account is ready.', 'success');
    window.location.href = 'customer-dashboard.html';
  } catch (err) {
    showErr(parseReadableError(err));
    btn.disabled = false;
    btn.textContent = 'Create Customer Account';
  }
});

checkExistingAuth();
