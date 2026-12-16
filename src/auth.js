// Login com Google usando o Google Identity Services (token no navegador).
// Não existe servidor: o site recebe um token de acesso de ~1 hora e
// fala direto com a API do Drive.
import { CONFIG } from './config.js';

export const SCOPE_READ = 'https://www.googleapis.com/auth/drive.readonly';
export const SCOPE_FULL = 'https://www.googleapis.com/auth/drive';

let token = null;
let expiresAt = 0;

function loadGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Não foi possível carregar o login do Google. Verifique sua conexão.'));
    document.head.appendChild(s);
  });
}

/**
 * Abre o pop-up de login do Google.
 * asEditor = true pede permissão de edição; false pede só leitura.
 */
export async function signIn(asEditor) {
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.CLIENT_ID,
      scope: asEditor ? SCOPE_FULL : SCOPE_READ,
      callback: (resp) => {
        if (resp.error) return reject(new Error(resp.error_description || resp.error));
        token = resp.access_token;
        expiresAt = Date.now() + (Number(resp.expires_in || 3600) - 60) * 1000;
        const full = window.google.accounts.oauth2.hasGrantedAllScopes(resp, SCOPE_FULL);
        resolve({ full });
      },
      error_callback: (err) => {
        reject(new Error(err?.type === 'popup_closed'
          ? 'Login cancelado.'
          : 'Não foi possível abrir o login. O navegador pode ter bloqueado o pop-up.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function getToken() {
  return token && Date.now() < expiresAt ? token : null;
}

export function signOut() {
  if (token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token, () => {});
  }
  token = null;
  expiresAt = 0;
}
