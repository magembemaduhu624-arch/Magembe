// Login & Password Recovery page controller
import { initAppShell } from '../app.js';
import { signInWithGoogle, loginWithEmail, requestPasswordReset, redirectAfterAuth } from '../auth.js';
import { parseReadableError } from '../utilities.js';

initAppShell('');

const errEl = document.getElementById('login-error');
const infoEl = document.getElementById('login-info');
const showErr = (msg) => {
  infoEl.setAttribute('hidden', '');
  errEl.textContent = msg;
  errEl.removeAttribute('hidden');
};
const showInfo = (msg) => {
  errEl.setAttribute('hidden', '');
  infoEl.textContent = msg;
  infoEl.removeAttribute('hidden');
};

document.getElementById('login-google-btn')?.addEventListener('click', async () => {
  const btn = document.getElementById('login-google-btn');
  btn.disabled = true;
  try {
    const { profile, isAdmin } = await signInWithGoogle();
    if (!profile && !isAdmin) {
      // Signed in for first time via Google — send to simple role onboarding
      window.location.href = 'customer-register.html?onboarding=google';
      return;
    }
    redirectAfterAuth(profile, isAdmin);
  } catch (err) {
    showErr(parseReadableError(err));
    btn.disabled = false;
  }
});

document.getElementById('login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('login-submit-btn');
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  btn.disabled = true;
  btn.textContent = 'Signing in...';
  try {
    const { profile, isAdmin } = await loginWithEmail(email, password);
    redirectAfterAuth(profile, isAdmin);
  } catch (err) {
    showErr(parseReadableError(err));
    btn.disabled = false;
    btn.textContent = 'Sign In';
  }
});

document.getElementById('forgot-password-btn')?.addEventListener('click', async () => {
  const email = document.getElementById('login-email').value.trim();
  if (!email) {
    showErr('Enter your email address above first, then click Forgot password.');
    return;
  }
  try {
    await requestPasswordReset(email);
    showInfo('Password reset link sent to your email address. Check your inbox and spam folder.');
  } catch (err) {
    showErr(parseReadableError(err));
  }
});
