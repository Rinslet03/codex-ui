// Demo mode: mimics the Drive API with in-memory sample files.
// Nothing here touches Google. Used while config.js is not filled in.
import { FOLDER } from './drive.js';

let editor = false;
let seq = 100;
const DAY = 864e5;
const now = Date.now();
const iso = (daysAgo) => new Date(now - daysAgo * DAY).toISOString();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const items = [];
function add(name, parent, x = {}) {
  const id = 'd' + seq++;
  items.push({
    id, name, parents: [parent],
    mimeType: x.mime || FOLDER,
    modifiedTime: iso(x.age ?? 10), createdTime: iso((x.age ?? 10) + 1),
    size: String(x.size || 0),
    appProperties: x.tags ? { tags: x.tags.join(',') } : {},
    description: x.notes || '',
    imageMediaMetadata: x.dim ? { width: x.dim, height: x.dim } : undefined,
    _spr: x.spr, _sw: x.sw, _seed: x.seed, _dur: x.dur,
  });
  return id;
}
const img = (name, parent, spr, x = {}) =>
  add(name, parent, { mime: name.endsWith('.gif') ? 'image/gif' : 'image/png', spr, dim: 32, size: 1400, ...x });
const wav = (name, parent, seed, x = {}) =>
  add(name, parent, { mime: 'audio/wav', seed, size: 90000, dur: 0.6, ...x });

const sprites = add('Sprites', 'root');
const chars = add('Characters', sprites);
const itemsFolder = add('Items', sprites);
const enemies = add('Enemies', sprites);
const envFolder = add('Environment', sprites);
add('UI', 'root');
const audio = add('Audio', 'root');
const sfx = add('SFX', audio);
const mus = add('Music', audio);
add('References', 'root');

img('gold_coin.gif', itemsFolder, 'coin', { tags: ['item', 'animated', 'approved'], notes: 'Use in the HUD and when a chest opens.', age: 3 });
img('silver_coin.gif', itemsFolder, 'coin', { sw: { y: '#e3e7ee', Y: '#9aa3b2' }, tags: ['item', 'animated', 'draft'], age: 2 });
img('full_heart.png', itemsFolder, 'heart', { tags: ['item', 'ui', 'approved'], age: 5 });
img('iron_sword.png', itemsFolder, 'sword', { tags: ['item', 'approved'], notes: 'Gold version still missing.', age: 6 });
img('closed_chest.png', itemsFolder, 'chest', { tags: ['item', 'environment'], age: 8 });
img('health_potion.png', itemsFolder, 'potion', { tags: ['item', 'approved'], age: 8 });
img('mana_potion.png', itemsFolder, 'potion', { sw: { p: '#4f8cff', P: '#9cc0ff' }, age: 1 });
img('hero_idle.png', chars, 'hero', { tags: ['character', 'draft'], age: 1 });
img('green_slime.gif', enemies, 'slime', { tags: ['enemy', 'animated', 'approved'], age: 4 });
img('blue_slime.gif', enemies, 'slime', { sw: { g: '#4f8cff', G: '#2f5fbf' }, tags: ['enemy', 'animated'], age: 3 });
img('boss_slime.png', enemies, 'slime', { sw: { g: '#e5484d', G: '#a8282d' }, tags: ['enemy', 'draft'], notes: 'Sketch, colors will still change.', age: 1 });
img('oak_tree.png', envFolder, 'tree', { tags: ['environment', 'approved'], age: 9 });
img('pine_tree.png', envFolder, 'tree', { sw: { g: '#2f9e6e', G: '#1f6b4a' }, tags: ['environment'], age: 9 });
wav('sfx_coin.wav', sfx, 1, { tags: ['sfx', 'item', 'approved'], notes: 'Play when picking up a coin.', age: 3 });
wav('sfx_hit.wav', sfx, 2, { tags: ['sfx', 'approved'], age: 4 });
wav('sfx_jump.wav', sfx, 3, { tags: ['sfx', 'draft'], age: 4 });
wav('sfx_chest_open.wav', sfx, 4, { tags: ['sfx', 'item'], dur: 1.4, age: 2 });
wav('sfx_potion.wav', sfx, 5, { age: 1 });
wav('main_theme.wav', mus, 6, { tags: ['music', 'draft'], dur: 4, size: 700000, notes: 'Version 2, final loop still missing.', age: 12 });

