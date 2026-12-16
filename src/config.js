// ============================================================
//  CODEX UI SETTINGS — this is the only file you need to edit.
//  The values come from the Google Cloud setup guide.
// ============================================================

export const CONFIG = {
  // Google Cloud Client ID (step 5 of the guide). Ends in .apps.googleusercontent.com
  CLIENT_ID: '139363194431-f1shp8np96eol5hpctlk4kemp4j1mucs.apps.googleusercontent.com',

  // ID of the assets folder on Drive (step 6 of the guide)
  ROOT_FOLDER_ID: '1fJOnXgCXErtJ1-gySbBBWsEdogr62Thy',

  // Drive itself decides who is an organizer: anyone who can EDIT the root
  // folder sees the editing tools; view-only users get gallery mode.

  APP_NAME: 'Codex UI',
  GAME_NAME: 'Nobles & Fools',
};

// While CLIENT_ID or ROOT_FOLDER_ID is empty, the app runs in demo mode
// with sample files that never touch Drive.
// VITE_DEMO=1 forces demo mode (used for previews).
export const DEMO = import.meta.env.VITE_DEMO === '1' || !CONFIG.CLIENT_ID || !CONFIG.ROOT_FOLDER_ID;
