// ============================================================
//  CONFIGURAÇÃO DO BAÚ — é só isso que você precisa editar.
//  Os valores vêm do guia do Google Cloud.
// ============================================================

export const CONFIG = {
  // Client ID do Google Cloud (Passo 5 do guia). Termina em .apps.googleusercontent.com
  CLIENT_ID: '139363194431-f1shp8np96eol5hpctlk4kemp4j1mucs.apps.googleusercontent.com',

  // ID da pasta "Assets do Jogo" no Drive (Passo 6 do guia)
  ROOT_FOLDER_ID: '1fJOnXgCXErtJ1-gySbBBWsEdogr62Thy',

  // Quem é organizador é decidido pelo próprio Drive: quem pode EDITAR a pasta
  // raiz vê os botões de edição; quem só pode ver entra no modo galeria.

  APP_NAME: 'Codex',
  GAME_NAME: 'Nobles & Fools',
};

// Enquanto CLIENT_ID ou ROOT_FOLDER_ID estiverem vazios, o app roda em
// modo demonstração, com arquivos de exemplo que não tocam no Drive.
// VITE_DEMO=1 força o modo demonstração (usado nas prévias).
export const DEMO = import.meta.env.VITE_DEMO === '1' || !CONFIG.CLIENT_ID || !CONFIG.ROOT_FOLDER_ID;
