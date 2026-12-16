import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, signIn, signOut, restoreSignIn, canEditRoot, AuthExpired, ROOT_ID } from './api.js';
import { DEMO } from './config.js';
import { norm, loadPref, savePref, fmtSize } from './util.js';
import { forget, getBlob, saveBlob } from './media.js';
import Login from './components/Login.jsx';
import Sidebar from './components/Sidebar.jsx';
import Grid from './components/Grid.jsx';
import Inspector from './components/Inspector.jsx';
import Viewer from './components/Viewer.jsx';
import Icon from './components/Icon.jsx';
import { PromptDialog, ConfirmDialog, MoveDialog } from './components/Dialogs.jsx';

const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'PNG/JPG' },
  { id: 'gif', label: 'GIF' },
  { id: 'audio', label: 'Audio' },
];
const WEEK = 7 * 864e5;

export default function App() {
  const [session, setSession] = useState(null); // { user, editor, asEditor }
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [lastUser, setLastUser] = useState(() => loadPref('lastUser', null));
  const [loginError, setLoginError] = useState('');
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [files, setFiles] = useState(() => new Map());
  const [trash, setTrash] = useState([]);
  const filesRef = useRef(files);
  filesRef.current = files;
  const [view, setViewRaw] = useState({ type: 'folder', id: ROOT_ID });
  const [sel, setSel] = useState([]);
  const [anchor, setAnchor] = useState(null);
  const [kind, setKind] = useState('all');
  const [tagFilter, setTagFilter] = useState([]);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(() => loadPref('sort', 'name'));
  const [thumb, setThumb] = useState(() => loadPref('thumb', 160));
  const [expanded, setExpanded] = useState(() => new Set());
  const [uploads, setUploads] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [viewerId, setViewerId] = useState(null);
  const [dragFiles, setDragFiles] = useState(false);

  const editor = !!session?.editor;

  // ---------- helpers ----------
  const toast = useCallback((text, type = 'info') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const handle = useCallback((e) => {
    if (e instanceof AuthExpired) setExpired(true);
    else toast(e.message || String(e), 'error');
  }, [toast]);

  const upsert = useCallback((raw) => {
    setFiles((m) => { const n = new Map(m); n.set(raw.id, norm(raw)); return n; });
  }, []);

  function setView(v) {
    setViewRaw(v);
    setSel([]);
    setAnchor(null);
  }

  // ---------- sign-in and loading ----------
  // After Google hands over a token: find out who the user is and whether
  // they can organize, then open the library.
  async function finishSignIn(r) {
    const [user, canEdit] = await Promise.all([api.me(), canEditRoot()]);
    setSession({ user, editor: r.full && canEdit, canUpgrade: canEdit && !r.full, asEditor: r.full });
    setExpired(false);
    savePref('lastMode', canEdit ? 'editor' : 'reader');
    const remembered = { name: user.displayName || user.emailAddress, email: user.emailAddress };
    savePref('lastUser', remembered);
    setLastUser(remembered);
  }

  // Reopening the link within the token's hour skips the sign-in screen.
  useEffect(() => {
    const r = restoreSignIn();
    if (!r) { setRestoring(false); return; }
    finishSignIn(r).catch(() => signOut()).finally(() => setRestoring(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A single button. Asks for read access, unless this browser already knows
  // the account is an organizer. Anyone who can edit the folder but has not
  // granted edit access yet sees an "Enable editing" banner (once).
  // When the account is remembered, Google skips the account chooser.
  async function login(useOther = false) {
    setBusy(true);
    setLoginError('');
    try {
      const hint = useOther ? undefined : lastUser?.email;
      const wantFull = DEMO ? window.location.hash !== '#galeria'
        : !useOther && loadPref('lastMode', 'reader') === 'editor';
      await finishSignIn(await signIn(wantFull, hint));
    } catch (e) {
      setLoginError(e.status === 404
        ? 'The assets folder has not been shared with this Google account. Ask the organizer for access.'
        : e.message);
    } finally {
      setBusy(false);
    }
  }

  async function enableEditing() {
    try {
      const r = await signIn(true, session.user.emailAddress);
      if (r.full) {
        setSession((s) => ({ ...s, editor: true, canUpgrade: false, asEditor: true }));
        toast('Editing enabled. Next time you will sign in as an organizer right away.');
      } else {
        toast('Edit access was not granted.', 'error');
      }
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function relogin() {
    try {
      await signIn(session.asEditor, session.user.emailAddress);
      setExpired(false);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  function logout() {
    signOut();
    savePref('lastUser', null);
    setLastUser(null);
    setSession(null);
    setFiles(new Map());
    setViewRaw({ type: 'folder', id: ROOT_ID });
    setSel([]);
    setTagFilter([]);
    setKind('all');
    setQ('');
  }

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await api.listTree(ROOT_ID);
      const m = new Map();
      for (const f of list) m.set(f.id, norm(f));
      setFiles(m);
      return m;
    } catch (e) {
      if (e instanceof AuthExpired) setExpired(true);
      else setLoadError(e.status === 404
        ? 'Folder not found. Check ROOT_FOLDER_ID in config.js and make sure it is shared with you.'
        : e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Trash: only what was deleted from this library (not the whole Drive trash),
  // and only the top-level items (a trashed folder shows once, not its contents).
  const loadTrash = useCallback(async (known = filesRef.current) => {
    try {
      const raw = await api.listTrash();
      const ids = new Set([ROOT_ID, ...known.keys()]);
      const pending = [...raw];
      const keep = [];
      let grew = true;
      while (grew) {
        grew = false;
        for (let i = pending.length - 1; i >= 0; i--) {
          if (ids.has(pending[i].parents?.[0])) { ids.add(pending[i].id); keep.push(pending[i]); pending.splice(i, 1); grew = true; }
        }
      }
      setTrash(keep.filter((f) => f.explicitlyTrashed).map(norm));
    } catch (e) {
      if (e instanceof AuthExpired) setExpired(true);
    }
  }, []);

  const refresh = useCallback(async () => {
    const m = await load();
    if (m && session?.editor) loadTrash(m);
  }, [load, loadTrash, session]);

  useEffect(() => { if (session) refresh(); }, [session, refresh]);
  useEffect(() => savePref('thumb', thumb), [thumb]);
  useEffect(() => savePref('sort', sort), [sort]);

  // ---------- derived data ----------
  const children = useMemo(() => {
    const m = new Map();
    for (const f of files.values()) {
      if (!m.has(f.parent)) m.set(f.parent, []);
      m.get(f.parent).push(f);
    }
    return m;
  }, [files]);

  const childrenOf = useCallback(
    (id) => (children.get(id) || []).filter((f) => f.isFolder).sort((a, b) =>
      (a.order ?? Infinity) - (b.order ?? Infinity) || a.name.localeCompare(b.name, 'en', { numeric: true })),
    [children],
  );

  const counts = useMemo(() => {
    const memo = new Map();
    const count = (id) => {
      if (memo.has(id)) return memo.get(id);
      let n = 0;
      for (const c of children.get(id) || []) n += c.isFolder ? count(c.id) : 1;
      memo.set(id, n);
      return n;
    };
    count(ROOT_ID);
    for (const f of files.values()) if (f.isFolder) count(f.id);
    return memo;
  }, [children, files]);

  const allFiles = useMemo(() => [...files.values()].filter((f) => !f.isFolder), [files]);
  const totals = useMemo(() => ({
    all: allFiles.length,
    recent: allFiles.filter((f) => Date.now() - new Date(f.modified) < WEEK).length,
    untagged: allFiles.filter((f) => f.tags.length === 0).length,
  }), [allFiles]);

  const tags = useMemo(() => {
    const m = new Map();
    for (const f of allFiles) for (const t of f.tags) m.set(t, (m.get(t) || 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'en'));
  }, [allFiles]);

  const search = q.trim().toLowerCase();
  const visible = useMemo(() => {
    let list;
    if (view.type === 'folder') list = (children.get(view.id) || []).filter((f) => !f.isFolder);
    else if (view.type === 'recent') list = allFiles.filter((f) => Date.now() - new Date(f.modified) < WEEK);
    else if (view.type === 'untagged') list = allFiles.filter((f) => f.tags.length === 0);
    else if (view.type === 'trash') list = trash;
    else list = allFiles;
    list = list.filter((f) =>
      (kind === 'all' || f.kind === kind) &&
      tagFilter.every((t) => f.tags.includes(t)) &&
      (!search || f.name.toLowerCase().includes(search)));
    const by = {
      name: (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }),
      new: (a, b) => new Date(b.modified) - new Date(a.modified),
      size: (a, b) => b.size - a.size,
      kind: (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, 'en'),
    };
    return [...list].sort(by[sort] || by.name);
  }, [view, children, allFiles, trash, kind, tagFilter, search, sort]);

  const subfolders = useMemo(() => {
    if (view.type !== 'folder' || kind !== 'all' || tagFilter.length) return [];
    return childrenOf(view.id).filter((f) => !search || f.name.toLowerCase().includes(search));
  }, [view, kind, tagFilter, search, childrenOf]);

  const selectedFiles = sel.map((id) => files.get(id) || trash.find((f) => f.id === id)).filter(Boolean);

  const pathOf = useCallback((f) => {
    const parts = [];
    let p = f.parent;
    while (p && p !== ROOT_ID && files.get(p)) {
      parts.unshift(files.get(p).name);
      p = files.get(p).parent;
    }
    return parts.length ? parts.join(' › ') : 'Root';
  }, [files]);

  // The Drive root folder is hidden from the sidebar: its screen is "Home".
  const currentFolder = view.type === 'folder' ? view.id : ROOT_ID;
  const currentFolderName = view.type === 'folder' && view.id !== ROOT_ID ? files.get(view.id)?.name : 'the root';
  const viewTitle = view.type === 'folder'
    ? (view.id === ROOT_ID ? 'Home' : pathOf({ parent: view.id }))
    : { all: 'All assets', recent: 'Recent', untagged: 'Untagged', trash: 'Trash' }[view.type];

  // Summary of the folder (or library view) on screen, shown in the
  // details panel when nothing is selected.
  const folderInfo = useMemo(() => {
    let scope;
    if (view.type === 'folder') {
      scope = [];
      const walk = (id) => {
        for (const c of children.get(id) || []) {
          if (c.isFolder) walk(c.id); else scope.push(c);
        }
      };
      walk(view.id);
    } else if (view.type === 'recent') scope = allFiles.filter((f) => Date.now() - new Date(f.modified) < WEEK);
    else if (view.type === 'untagged') scope = allFiles.filter((f) => f.tags.length === 0);
    else if (view.type === 'trash') scope = trash.filter((f) => !f.isFolder);
    else scope = allFiles;
    const byKind = { image: 0, gif: 0, audio: 0, other: 0 };
    const tagCount = new Map();
    for (const f of scope) {
      byKind[f.kind]++;
      for (const t of f.tags) tagCount.set(t, (tagCount.get(t) || 0) + 1);
    }
    const isFolder = view.type === 'folder';
    const folder = isFolder && view.id !== ROOT_ID ? files.get(view.id) : null;
    return {
      title: viewTitle.split(' › ').pop(),
      path: folder ? pathOf(folder) : null,
      isFolder,
      isRoot: isFolder && view.id === ROOT_ID,
      isTrash: view.type === 'trash',
      trashFolders: view.type === 'trash' ? trash.filter((f) => f.isFolder).length : 0,
      folder,
      direct: isFolder ? (children.get(view.id) || []).filter((f) => !f.isFolder).length : null,
      subfolders: isFolder ? childrenOf(view.id).length : null,
      total: scope.length,
      size: scope.reduce((s, f) => s + f.size, 0),
      byKind,
      tags: [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12),
    };
  }, [view, children, allFiles, trash, files, childrenOf, pathOf, viewTitle]);

  // ---------- selection ----------
  function clickItem(e, id) {
    const ids = visible.map((f) => f.id);
    if (e.shiftKey && anchor) {
      const a = ids.indexOf(anchor);
      const b = ids.indexOf(id);
      if (a >= 0 && b >= 0) {
        const [x, y] = a < b ? [a, b] : [b, a];
        setSel(ids.slice(x, y + 1));
        return;
      }
    }
    if (e.metaKey || e.ctrlKey) {
      setSel((s) => (s.includes(id) ? s.filter((i) => i !== id) : [...s, id]));
      setAnchor(id);
      return;
    }
    setSel([id]);
    setAnchor(id);
  }

  function openItem(id) {
    const f = files.get(id);
    if (f && (f.kind === 'image' || f.kind === 'gif')) setViewerId(id);
  }

  function openFolder(id) {
    setExpanded((s) => { const n = new Set(s); let p = files.get(id)?.parent; while (p) { n.add(p); p = files.get(p)?.parent; } return n; });
    setView({ type: 'folder', id });
  }

  // ---------- actions ----------
  function descendants(id, out = new Set()) {
    for (const c of children.get(id) || []) {
      out.add(c.id);
      if (c.isFolder) descendants(c.id, out);
    }
    return out;
  }

  function newFolder(parent = currentFolder) {
    const where = parent === ROOT_ID ? 'At the top level of the library' : `Inside: ${files.get(parent)?.name}`;
    setDialog(<PromptDialog title="New folder" label={where} confirm="Create"
      onClose={() => setDialog(null)}
      onConfirm={async (name) => {
        try {
          const raw = await api.createFolder(name, parent);
          upsert(raw);
          setExpanded((s) => new Set(s).add(parent));
          toast(`Folder "${name}" created.`);
        } catch (e) { handle(e); }
      }} />);
  }

  function rename(id) {
    const f = files.get(id);
    setDialog(<PromptDialog title={f.isFolder ? 'Rename folder' : 'Rename file'} label="New name" initial={f.name}
      onClose={() => setDialog(null)}
      onConfirm={async (name) => {
        if (name === f.name) return;
        try { upsert(await api.rename(id, name)); } catch (e) { handle(e); }
      }} />);
  }

  async function moveTo(ids, target) {
    let moved = 0;
    for (const id of ids) {
      const f = files.get(id);
      if (!f || f.parent === target || id === target) continue;
      if (f.isFolder && descendants(id).has(target)) { toast(`Can't move "${f.name}" into itself.`, 'error'); continue; }
      try { upsert(await api.move(id, f.parent, target)); moved++; } catch (e) { handle(e); break; }
    }
    if (moved) {
      const dest = target === ROOT_ID ? 'the root' : files.get(target)?.name;
      toast(`Moved ${moved} ${moved === 1 ? 'item' : 'items'} to ${dest}.`);
      setSel((s) => s.filter((i) => !ids.includes(i)));
    }
  }

  // Reorders folders by dragging in the sidebar. The order is stored on Drive
  // (appProperties.order), so everyone on the team sees it.
  async function reorderFolder(id, targetId, pos) {
    const f = files.get(id);
    const t = files.get(targetId);
    if (!f || !t || id === targetId) return;
    if (descendants(id).has(targetId)) { toast("Can't put a folder inside itself.", 'error'); return; }
    const parent = t.parent;
    const sibs = childrenOf(parent).filter((x) => x.id !== id);
    let idx = sibs.findIndex((x) => x.id === targetId);
    if (pos === 'after') idx++;
    sibs.splice(idx, 0, f);
    const changes = sibs.map((s, i) => ({ s, order: (i + 1) * 10 })).filter(({ s, order }) => s.order !== order || s.id === id);
    setFiles((m) => {
      const n = new Map(m);
      for (const { s, order } of changes) n.set(s.id, { ...n.get(s.id), order, parent: s.id === id ? parent : n.get(s.id).parent });
      return n;
    });
    try {
      if (f.parent !== parent) await api.move(id, f.parent, parent);
      for (const { s, order } of changes) await api.setOrder(s.id, order);
    } catch (e) {
      handle(e);
      load();
    }
  }

  function askMove(ids) {
    const blocked = new Set();
    for (const id of ids) {
      const f = files.get(id);
      if (f?.isFolder) { blocked.add(id); descendants(id).forEach((d) => blocked.add(d)); }
    }
    setDialog(<MoveDialog count={ids.length} rootId={ROOT_ID} childrenOf={childrenOf} blocked={blocked}
      onClose={() => setDialog(null)} onConfirm={(t) => moveTo(ids, t)} />);
  }

  function askTrash(ids) {
    const items = ids.map((id) => files.get(id)).filter(Boolean);
    const folders = items.filter((f) => f.isFolder);
    const inside = folders.reduce((n, f) => n + (counts.get(f.id) || 0), 0);
    const what = items.length === 1 ? `"${items[0].name}"` : `${items.length} items`;
    setDialog(<ConfirmDialog title="Delete" danger confirm="Move to trash"
      text={`${what} will be moved to the Google Drive trash${inside ? `, along with ${inside} file(s) inside the folders` : ''}. You can restore it from Trash within 30 days.`}
      onClose={() => setDialog(null)}
      onConfirm={async () => {
        for (const f of items) {
          try {
            await api.trash(f.id);
            const gone = f.isFolder ? descendants(f.id) : new Set();
            gone.add(f.id);
            setFiles((m) => { const n = new Map(m); gone.forEach((id) => { n.delete(id); forget(id); }); return n; });
            if (view.type === 'folder' && gone.has(view.id)) setView({ type: 'folder', id: ROOT_ID });
          } catch (e) { handle(e); break; }
        }
        setSel([]);
        loadTrash();
      }} />);
  }

  async function restoreItems(ids) {
    let n = 0;
    for (const id of ids) {
      try { await api.restore(id); n++; } catch (e) { handle(e); break; }
    }
    if (!n) return;
    toast(`Restored ${n} ${n === 1 ? 'item' : 'items'}.`);
    setSel([]);
    setTrash((t) => t.filter((x) => !ids.includes(x.id)));
    refresh();
  }

  function askDeleteForever(ids) {
    const items = trash.filter((f) => ids.includes(f.id));
    const what = items.length === 1 ? `"${items[0].name}"` : `${items.length} items`;
    const hasFolder = items.some((f) => f.isFolder);
    setDialog(<ConfirmDialog title="Delete forever" danger confirm="Delete forever"
      text={`${what} will be permanently deleted${hasFolder ? ', along with everything inside' : ''}. This can't be undone.`}
      onClose={() => setDialog(null)}
      onConfirm={async () => {
        const done = [];
        for (const f of items) {
          try { await api.deleteForever(f.id); done.push(f.id); forget(f.id); } catch (e) { handle(e); break; }
        }
        setTrash((t) => t.filter((x) => !done.includes(x.id)));
        setSel([]);
        if (done.length) toast(`Deleted ${done.length} ${done.length === 1 ? 'item' : 'items'} forever.`);
      }} />);
  }

  async function setTags(id, newTags) {
    const f = files.get(id);
    setFiles((m) => new Map(m).set(id, { ...f, tags: newTags }));
    try { upsert(await api.setTags(id, newTags)); } catch (e) { setFiles((m) => new Map(m).set(id, f)); handle(e); }
  }

  async function addTagMany(ids, tag) {
    for (const id of ids) {
      const f = files.get(id);
      if (f && !f.tags.includes(tag)) await setTags(id, [...f.tags, tag]);
    }
    toast(`Tag "${tag}" added to ${ids.length} files.`);
  }

  async function setNotes(id, text) {
    try { upsert(await api.setNotes(id, text)); toast('Nota salva.'); } catch (e) { handle(e); }
  }

  async function download(ids) {
    const items = ids.map((id) => files.get(id)).filter((f) => f && !f.isFolder);
    try {
      if (items.length === 1) {
        saveBlob(await getBlob(items[0].id), items[0].name);
        return;
      }
      toast(`Preparing a .zip with ${items.length} files…`);
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const used = new Set();
      for (const f of items) {
        let name = f.name;
        for (let i = 2; used.has(name); i++) name = f.name.replace(/(\.[^.]*)?$/, `_${i}$1`);
        used.add(name);
        zip.file(name, await getBlob(f.id));
      }
      saveBlob(await zip.generateAsync({ type: 'blob' }), `codex-ui_${items.length}_files.zip`);
    } catch (e) { handle(e); }
  }

  async function uploadFiles(list, parent = currentFolder) {
    const arr = [...list].filter((f) => f.size > 0 || f.type);
    if (!arr.length) return;
    for (const file of arr) {
      const key = Math.random();
      setUploads((u) => [...u, { key, name: file.name, size: file.size, p: 0 }]);
      try {
        const raw = await api.upload(file, parent, (p) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, p } : x))));
        upsert(raw);
      } catch (e) {
        handle(e);
      } finally {
        setUploads((u) => u.filter((x) => x.key !== key));
      }
    }
    toast(`Uploaded ${arr.length} ${arr.length === 1 ? 'file' : 'files'}.`);
  }

  function pickFiles() {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,audio/*';
    input.onchange = () => uploadFiles(input.files);
    input.click();
  }

  // ---------- keyboard ----------
  useEffect(() => {
    function key(e) {
      if (dialog || viewerId) return;
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); setSel(visible.map((f) => f.id)); }
      else if (e.key === 'Escape') setSel([]);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && editor && sel.length && view.type !== 'trash') askTrash(sel);
      else if (e.key === 'F2' && editor && sel.length === 1 && view.type !== 'trash') rename(sel[0]);
      else if (e.key === ' ' && sel.length === 1) { e.preventDefault(); openItem(sel[0]); }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // ---------- render ----------
  if (!session) {
    if (restoring) return <div className="login"><div className="muted">Signing in…</div></div>;
    return <Login onLogin={login} lastUser={lastUser} error={loginError} busy={busy} />;
  }

  const viewerList = visible.filter((f) => f.kind === 'image' || f.kind === 'gif');
  const viewerFile = viewerId ? files.get(viewerId) : null;
  function step(d) {
    const i = viewerList.findIndex((f) => f.id === viewerId);
    const next = viewerList[(i + d + viewerList.length) % viewerList.length];
    if (next) { setViewerId(next.id); setSel([next.id]); }
  }

  const inTrash = view.type === 'trash';
  const canDropUpload = editor && !inTrash;
  const empty = !loading && visible.length === 0 && subfolders.length === 0;

  return (
    <div className="app">
      <Sidebar
        rootId={ROOT_ID} view={view} setView={setView} childrenOf={childrenOf} counts={counts} totals={totals}
        tags={tags} tagFilter={tagFilter}
        toggleTag={(t) => setTagFilter((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t]))}
        expanded={expanded}
        toggle={(id) => setExpanded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
        trashCount={trash.length} user={session.user} editor={editor} onNewFolder={() => newFolder(ROOT_ID)} onSignOut={logout} onDropItems={moveTo} onReorder={reorderFolder}
      />

      <main
        className="main"
        onDragOver={(e) => { if (canDropUpload && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragFiles(true); } }}
        onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget)) setDragFiles(false); }}
        onDrop={(e) => { if (e.dataTransfer.files?.length && canDropUpload) { e.preventDefault(); setDragFiles(false); uploadFiles(e.dataTransfer.files); } }}
      >
        <header className="toolbar">
          <div className="grow" style={{ minWidth: 150 }}>
            <div className="title-row">
              <h1 className="view-title ellipsis">{viewTitle}</h1>
              {editor && view.type === 'folder' && view.id !== ROOT_ID && (
                <>
                  <button className="icon-btn sm" aria-label="Rename this folder" title="Rename this folder" onClick={() => rename(view.id)}><Icon name="pencil" size={14} /></button>
                  <button className="icon-btn sm danger" aria-label="Delete this folder" title="Delete this folder" onClick={() => askTrash([view.id])}><Icon name="trash" size={14} /></button>
                </>
              )}
            </div>
            <div className="muted small">
              {visible.length} {inTrash ? (visible.length === 1 ? 'item' : 'items') : (visible.length === 1 ? 'file' : 'files')}
              {subfolders.length ? ` · ${subfolders.length} ${subfolders.length === 1 ? 'folder' : 'folders'}` : ''}
            </div>
          </div>
          <label className="search">
            <Icon name="search" />
            <input type="search" placeholder="Search by name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search by name" />
          </label>
          <button className="icon-btn bordered" aria-label="Refresh" title="Reload from Drive" onClick={refresh}><Icon name="refresh" /></button>
          {editor ? (!inTrash && (
            <>
              <button className="btn btn-secondary" onClick={() => newFolder()}><Icon name="folderPlus" />New folder</button>
              <button className="btn btn-primary" onClick={pickFiles}><Icon name="upload" stroke={2.2} />Upload files</button>
            </>
          )) : (
            <span className="readonly-pill"><Icon name="eye" size={14} />View only</span>
          )}
        </header>

        {session.canUpgrade && (
          <div className="upgrade-bar">
            <Icon name="pencil" size={16} />
            <span className="grow">Your account can organize the library. Enable editing to upload, move and edit files.</span>
            <button className="btn btn-primary sm" onClick={enableEditing}>Enable editing</button>
          </div>
        )}

        <div className="filterbar">
          {KINDS.map((k) => (
            <button key={k.id} className={'pill' + (kind === k.id ? ' on' : '')} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>
          ))}
          {tagFilter.map((t) => (
            <button key={t} className="pill tag-on" onClick={() => setTagFilter((f) => f.filter((x) => x !== t))} aria-label={`Remove filter ${t}`}>
              Tag: {t} <Icon name="x" size={13} />
            </button>
          ))}
          <div className="grow" />
          <label className="ctl">Thumbnails
            <input type="range" min="110" max="260" value={thumb} onChange={(e) => setThumb(Number(e.target.value))} />
          </label>
          <label className="ctl">Sort by
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name">Name</option>
              <option value="new">Newest</option>
              <option value="size">Size</option>
              <option value="kind">Type</option>
            </select>
          </label>
        </div>

        <div className="content" onClick={(e) => { if (e.target === e.currentTarget) setSel([]); }}>
          {loading && <div className="state">Loading files from Drive…</div>}
          {loadError && (
            <div className="state error-box">
              <strong>Couldn't load.</strong> {loadError}
              <button className="btn btn-secondary" onClick={load}>Try again</button>
            </div>
          )}
          {!loading && !loadError && (
            <>
              {empty && (
                <div className="state">
                  <div className="strong">{search || tagFilter.length || kind !== 'all' ? 'Nothing matches these filters' : 'Nothing here yet'}</div>
                  <div className="muted small">
                    {search || tagFilter.length || kind !== 'all'
                      ? 'Try clearing the search or the filters.'
                      : editor ? 'Drag files here or use "Upload files".' : 'The organizer has not added any files here yet.'}
                  </div>
                </div>
              )}
              <Grid files={visible} folders={subfolders} counts={counts} thumb={thumb} selected={sel}
                onClick={clickItem} onOpen={openItem} onOpenFolder={openFolder} onDropItems={moveTo} editor={editor && !inTrash} />
              {editor && view.type === 'folder' && (
                <div className="dropzone" onClick={pickFiles} role="button" tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && pickFiles()}>
                  <Icon name="upload" size={18} />
                  Drag PNG, GIF or WAV files here to upload to {currentFolderName}
                </div>
              )}
            </>
          )}
          {dragFiles && <div className="drop-overlay"><Icon name="upload" size={28} />Drop to upload to {currentFolderName}</div>}
        </div>
      </main>

      <Inspector files={selectedFiles} trashMode={inTrash} folderInfo={folderInfo} tagFilter={tagFilter} editor={editor} pathOf={pathOf} allTags={tags.map((t) => t[0])}
        actions={{
          download, rename, move: askMove, restore: restoreItems, deleteForever: askDeleteForever, trash: askTrash, setTags, setNotes, addTagMany, view: setViewerId, close: () => setSel([]),
          newFolder: () => newFolder(), upload: pickFiles,
          toggleTag: (t) => setTagFilter((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t])),
        }} />

      {viewerFile && <Viewer file={viewerFile} onClose={() => setViewerId(null)} onPrev={() => step(-1)} onNext={() => step(1)} />}
      {dialog}

      {expired && (
        <div className="modal-back">
          <div className="modal" role="alertdialog" aria-label="Session expired">
            <h2 className="modal-title">Your session has expired</h2>
            <p className="modal-text">Google sign-in lasts about 1 hour. Sign in again to pick up where you left off.</p>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={logout}>Sign out</button>
              <button className="btn btn-primary" onClick={relogin}>Sign in again</button>
            </div>
          </div>
        </div>
      )}

      <div className="toasts" aria-live="polite">
        {uploads.map((u) => (
          <div key={u.key} className="toast">
            <div className="ellipsis">Enviando {u.name} <span className="muted">({fmtSize(u.size)})</span></div>
            <div className="progress"><div style={{ width: `${Math.round(u.p * 100)}%` }} /></div>
          </div>
        ))}
        {toasts.map((t) => <div key={t.id} className={'toast' + (t.type === 'error' ? ' toast-error' : '')}>{t.text}</div>)}
      </div>
    </div>
  );
}
