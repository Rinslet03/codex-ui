// Escolhe entre o Drive de verdade e o modo demonstração.
import { CONFIG, DEMO } from './config.js';
import * as auth from './auth.js';
import { driveApi, FOLDER } from './drive.js';
import { demoApi } from './demo.js';

export { AuthExpired } from './errors.js';
export { FOLDER };

export const api = DEMO ? demoApi : driveApi;
export const ROOT_ID = DEMO ? 'root' : CONFIG.ROOT_FOLDER_ID;

export async function signIn(asEditor) {
  if (DEMO) {
    demoApi._setEditor(asEditor);
    return { full: asEditor };
  }
  return auth.signIn(asEditor);
}

export function signOut() {
  if (!DEMO) auth.signOut();
}

// Organizador = quem pode adicionar coisas dentro da pasta raiz no Drive.
export async function canEditRoot() {
  const root = await api.folder(ROOT_ID);
  return !!root.capabilities?.canAddChildren;
}
