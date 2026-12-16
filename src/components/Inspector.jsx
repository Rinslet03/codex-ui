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

export default function Inspector({ files, editor, pathOf, allTags, actions }) {
  if (files.length === 0) {
    return (
      <aside className="inspector">
        <div className="empty-side">Select a file to see its details.<br /><span className="muted small">Ctrl/Shift + click selects several.</span></div>
      </aside>
    );
  }

  if (files.length > 1) {
    const ids = files.map((f) => f.id);
    const total = files.reduce((s, f) => s + f.size, 0);
    return (
      <aside className="inspector">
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
