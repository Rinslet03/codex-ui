// Everything that talks to the Google Drive API lives here.
import { getToken } from './auth.js';
import { AuthExpired } from './errors.js';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
export const FOLDER = 'application/vnd.google-apps.folder';

export const FIELDS =
  'id,name,mimeType,parents,size,modifiedTime,createdTime,description,appProperties,' +
  'imageMediaMetadata(width,height),' +
  'capabilities(canEdit,canTrash,canRename,canAddChildren,canMoveItemWithinDrive)';
const F = encodeURIComponent(FIELDS);
const ALL = 'supportsAllDrives=true';

async function req(url, opts = {}) {
  const t = getToken();
  if (!t) throw new AuthExpired();
  const r = await fetch(url, {
    ...opts,
    headers: { Authorization: `Bearer ${t}`, ...(opts.headers || {}) },
  });
  if (r.status === 401) throw new AuthExpired();
  if (!r.ok) {
    let msg = `Google Drive error ${r.status}`;
    try {
      const j = await r.json();
      if (j.error?.message) msg = j.error.message;
    } catch { /* resposta sem JSON */ }
    const e = new Error(msg);
    e.status = r.status;
    throw e;
  }
  return r;
}

async function listChildren(id) {
  const out = [];
  let pageToken;
  do {
    const p = new URLSearchParams({
      q: `'${id}' in parents and trashed=false`,
      fields: `nextPageToken,files(${FIELDS})`,
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) p.set('pageToken', pageToken);
    const j = await (await req(`${API}/files?${p}`)).json();
    out.push(...(j.files || []));
    pageToken = j.nextPageToken;
  } while (pageToken);
  return out;
}

function json(method, body) {
  return { method, headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(body) };
}

export const driveApi = {
  async me() {
    const j = await (await req(`${API}/about?fields=user(displayName,emailAddress,photoLink)`)).json();
    return j.user;
  },

  async folder(id) {
    return (await req(`${API}/files/${id}?fields=${F}&${ALL}`)).json();
  },

  // Reads the whole tree from the root folder (fast up to a few thousand files).
  async listTree(rootId) {
    const all = [];
    const queue = [rootId];
    while (queue.length) {
      const batch = queue.splice(0, 6);
      const results = await Promise.all(batch.map(listChildren));
      for (const files of results) {
        for (const f of files) {
          all.push(f);
          if (f.mimeType === FOLDER) queue.push(f.id);
        }
      }
    }
    return all;
  },

  async blob(id) {
    return (await req(`${API}/files/${id}?alt=media&${ALL}`)).blob();
  },

  async createFolder(name, parent) {
    return (await req(`${API}/files?fields=${F}&${ALL}`, json('POST', { name, mimeType: FOLDER, parents: [parent] }))).json();
  },

  async update(id, meta, extra = '') {
    return (await req(`${API}/files/${id}?fields=${F}&${ALL}${extra}`, json('PATCH', meta))).json();
  },

  rename(id, name) { return this.update(id, { name }); },
  move(id, from, to) { return this.update(id, {}, `&addParents=${to}&removeParents=${from}`); },
  trash(id) { return this.update(id, { trashed: true }); },
  restore(id) { return this.update(id, { trashed: false }); },
  async deleteForever(id) { await req(`${API}/files/${id}?${ALL}`, { method: 'DELETE' }); },

  // Everything in the user's Drive trash; the app keeps only what came from the library.
  async listTrash() {
    const out = [];
    let pageToken;
    do {
      const p = new URLSearchParams({
        q: 'trashed=true',
        fields: `nextPageToken,files(${FIELDS},explicitlyTrashed)`,
        pageSize: '1000',
        supportsAllDrives: 'true',
        includeItemsFromAllDrives: 'true',
      });
      if (pageToken) p.set('pageToken', pageToken);
      const j = await (await req(`${API}/files?${p}`)).json();
      out.push(...(j.files || []));
      pageToken = j.nextPageToken;
    } while (pageToken);
    return out;
  },
  setTags(id, tags) { return this.update(id, { appProperties: { tags: tags.join(',') } }); },
  setNotes(id, text) { return this.update(id, { description: text }); },
  setOrder(id, n) { return this.update(id, { appProperties: { order: String(n) } }); },

  // Resumable upload: works for large files and reports progress.
  async upload(file, parent, onProgress) {
    const t = getToken();
    if (!t) throw new AuthExpired();
    const init = await fetch(`${UPLOAD}/files?uploadType=resumable&fields=${F}&${ALL}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${t}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': file.type || 'application/octet-stream',
        'X-Upload-Content-Length': String(file.size),
      },
      body: JSON.stringify({ name: file.name, parents: [parent] }),
    });
    if (init.status === 401) throw new AuthExpired();
    if (!init.ok) throw new Error(`Could not upload ${file.name} (error ${init.status}).`);
    const location = init.headers.get('Location');
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('PUT', location);
      x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      x.onload = () => (x.status < 300
        ? resolve(JSON.parse(x.responseText))
        : reject(new Error(`Upload of ${file.name} failed (error ${x.status}).`)));
      x.onerror = () => reject(new Error(`Network error while uploading ${file.name}.`));
      x.send(file);
    });
  },
};
