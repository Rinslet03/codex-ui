import { FOLDER } from './api.js';

// Converte o arquivo do Drive no formato que a interface usa.
export function norm(f) {
  const isFolder = f.mimeType === FOLDER;
  const ext = isFolder ? '' : (f.name.includes('.') ? f.name.split('.').pop().toLowerCase() : '');
  let kind = 'other';
  if (!isFolder) {
    const m = f.mimeType || '';
    if (ext === 'gif' || m === 'image/gif') kind = 'gif';
    else if (m.startsWith('image/')) kind = 'image';
    else if (m.startsWith('audio/') || ['wav', 'mp3', 'ogg', 'flac'].includes(ext)) kind = 'audio';
  }
  const tags = (f.appProperties?.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  return {
    id: f.id,
    name: f.name,
    mime: f.mimeType,
    parent: f.parents?.[0],
    isFolder,
    kind,
    ext: ext.toUpperCase(),
    size: Number(f.size) || 0,
    modified: f.modifiedTime,
    created: f.createdTime,
    w: f.imageMediaMetadata?.width,
    h: f.imageMediaMetadata?.height,
    tags,
    order: f.appProperties?.order != null && f.appProperties.order !== '' ? Number(f.appProperties.order) : null,
    notes: f.description || '',
    caps: f.capabilities || {},
  };
}

export function fmtSize(b) {
  if (!b) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export function fmtDate(s) {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('pt-BR');
}

export function fmtTime(sec) {
  if (!isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const PALETTE = ['#5cc46b', '#3ccfcf', '#f4c542', '#e5484d', '#4f8cff', '#b98cff', '#ff9f43', '#ff7ac6', '#2f9e6e', '#9aa3b2'];
const FIXED = { aprovado: '#5cc46b', rascunho: '#8b8e96' };
export function tagColor(tag) {
  if (FIXED[tag]) return FIXED[tag];
  let h = 0;
  for (const c of tag) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function cleanTag(t) {
  return t.trim().toLowerCase().replace(/,/g, '').replace(/\s+/g, '-').slice(0, 30);
}

export function loadPref(k, def) {
  try { const v = localStorage.getItem('bau:' + k); return v == null ? def : JSON.parse(v); } catch { return def; }
}
export function savePref(k, v) {
  try { localStorage.setItem('bau:' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ }
}

export const KIND_LABEL = { image: 'Imagem', gif: 'GIF', audio: 'Áudio', other: 'Arquivo' };
