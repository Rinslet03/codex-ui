// Google sign-in using Google Identity Services (token in the browser).
// There is no server: the site gets a ~1 hour access token and
// talks to the Drive API directly.
//
// To avoid signing in on every visit, the token is kept in this browser
// until it expires. After that, signing in again is a single click
// ("Continue as …"), because the account is passed as a hint.
import { CONFIG } from './config.js';

export const SCOPE_READ = 'https://www.googleapis.com/auth/drive.readonly';
export const SCOPE_FULL = 'https://www.googleapis.com/auth/drive';

const STORE_KEY = 'codex:auth';

let token = null;
let expiresAt = 0;
let full = false;

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ token, expiresAt, full })); } catch { /* no storage */ }
}

function clear() {
  token = null;
  expiresAt = 0;
  full = false;
  try { localStorage.removeItem(STORE_KEY); } catch { /* no storage */ }
}

function loadGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load Google sign-in. Check your connection.'));
    document.head.appendChild(s);
  });
}

/**
 * Picks up a sign-in saved in this browser, if it is still valid.
 * Returns { full } or null.
 */
export function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (s?.token && Date.now() < s.expiresAt) {
      ({ token, expiresAt, full } = s);
      return { full };
    }
  } catch { /* no storage */ }
  clear();
  return null;
}

/**
 * Opens the Google sign-in pop-up.
 * asEditor = true asks for edit access; false asks for read-only.
 * hint = the account's email, so Google skips the account chooser.
 */
export async function signIn(asEditor, hint) {
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.CLIENT_ID,
      scope: asEditor ? SCOPE_FULL : SCOPE_READ,
      ...(hint ? { login_hint: hint } : {}),
      callback: (resp) => {
        if (resp.error) return reject(new Error(resp.error_description || resp.error));
        token = resp.access_token;
        expiresAt = Date.now() + (Number(resp.expires_in || 3600) - 60) * 1000;
        full = window.google.accounts.oauth2.hasGrantedAllScopes(resp, SCOPE_FULL);
        save();
        resolve({ full });
      },
      error_callback: (err) => {
        reject(new Error(err?.type === 'popup_closed'
          ? 'Sign-in cancelled.'
          : 'Could not open sign-in. Your browser may have blocked the pop-up.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function getToken() {
  return token && Date.now() < expiresAt ? token : null;
}

// Forgets the sign-in in this browser. The app's Google permission is kept,
// so signing in again doesn't ask for consent a second time.
export function signOut() {
  clear();
}
