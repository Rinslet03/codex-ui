import { useEffect, useState } from 'react';
import { Thumb } from './Grid.jsx';
import AudioPlayer from './AudioPlayer.jsx';
import Icon from './Icon.jsx';
import { fmtDate, fmtSize, tagColor, cleanTag, KIND_LABEL } from '../util.js';

function TagEditor({ tags, allTags, editor, onChange }) {
  const [text, setText] = useState('');
  function addTag() {
    const t = cleanTag(text);
    setText('');
    if (t && !tags.includes(t)) onChange([...tags, t]);
  }
  return (
    <div>
      <div className="section-title">Tags</div>
      <div className="chips">
        {tags.map((t) => (
          <span key={t} className="chip">
            <span className="dot" style={{ background: tagColor(t) }} />{t}
            {editor && (
              <button className="chip-x" aria-label={`Remove tag ${t}`} onClick={() => onChange(tags.filter((x) => x !== t))}>
                <Icon name="x" size={12} />
              </button>
            )}
          </span>
        ))}
        {!editor && tags.length === 0 && <span className="muted small">No tags</span>}
      </div>
      {editor && (
        <form className="tag-form" onSubmit={(e) => { e.preventDefault(); addTag(); }}>
          <input list="bau-tags" value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Add a tag and press Enter" aria-label="Add tag" className="input" />
          <datalist id="bau-tags">{allTags.filter((t) => !tags.includes(t)).map((t) => <option key={t} value={t} />)}</datalist>
        </form>
      )}
    </div>
  );
}

function Notes({ file, editor, onSave }) {
  const [text, setText] = useState(file.notes);
  useEffect(() => setText(file.notes), [file.id, file.notes]);
  return (
    <div>
      <div className="section-title">Notes</div>
      {editor ? (
        <textarea className="input textarea" value={text} placeholder="Write a note for the team…"
          aria-label="File notes" onChange={(e) => setText(e.target.value)}
          onBlur={() => text !== file.notes && onSave(text)} />
      ) : (
        <p className="notes">{file.notes || <span className="muted">No notes.</span>}</p>
      )}
    </div>
  );
}

const KIND_ROWS = [
  ['image', 'Images', '#d5dbe4'],
  ['gif', 'GIFs', '#3ccfcf'],
  ['audio', 'Audio', '#b98cff'],
  ['other', 'Other', '#8b8e96'],
];

