import { useState } from 'react';
import { CONFIG } from '../config.js';
import { tagColor, loadPref, savePref } from '../util.js';
import Icon from './Icon.jsx';

const DRAG = 'application/x-bau';
const FOLDER_DRAG = 'application/x-bau-folder';

// Where the pointer is over the row: top/bottom edge reorders, middle nests inside.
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
        {Array.from({ length: depth }, (_, i) => (
          <span key={i} className="guide" style={{ left: 6 + i * 16 + 10 }} aria-hidden="true" />
        ))}
        <button className="twisty" aria-label={open ? 'Collapse' : 'Expand'} onClick={() => toggle(folder.id)}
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

// Header of a sidebar section: icon, title, optional count, actions and collapse toggle.
function SectionHead({ title, count, open, onToggle, children }) {
  return (
    <div className="side-title">
      {onToggle ? (
        <button className="side-label side-label-btn" onClick={onToggle} aria-expanded={open}>
          {title}
          {count != null && <span className="side-count">{count}</span>}
          <Icon name="chevron" size={11} className="side-chev" style={{ transform: open ? 'rotate(90deg)' : 'none' }} />
        </button>
      ) : (
        <span className="side-label">{title}</span>
      )}
      <div className="side-actions">{children}</div>
    </div>
  );
}

export default function Sidebar(props) {
  const { rootId, view, setView, childrenOf, counts, totals, trashCount, tags, tagFilter, toggleTag, user, editor, onNewFolder, onSignOut } = props;
  const views = [
    { type: 'all', label: 'All assets', n: totals.all, icon: 'grid' },
    { type: 'recent', label: 'Recent', n: totals.recent, icon: 'clock' },
    { type: 'untagged', label: 'Untagged', n: totals.untagged, icon: 'tag' },
    // Only people who can organize see the trash.
    ...(editor ? [{ type: 'trash', label: 'Trash', n: trashCount, icon: 'trash' }] : []),
  ];
  const [openTags, setOpenTags] = useState(() => loadPref('side:tags', true));
  const flip = (key, set) => set((v) => { savePref(key, !v); return !v; });

  return (
    <aside className="sidebar">
      <div className="side-head">
        <button className="brand brand-btn" title="Back to Home" onClick={() => setView({ type: 'folder', id: rootId })}>
          <div className="brand-mark"><Icon name="book" size={20} stroke={2.2} /></div>
          <div>
            <div className="brand-name">{CONFIG.APP_NAME}</div>
            <div className="brand-sub">{CONFIG.GAME_NAME}</div>
          </div>
        </button>
      </div>

      <div className="side-scroll">
        <nav aria-label="Library" className="side-section">
          <SectionHead title="Library" />
          {views.map((v) => (
            <div key={v.type} className={'nav-row' + (view.type === v.type ? ' active' : '')}>
              <button className="nav-btn" onClick={() => setView({ type: v.type })}>
                <Icon name={v.icon} size={15} className="dim" />
                <span className="grow">{v.label}</span><span className="count">{v.n || ''}</span>
              </button>
            </div>
          ))}
        </nav>

        <nav aria-label="Folders" className="side-section">
          <SectionHead title="Folders">
            {editor && <button className="icon-btn sm" aria-label="New folder" title="New folder" onClick={onNewFolder}><Icon name="plus" size={15} /></button>}
          </SectionHead>
          {childrenOf(rootId).map((f) => (
            <FolderRow key={f.id} folder={f} depth={0} {...props} />
          ))}
          {childrenOf(rootId).length === 0 && <div className="side-empty">No folders yet</div>}
        </nav>

        {tags.length > 0 && (
          <nav aria-label="Tags" className="side-section">
            <SectionHead title="Tags" count={tags.length} open={openTags} onToggle={() => flip('side:tags', setOpenTags)}>
              {tagFilter.length > 0 && (
                <button className="side-clear" onClick={() => tagFilter.forEach((t) => toggleTag(t))}>Clear</button>
              )}
            </SectionHead>
            {openTags && (
              <div className="tag-cloud">
                {tags.map(([t, n]) => {
                  const on = tagFilter.includes(t);
                  return (
                    <button key={t} className={'tag-chip' + (on ? ' on' : '')} onClick={() => toggleTag(t)} aria-pressed={on}>
                      <span className="dot" style={{ background: tagColor(t) }} />
                      {t}<span className="tag-n">{n}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </nav>
        )}
      </div>

      <div className="side-foot">
        <div className="profile">
          <div className="avatar-wrap">
            <div className="avatar" style={{ background: editor ? '#f4c542' : '#9cc0ff' }}>
              {(user.displayName || user.emailAddress || '?').trim()[0].toUpperCase()}
            </div>
            {editor && (
              <span className="crown" title="Organizer: can upload, edit and organize" aria-label="Organizer">
                <Icon name="crown" size={14} />
              </span>
            )}
          </div>
          <div className="profile-name strong" title={user.displayName || user.emailAddress}>
            {user.displayName || user.emailAddress}
          </div>
          <button className="icon-btn" aria-label="Sign out" title="Sign out" onClick={onSignOut}><Icon name="logout" size={16} /></button>
        </div>
      </div>
    </aside>
  );
}
