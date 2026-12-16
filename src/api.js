// Picks between the real Google Drive and demo mode.
import { CONFIG, DEMO } from './config.js';
import * as auth from './auth.js';
import { driveApi, FOLDER } from './drive.js';
import { demoApi } from './demo.js';

export { AuthExpired } from './errors.js';
export { FOLDER };

export const api = DEMO ? demoApi : driveApi;
export const ROOT_ID = DEMO ? 'root' : CONFIG.ROOT_FOLDER_ID;

export async function signIn(asEditor, hint) {
  if (DEMO) {
    demoApi._setEditor(asEditor);
    return { full: asEditor };
  }
  return auth.signIn(asEditor, hint);
}

// A sign-in still valid in this browser ({ full }), or null. Never in demo mode.
export function restoreSignIn() {
  return DEMO ? null : auth.restore();
}

export function signOut() {
  if (!DEMO) auth.signOut();
}

// Organizer = anyone who can add items inside the root folder on Drive.
export async function canEditRoot() {
  const root = await api.folder(ROOT_ID);
  return !!root.capabilities?.canAddChildren;
}
