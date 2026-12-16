// Cache de arquivos baixados (miniaturas, áudio) e utilidades de mídia.
import { api } from './api.js';

const cache = new Map(); // id -> Promise<objectURL>
const queue = [];
let active = 0;
const MAX = 6;

function pump() {
  while (active < MAX && queue.length) {
    const job = queue.shift();
    active++;
    job().finally(() => { active--; pump(); });
  }
}

export function getObjectUrl(id) {
  if (!cache.has(id)) {
    const p = new Promise((resolve, reject) => {
      queue.push(() => api.blob(id)
        .then((b) => resolve(URL.createObjectURL(b)))
        .catch((e) => { cache.delete(id); reject(e); }));
      pump();
    });
    cache.set(id, p);
  }
  return cache.get(id);
}

export async function getBlob(id) {
  const url = await getObjectUrl(id);
  return (await fetch(url)).blob();
}

export function forget(id) {
  const p = cache.get(id);
  cache.delete(id);
  p?.then((u) => URL.revokeObjectURL(u)).catch(() => {});
}

const peaksCache = new Map();
export async function getPeaks(id, n = 96) {
  const key = id + ':' + n;
  if (peaksCache.has(key)) return peaksCache.get(key);
  const blob = await getBlob(id);
  const buf = await blob.arrayBuffer();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  const audio = await ctx.decodeAudioData(buf);
  ctx.close();
  const ch = audio.getChannelData(0);
  const step = Math.max(1, Math.floor(ch.length / n));
  const stride = Math.max(1, Math.floor(step / 256));
  const peaks = [];
  for (let i = 0; i < n; i++) {
    let max = 0;
    const end = Math.min(ch.length, (i + 1) * step);
    for (let j = i * step; j < end; j += stride) {
      const v = Math.abs(ch[j]);
      if (v > max) max = v;
    }
    peaks.push(max);
  }
  const top = Math.max(...peaks, 0.01);
  const out = { peaks: peaks.map((p) => p / top), duration: audio.duration };
  peaksCache.set(key, out);
  return out;
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Barras decorativas para a miniatura de áudio (sem baixar o arquivo).
export function fakeBars(id, n = 18) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: n }, (_, i) => {
    const v = Math.abs(Math.sin(i * 0.7 + (h % 97)) * 0.6 + Math.sin(i * 0.23 + (h % 13)) * 0.4);
    return 0.16 + v * 0.84;
  });
}