// ---- drawing the sample sprites ----
const P = { y: '#f4c542', Y: '#c98b1c', r: '#e5484d', R: '#ff9a9a', s: '#d5dbe4', S: '#8f99a8', b: '#7a4f26', B: '#b07a3f', g: '#5cc46b', G: '#3a8f4a', w: '#ffffff', k: '#17181b', l: '#bcd3e6', p: '#e5484d', P: '#ff9aa0', h: '#f1c27d', u: '#3b5bdb' };
const SPR = {
  coin: ['..yyyy..', '.yYYYYy.', 'yYyyyyYy', 'yYyYYyYy', 'yYyYYyYy', 'yYyyyyYy', '.yYYYYy.', '..yyyy..'],
  heart: ['........', '.rr..rr.', 'rRrrrrrr', 'rRrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..', '...rr...'],
  sword: ['......ss', '.....sSs', '....sSs.', '...sSs..', 'b.sSs...', '.bbs....', '.bbb....', 'b...b...'],
  chest: ['........', '.bbbbbb.', 'bBBBBBBb', 'bbbyybbb', 'bBByyBBb', 'bBBBBBBb', 'bBBBBBBb', 'bbbbbbbb'],
  potion: ['...bb...', '...ll...', '..l..l..', '.lppppl.', 'lpPppppl', 'lppppPpl', 'lppppppl', '.llllll.'],
  slime: ['........', '...gg...', '..gggg..', '.gggggg.', 'gwkggwkg', 'gggggggg', 'gGggggGg', '.GGGGGG.'],
  tree: ['...gg...', '..gggg..', '.gGgggg.', 'gggggGgg', '.gggggg.', '...bb...', '...bb...', '..bBbb..'],
  hero: ['..bbbb..', '.bhhhhb.', '..hkhk..', '..hhhh..', '.uuuuuu.', 'h.uuuu.h', '..u..u..', '..b..b..'],
};

async function spritePng(f) {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d');
  const rows = SPR[f._spr] || SPR.slime;
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = (f._sw && f._sw[ch]) || P[ch];
    g.fillRect(x * 4, y * 4, 4, 4);
  }));
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

function synthWav(seed, dur) {
  const rate = 22050;
  const n = Math.floor(rate * dur);
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  const base = 220 + seed * 110;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const env = Math.exp(-3 * t / dur) * (0.6 + 0.4 * Math.sin(t * 18 + seed));
    const f = base * (1 + 0.5 * Math.sin(t * (2 + seed)));
    const s = Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2 * t) * 0.2;
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s * env)) * 32767, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

const find = (id) => items.find((i) => i.id === id);
// An item is in the trash if it, or any folder above it, was trashed.
function inTrash(i) {
  for (let cur = i; cur; cur = find(cur.parents[0])) if (cur.trashed) return true;
  return false;
}
const caps = () => ({ canEdit: editor, canTrash: editor, canRename: editor, canAddChildren: editor, canMoveItemWithinDrive: editor });
const pub = (f) => ({ ...f, capabilities: caps() });
function guard() { if (!editor) { const e = new Error('You only have read access.'); e.status = 403; throw e; } }

export const demoApi = {
  _setEditor(v) { editor = v; },
  async me() {
    return editor
      ? { displayName: 'You (demo)', emailAddress: 'organizer@example.com' }
      : { displayName: 'Team member (demo)', emailAddress: 'member@example.com' };
  },
  async folder() { return { id: 'root', capabilities: caps() }; },
  async listTree() { await wait(300); return items.filter((i) => !inTrash(i)).map(pub); },
  async listTrash() { await wait(150); return items.filter(inTrash).map((i) => ({ ...pub(i), explicitlyTrashed: !!i.trashed })); },
  async restore(id) { guard(); await wait(120); const f = find(id); f.trashed = false; return pub(f); },
  async deleteForever(id) {
    guard(); await wait(120);
    const gone = new Set([id]);
    let grew = true;
    while (grew) { grew = false; for (const i of items) if (!gone.has(i.id) && gone.has(i.parents[0])) { gone.add(i.id); grew = true; } }
    for (const gid of gone) items.splice(items.indexOf(find(gid)), 1);
  },
  async blob(id) {
    await wait(80);
    const f = find(id);
    if (f._seed != null) return synthWav(f._seed, f._dur || 0.6);
    return spritePng(f);
  },
  async createFolder(name, parent) { guard(); await wait(150); return pub(find(add(name, parent))); },
  async rename(id, name) { guard(); await wait(120); const f = find(id); f.name = name; return pub(f); },
  async move(id, from, to) { guard(); await wait(120); const f = find(id); f.parents = [to]; return pub(f); },
  async trash(id) { guard(); await wait(120); find(id).trashed = true; return {}; },
  async setTags(id, tags) { guard(); await wait(80); const f = find(id); f.appProperties = { ...f.appProperties, tags: tags.join(',') }; return pub(f); },
  async setOrder(id, n) { guard(); await wait(60); const f = find(id); f.appProperties = { ...f.appProperties, order: String(n) }; return pub(f); },
  async setNotes(id, text) { guard(); await wait(80); const f = find(id); f.description = text; return pub(f); },
  async upload(file, parent, onProgress) {
    guard();
    for (let p = 0; p <= 1; p += 0.25) { onProgress?.(p); await wait(120); }
    const id = add(file.name, parent, { mime: file.type || 'application/octet-stream', size: file.size, age: 0 });
    const f = find(id);
    uploaded.set(id, file);
    return pub(f);
  },
};
const uploaded = new Map();
const origBlob = demoApi.blob;
demoApi.blob = async (id) => (uploaded.has(id) ? uploaded.get(id) : origBlob(id));
