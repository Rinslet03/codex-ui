import { useState } from 'react';
import { CONFIG } from '../config.js';
import { tagColor } from '../util.js';
import Icon from './Icon.jsx';

const DRAG = 'application/x-bau';
const FOLDER_DRAG = 'application/x-bau-folder';

// Onde o ponteiro está sobre a linha: borda de cima/baixo reordena, meio coloca dentro.
function zoneOf(e, isFolderDrag) {
  if (!isFolderDrag) return 'into';
  const r = e.currentTarget.getBoundingClientRect();
  const y = (e.clientY - r.top) / r.height;
  return y < 0.3 ? 'before' : y > 0.7 ? 'after' : 'into';
}

function FolderRow(props) {
  const { folder, depth, view, setView, childrenOf, counts, expanded, toggle, onDropItems, onReorder, editor } = props;
  const [over, setOver] = useState(null);
  const subs = childrenOf(folder.id);
  const open = expanded.has(folder.id);
  const active = view.type === 'folder' && view.id === folder.id;
  return (
    <>
      <div
        className={'nav-row' + (active ? ' active' : '') + (over ? ' drop-' + over : '')}
        style={{ paddingLeft: 6 + depth * 16 }}
        draggable={editor}
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData(DRAG, JSON.stringify([folder.id]));
          e.dataTransfer.setData(FOLDER_DRAG, folder.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={(e) => {
          if (!editor || !e.dataTransfer.types.includes(DRAG)) return;
          e.preventDefault();
          setOver(zoneOf(e, e.dataTransfer.types.includes(FOLDER_DRAG)));
        }}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => {
          const zone = over;
          setOver(null);
          const d = e.dataTransfer.getData(DRAG);
          if (!d) return;
          e.preventDefault();
          const fid = e.dataTransfer.getData(FOLDER_DRAG);
          if (fid && (zone === 'before' || zone === 'after')) onReorder(fid, folder.id, zone);
          else onDropItems(JSON.parse(d), folder.id);
        }}
      >
        <button className="twisty" aria-label={open ? 'Recolher' : 'Expandir'} onClick={() => toggle(folder.id)}
          style={{ visibility: subs.length ? 'visible' : 'hidden' }}>
          <Icon name="chevron" size={14} style={{ transform: open ? 'rotate(90deg)' : 'none' }} />
        </button>
        <button className="nav-btn" onClick={() => setView({ type: 'folder', id: folder.id })}>
          <Icon name="folder" size={16} className="dim" />
          <span className="grow ellipsis">{folder.name}</span>
          <span className="count">{counts.get(folder.id) || ''}</span>
        </button>
      </div>
      {open && subs.map((f) => (
        <FolderRow key={f.id} {...props} folder={f} depth={depth + 1} />
      ))}
    </>
  );
}

export default function Sidebar(props) {
  const { rootId, view, setView, childrenOf, counts, totals, tags, tagFilter, toggleTag, user, editor, onNewFolder, onSignOut } = props;
  const views = [
    { type: 'all', label: 'Todos os assets', n: totals.all },
    { type: 'recent', label: 'Recentes (7 dias)', n: totals.recent },
    { type: 'untagged', label: 'Sem tags', n: totals.untagged },
  ];
  return (
    <aside className="sidebar">
      <button className="brand brand-btn" title="Voltar ao início" onClick={() => setView({ type: 'folder', id: rootId })}>
        <div className="brand-mark"><Icon name="book" size={20} stroke={2.2} /></div>
        <div>
          <div className="brand-name">{CONFIG.APP_NAME}</div>
          <div className="brand-sub">{CONFIG.GAME_NAME}</div>
        </div>
      </button>

      <nav aria-label="Biblioteca" className="nav">
        <div className="nav-title">Biblioteca</div>
        {views.map((v) => (
          <div key={v.type} className={'nav-row' + (view.type === v.type ? ' active' : '')}>
            <button className="nav-btn" onClick={() => setView({ type: v.type })}>
              <span className="grow">{v.label}</span><span className="count">{v.n}</span>
            </button>
          </div>
        ))}
      </nav>

      <nav aria-label="Pastas" className="nav">
        <div className="nav-title row-between">
          <span>Pastas</span>
          {editor && <button className="icon-btn sm" aria-label="Nova pasta" title="Nova pasta" onClick={onNewFolder}><Icon name="plus" size={15} /></button>}
        </div>
        {childrenOf(rootId).map((f) => (
          <FolderRow key={f.id} folder={f} depth={0} {...props} />
        ))}
      </nav>

      {tags.length > 0 && (
        <nav aria-label="Tags" className="nav">
          <div className="nav-title">Tags</div>
          {tags.map(([t, n]) => (
            <div key={t} className={'nav-row' + (tagFilter.includes(t) ? ' active' : '')}>
              <button className="nav-btn" onClick={() => toggleTag(t)} aria-pressed={tagFilter.includes(t)}>
                <span className="dot" style={{ background: tagColor(t) }} />
                <span className="grow ellipsis">{t}</span><span className="count">{n}</span>
              </button>
            </div>
          ))}
        </nav>
      )}

      <div className="profile">
        <div className="avatar" style={{ background: editor ? '#f4c542' : '#9cc0ff' }}>
          {(user.displayName || user.emailAddress || '?').trim()[0].toUpperCase()}
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="ellipsis strong">{user.displayName || user.emailAddress}</div>
          <div className="muted small">{editor ? 'Organizador · pode editar' : 'Visualizar e baixar'}</div>
        </div>
        <button className="icon-btn" aria-label="Sair" title="Sair" onClick={onSignOut}><Icon name="logout" size={16} /></button>
      </div>
    </aside>
  );
}
