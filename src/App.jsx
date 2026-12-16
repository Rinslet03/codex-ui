import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, signIn, signOut, canEditRoot, AuthExpired, ROOT_ID } from './api.js';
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
  { id: 'all', label: 'Todos' },
  { id: 'image', label: 'PNG/JPG' },
  { id: 'gif', label: 'GIF' },
  { id: 'audio', label: 'Áudio' },
];
const WEEK = 7 * 864e5;

export default function App() {
  const [session, setSession] = useState(null); // { user, editor, asEditor }
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [files, setFiles] = useState(() => new Map());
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

  // ---------- utilidades ----------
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

  // ---------- login e carregamento ----------
  // Um botão só. Pede leitura, a não ser que este navegador já saiba que a
  // conta é organizadora. Quem pode editar a pasta e ainda não liberou a edição
  // vê uma faixa "Ativar edição" (uma vez só).
  async function login() {
    setBusy(true);
    setLoginError('');
    try {
      const wantFull = DEMO ? window.location.hash !== '#galeria' : loadPref('lastMode', 'reader') === 'editor';
      const r = await signIn(wantFull);
      const [user, canEdit] = await Promise.all([api.me(), canEditRoot()]);
      setSession({ user, editor: r.full && canEdit, canUpgrade: canEdit && !r.full, asEditor: r.full });
      setExpired(false);
      savePref('lastMode', canEdit ? 'editor' : 'reader');
    } catch (e) {
      setLoginError(e.status === 404
        ? 'A pasta de assets não foi compartilhada com essa conta Google. Peça acesso ao organizador.'
        : e.message);
    } finally {
      setBusy(false);
    }
  }

  async function enableEditing() {
    try {
      const r = await signIn(true);
      if (r.full) {
        setSession((s) => ({ ...s, editor: true, canUpgrade: false, asEditor: true }));
        toast('Edição ativada. Da próxima vez você já entra como organizador.');
      } else {
        toast('A permissão de edição não foi concedida.', 'error');
      }
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function relogin() {
    try {
      await signIn(session.asEditor);
      setExpired(false);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  function logout() {
    signOut();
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
    } catch (e) {
      if (e instanceof AuthExpired) setExpired(true);
      else setLoadError(e.status === 404
        ? 'Pasta não encontrada. Confira o ROOT_FOLDER_ID no config.js e se ela foi compartilhada com você.'
        : e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (session) load(); }, [session, load]);
  useEffect(() => savePref('thumb', thumb), [thumb]);
  useEffect(() => savePref('sort', sort), [sort]);

  // ---------- dados derivados ----------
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
      (a.order ?? Infinity) - (b.order ?? Infinity) || a.name.localeCompare(b.name, 'pt-BR', { numeric: true })),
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
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
  }, [allFiles]);

  const search = q.trim().toLowerCase();
  const visible = useMemo(() => {
    let list;
    if (view.type === 'folder') list = (children.get(view.id) || []).filter((f) => !f.isFolder);
    else if (view.type === 'recent') list = allFiles.filter((f) => Date.now() - new Date(f.modified) < WEEK);
    else if (view.type === 'untagged') list = allFiles.filter((f) => f.tags.length === 0);
    else list = allFiles;
    list = list.filter((f) =>
      (kind === 'all' || f.kind === kind) &&
      tagFilter.every((t) => f.tags.includes(t)) &&
      (!search || f.name.toLowerCase().includes(search)));
    const by = {
      name: (a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }),
      new: (a, b) => new Date(b.modified) - new Date(a.modified),
      size: (a, b) => b.size - a.size,
      kind: (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, 'pt-BR'),
    };
    return [...list].sort(by[sort] || by.name);
  }, [view, children, allFiles, kind, tagFilter, search, sort]);

  const subfolders = useMemo(() => {
    if (view.type !== 'folder' || kind !== 'all' || tagFilter.length) return [];
    return childrenOf(view.id).filter((f) => !search || f.name.toLowerCase().includes(search));
  }, [view, kind, tagFilter, search, childrenOf]);

  const selectedFiles = sel.map((id) => files.get(id)).filter(Boolean);

  const pathOf = useCallback((f) => {
    const parts = [];
    let p = f.parent;
    while (p && p !== ROOT_ID && files.get(p)) {
      parts.unshift(files.get(p).name);
      p = files.get(p).parent;
    }
    return parts.length ? parts.join(' › ') : 'Raiz';
  }, [files]);

  // A pasta raiz do Drive não aparece na barra lateral: a tela dela é o "Início".
  const currentFolder = view.type === 'folder' ? view.id : ROOT_ID;
  const currentFolderName = view.type === 'folder' && view.id !== ROOT_ID ? files.get(view.id)?.name : 'a raiz';
  const viewTitle = view.type === 'folder'
    ? (view.id === ROOT_ID ? 'Início' : pathOf({ parent: view.id }))
    : { all: 'Todos os assets', recent: 'Recentes', untagged: 'Sem tags' }[view.type];

  // ---------- seleção ----------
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

  // ---------- ações ----------
  function descendants(id, out = new Set()) {
    for (const c of children.get(id) || []) {
      out.add(c.id);
      if (c.isFolder) descendants(c.id, out);
    }
    return out;
  }

  function newFolder(parent = currentFolder) {
    const where = parent === ROOT_ID ? 'Na raiz da biblioteca' : `Dentro de: ${files.get(parent)?.name}`;
    setDialog(<PromptDialog title="Nova pasta" label={where} confirm="Criar"
      onClose={() => setDialog(null)}
      onConfirm={async (name) => {
        try {
          const raw = await api.createFolder(name, parent);
          upsert(raw);
          setExpanded((s) => new Set(s).add(parent));
          toast(`Pasta "${name}" criada.`);
        } catch (e) { handle(e); }
      }} />);
  }

  function rename(id) {
    const f = files.get(id);
    setDialog(<PromptDialog title={f.isFolder ? 'Renomear pasta' : 'Renomear arquivo'} label="Novo nome" initial={f.name}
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
      if (f.isFolder && descendants(id).has(target)) { toast(`Não dá pra mover "${f.name}" para dentro dela mesma.`, 'error'); continue; }
      try { upsert(await api.move(id, f.parent, target)); moved++; } catch (e) { handle(e); break; }
    }
    if (moved) {
      const dest = target === ROOT_ID ? 'a raiz' : files.get(target)?.name;
      toast(`${moved} ${moved === 1 ? 'item movido' : 'itens movidos'} para ${dest}.`);
      setSel((s) => s.filter((i) => !ids.includes(i)));
    }
  }

  // Reordena pastas arrastando na barra lateral. A ordem fica no Drive
  // (appProperties.order), então vale para todo o grupo.
  async function reorderFolder(id, targetId, pos) {
    const f = files.get(id);
    const t = files.get(targetId);
    if (!f || !t || id === targetId) return;
    if (descendants(id).has(targetId)) { toast('Não dá pra colocar uma pasta dentro dela mesma.', 'error'); return; }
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
    const what = items.length === 1 ? `"${items[0].name}"` : `${items.length} itens`;
    setDialog(<ConfirmDialog title="Excluir" danger confirm="Mover para a lixeira"
      text={`${what} ${items.length === 1 ? 'vai' : 'vão'} para a lixeira do Google Drive${inside ? `, junto com ${inside} arquivo(s) dentro das pastas` : ''}. Dá pra recuperar pelo Drive em até 30 dias.`}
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
    toast(`Tag "${tag}" adicionada a ${ids.length} arquivos.`);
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
      toast(`Preparando .zip com ${items.length} arquivos…`);
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const used = new Set();
      for (const f of items) {
        let name = f.name;
        for (let i = 2; used.has(name); i++) name = f.name.replace(/(\.[^.]*)?$/, `_${i}$1`);
        used.add(name);
        zip.file(name, await getBlob(f.id));
      }
      saveBlob(await zip.generateAsync({ type: 'blob' }), `codex_${items.length}_arquivos.zip`);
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
    toast(`${arr.length} ${arr.length === 1 ? 'arquivo enviado' : 'arquivos enviados'}.`);
  }

  function pickFiles() {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,audio/*';
    input.onchange = () => uploadFiles(input.files);
    input.click();
  }

  // ---------- teclado ----------
  useEffect(() => {
    function key(e) {
      if (dialog || viewerId) return;
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); setSel(visible.map((f) => f.id)); }
      else if (e.key === 'Escape') setSel([]);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && editor && sel.length) askTrash(sel);
      else if (e.key === 'F2' && editor && sel.length === 1) rename(sel[0]);
      else if (e.key === ' ' && sel.length === 1) { e.preventDefault(); openItem(sel[0]); }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // ---------- tela ----------
  if (!session) return <Login onLogin={login} error={loginError} busy={busy} />;

  const viewerList = visible.filter((f) => f.kind === 'image' || f.kind === 'gif');
  const viewerFile = viewerId ? files.get(viewerId) : null;
  function step(d) {
    const i = viewerList.findIndex((f) => f.id === viewerId);
    const next = viewerList[(i + d + viewerList.length) % viewerList.length];
    if (next) { setViewerId(next.id); setSel([next.id]); }
  }

  const canDropUpload = editor;
  const empty = !loading && visible.length === 0 && subfolders.length === 0;

  return (
    <div className="app">
      <Sidebar
        rootId={ROOT_ID} view={view} setView={setView} childrenOf={childrenOf} counts={counts} totals={totals}
        tags={tags} tagFilter={tagFilter}
        toggleTag={(t) => setTagFilter((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t]))}
        expanded={expanded}
        toggle={(id) => setExpanded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
        user={session.user} editor={editor} onNewFolder={() => newFolder(ROOT_ID)} onSignOut={logout} onDropItems={moveTo} onReorder={reorderFolder}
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
                  <button className="icon-btn sm" aria-label="Renomear esta pasta" title="Renomear esta pasta" onClick={() => rename(view.id)}><Icon name="pencil" size={14} /></button>
                  <button className="icon-btn sm danger" aria-label="Excluir esta pasta" title="Excluir esta pasta" onClick={() => askTrash([view.id])}><Icon name="trash" size={14} /></button>
                </>
              )}
            </div>
            <div className="muted small">
              {visible.length} {visible.length === 1 ? 'arquivo' : 'arquivos'}
              {subfolders.length ? ` · ${subfolders.length} ${subfolders.length === 1 ? 'pasta' : 'pastas'}` : ''}
            </div>
          </div>
          <label className="search">
            <Icon name="search" />
            <input type="search" placeholder="Buscar por nome…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar por nome" />
          </label>
          <button className="icon-btn bordered" aria-label="Atualizar" title="Recarregar do Drive" onClick={load}><Icon name="refresh" /></button>
          {editor ? (
            <>
              <button className="btn btn-secondary" onClick={() => newFolder()}><Icon name="folderPlus" />Nova pasta</button>
              <button className="btn btn-primary" onClick={pickFiles}><Icon name="upload" stroke={2.2} />Enviar arquivos</button>
            </>
          ) : (
            <span className="readonly-pill"><Icon name="eye" size={14} />Somente visualização</span>
          )}
        </header>

        {session.canUpgrade && (
          <div className="upgrade-bar">
            <Icon name="pencil" size={16} />
            <span className="grow">Sua conta pode organizar a biblioteca. Libere a edição para enviar, mover e editar arquivos.</span>
            <button className="btn btn-primary sm" onClick={enableEditing}>Ativar edição</button>
          </div>
        )}

        <div className="filterbar">
          {KINDS.map((k) => (
            <button key={k.id} className={'pill' + (kind === k.id ? ' on' : '')} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>
          ))}
          {tagFilter.map((t) => (
            <button key={t} className="pill tag-on" onClick={() => setTagFilter((f) => f.filter((x) => x !== t))} aria-label={`Remover filtro ${t}`}>
              Tag: {t} <Icon name="x" size={13} />
            </button>
          ))}
          <div className="grow" />
          <label className="ctl">Miniaturas
            <input type="range" min="110" max="260" value={thumb} onChange={(e) => setThumb(Number(e.target.value))} />
          </label>
          <label className="ctl">Ordenar
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name">Nome</option>
              <option value="new">Mais recentes</option>
              <option value="size">Tamanho</option>
              <option value="kind">Tipo</option>
            </select>
          </label>
        </div>

        <div className="content" onClick={(e) => { if (e.target === e.currentTarget) setSel([]); }}>
          {loading && <div className="state">Carregando arquivos do Drive…</div>}
          {loadError && (
            <div className="state error-box">
              <strong>Não deu pra carregar.</strong> {loadError}
              <button className="btn btn-secondary" onClick={load}>Tentar de novo</button>
            </div>
          )}
          {!loading && !loadError && (
            <>
              {empty && (
                <div className="state">
                  <div className="strong">{search || tagFilter.length || kind !== 'all' ? 'Nada encontrado com esses filtros' : 'Nada por aqui ainda'}</div>
                  <div className="muted small">
                    {search || tagFilter.length || kind !== 'all'
                      ? 'Tente limpar a busca ou os filtros.'
                      : editor ? 'Arraste arquivos para cá ou use "Enviar arquivos".' : 'O organizador ainda não colocou arquivos aqui.'}
                  </div>
                </div>
              )}
              <Grid files={visible} folders={subfolders} counts={counts} thumb={thumb} selected={sel}
                onClick={clickItem} onOpen={openItem} onOpenFolder={openFolder} onDropItems={moveTo} editor={editor} />
              {editor && view.type === 'folder' && (
                <div className="dropzone" onClick={pickFiles} role="button" tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && pickFiles()}>
                  <Icon name="upload" size={18} />
                  Arraste PNG, GIF ou WAV para cá para enviar para {currentFolderName}
                </div>
              )}
            </>
          )}
          {dragFiles && <div className="drop-overlay"><Icon name="upload" size={28} />Solte para enviar para {currentFolderName}</div>}
        </div>
      </main>

      <Inspector files={selectedFiles} editor={editor} pathOf={pathOf} allTags={tags.map((t) => t[0])}
        actions={{ download, rename, move: askMove, trash: askTrash, setTags, setNotes, addTagMany, view: setViewerId }} />

      {viewerFile && <Viewer file={viewerFile} onClose={() => setViewerId(null)} onPrev={() => step(-1)} onNext={() => step(1)} />}
      {dialog}

      {expired && (
        <div className="modal-back">
          <div className="modal" role="alertdialog" aria-label="Sessão expirada">
            <h2 className="modal-title">Sua sessão expirou</h2>
            <p className="modal-text">O login do Google dura cerca de 1 hora. Entre de novo para continuar de onde parou.</p>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={logout}>Sair</button>
              <button className="btn btn-primary" onClick={relogin}>Entrar de novo</button>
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