// What the panel shows when nothing is selected: the folder or view on screen.
function FolderInfo({ info, tagFilter, editor, actions }) {
  const kinds = KIND_ROWS.filter(([k]) => info.byKind[k] > 0);
  const rows = [];
  if (info.isFolder) {
    rows.push(['Files here', info.direct]);
    rows.push(['Subfolders', info.subfolders]);
  }
  rows.push([info.isFolder ? 'Total files' : 'Files', info.total]);
  if (info.isTrash) rows.push(['Folders', info.trashFolders]);
  rows.push(['Total size', fmtSize(info.size)]);
  if (info.folder) {
    rows.push(['Created', fmtDate(info.folder.created)]);
    rows.push(['Modified', fmtDate(info.folder.modified)]);
  }
  return (
    <aside className="inspector">
      <div>
        <h2 className="insp-title break">{info.title}</h2>
        {info.folder && info.path !== 'Root' && <div className="muted small">In {info.path}</div>}
        {info.isRoot && <div className="muted small">The whole library</div>}
      </div>

      {editor && info.isFolder && (
        info.folder ? (
          <div className="action-grid">
            <button className="btn btn-tile" onClick={actions.upload}><Icon name="upload" />Upload</button>
            <button className="btn btn-tile" onClick={() => actions.rename(info.folder.id)}><Icon name="pencil" />Rename</button>
            <button className="btn btn-tile danger" onClick={() => actions.trash([info.folder.id])}><Icon name="trash" />Delete</button>
          </div>
        ) : (
          <div className="action-grid two">
            <button className="btn btn-tile" onClick={actions.upload}><Icon name="upload" />Upload</button>
            <button className="btn btn-tile" onClick={actions.newFolder}><Icon name="folderPlus" />New folder</button>
          </div>
        )
      )}

      <dl className="info">
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>

      {kinds.length > 0 && (
        <div>
          <div className="section-title">By type</div>
          <div className="kind-bar" aria-hidden="true">
            {kinds.map(([k, , c]) => <div key={k} style={{ flex: info.byKind[k], background: c }} />)}
          </div>
          <dl className="info kind-list">
            {kinds.map(([k, label, c]) => (
              <div key={k}><dt><span className="dot" style={{ background: c }} />{label}</dt><dd>{info.byKind[k]}</dd></div>
            ))}
          </dl>
        </div>
      )}

      {info.tags.length > 0 && (
        <div>
          <div className="section-title">Tags in here</div>
          <div className="chips">
            {info.tags.map(([t, n]) => (
              <button key={t} className={'chip chip-btn' + (tagFilter.includes(t) ? ' on' : '')} onClick={() => actions.toggleTag(t)}
                aria-pressed={tagFilter.includes(t)} title={`Filter by ${t}`}>
                <span className="dot" style={{ background: tagColor(t) }} />{t}<span className="muted">{n}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="muted small">
        {info.isTrash
          ? 'Select an item to restore it or delete it forever. Google Drive deletes items in the trash forever after 30 days.'
          : 'Select a file to see its details.'}
      </div>
    </aside>
  );
}

// Details of items in the trash: only restore or delete forever.
function TrashPanel({ files, pathOf, actions }) {
  const ids = files.map((f) => f.id);
  const one = files.length === 1 ? files[0] : null;
  const size = files.reduce((s, f) => s + f.size, 0);
  return (
    <aside className="inspector">
      <button className="icon-btn insp-close" aria-label="Close details" title="Close (Esc)" onClick={actions.close}><Icon name="x" size={16} /></button>
      {one && <div className="preview"><Thumb key={one.id} file={one} large /></div>}
      <div>
        <h2 className="insp-title break">{one ? one.name : `${files.length} items selected`}</h2>
        {one && <div className="muted small">Was in {pathOf(one)}</div>}
      </div>
      <button className="btn btn-primary btn-block" onClick={() => actions.restore(ids)}>
        <Icon name="refresh" size={16} stroke={2.2} />Restore
      </button>
      <button className="btn btn-danger-ghost btn-block" onClick={() => actions.deleteForever(ids)}>
        <Icon name="trash" size={16} />Delete forever
      </button>
      {size > 0 && <dl className="info"><div><dt>Size</dt><dd>{fmtSize(size)}</dd></div></dl>}
      <div className="muted small">Restoring puts items back where they were. Google Drive deletes items in the trash forever after 30 days.</div>
    </aside>
  );
}

export default function Inspector({ files, trashMode, folderInfo, tagFilter, editor, pathOf, allTags, actions }) {
  if (files.length === 0) {
    return <FolderInfo info={folderInfo} tagFilter={tagFilter} editor={editor} actions={actions} />;
  }
  if (trashMode) return <TrashPanel files={files} pathOf={pathOf} actions={actions} />;

  if (files.length > 1) {
    const ids = files.map((f) => f.id);
    const total = files.reduce((s, f) => s + f.size, 0);
    return (
      <aside className="inspector">
        <button className="icon-btn insp-close" aria-label="Close details" title="Close (Esc)" onClick={actions.close}><Icon name="x" size={16} /></button>
        <h2 className="insp-title">{files.length} files selected</h2>
        <div className="muted small">{fmtSize(total)} in total</div>
        <button className="btn btn-primary btn-block" onClick={() => actions.download(ids)}>
          <Icon name="download" size={16} stroke={2.2} />Download .zip
        </button>
        {editor && (
          <>
            <div className="action-grid two">
              <button className="btn btn-tile" onClick={() => actions.move(ids)}><Icon name="move" />Move</button>
              <button className="btn btn-tile danger" onClick={() => actions.trash(ids)}><Icon name="trash" />Delete</button>
            </div>
            <TagEditor tags={[]} allTags={allTags} editor onChange={(t) => t[0] && actions.addTagMany(ids, t[0])} />
            <div className="muted small">The tag you type is added to every selected file.</div>
          </>
        )}
      </aside>
    );
  }

  const f = files[0];
  const rows = [
    ['Type', f.kind === 'gif' ? 'Animated GIF' : `${KIND_LABEL[f.kind]}${f.ext ? ' ' + f.ext : ''}`],
    f.w && f.h ? ['Dimensions', `${f.w}×${f.h} px`] : null,
    ['Size', fmtSize(f.size)],
    ['Uploaded', fmtDate(f.created)],
    ['Modified', fmtDate(f.modified)],
  ].filter(Boolean);

  return (
    <aside className="inspector">
      <button className="icon-btn insp-close" aria-label="Close details" title="Close (Esc)" onClick={actions.close}><Icon name="x" size={16} /></button>
      {f.kind === 'audio' ? (
        <div className="preview audio-preview"><AudioPlayer file={f} /></div>
      ) : (
        <button className="preview" onClick={() => actions.view(f.id)} aria-label="Open full screen"
          disabled={!(f.kind === 'image' || f.kind === 'gif')}>
          <Thumb key={f.id} file={f} large />
          {(f.kind === 'image' || f.kind === 'gif') && <span className="preview-hint"><Icon name="expand" size={14} />Full screen</span>}
        </button>
      )}

      <div>
        <h2 className="insp-title break">{f.name}</h2>
        <div className="muted small">{pathOf(f)}</div>
      </div>

      <button className="btn btn-primary btn-block" onClick={() => actions.download([f.id])}>
        <Icon name="download" size={16} stroke={2.2} />Download
      </button>

      {editor && (
        <div className="action-grid">
          <button className="btn btn-tile" onClick={() => actions.rename(f.id)}><Icon name="pencil" />Rename</button>
          <button className="btn btn-tile" onClick={() => actions.move([f.id])}><Icon name="move" />Move</button>
          <button className="btn btn-tile danger" onClick={() => actions.trash([f.id])}><Icon name="trash" />Delete</button>
        </div>
      )}

      <TagEditor tags={f.tags} allTags={allTags} editor={editor} onChange={(t) => actions.setTags(f.id, t)} />

      <dl className="info">
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>

      <Notes file={f} editor={editor} onSave={(t) => actions.setNotes(f.id, t)} />
    </aside>
  );
}
