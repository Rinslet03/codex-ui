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
              <button className="chip-x" aria-label={`Remover tag ${t}`} onClick={() => onChange(tags.filter((x) => x !== t))}>
                <Icon name="x" size={12} />
              </button>
            )}
          </span>
        ))}
        {!editor && tags.length === 0 && <span className="muted small">Sem tags</span>}
      </div>
      {editor && (
        <form className="tag-form" onSubmit={(e) => { e.preventDefault(); addTag(); }}>
          <input list="bau-tags" value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Adicionar tag e Enter" aria-label="Adicionar tag" className="input" />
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
      <div className="section-title">Notas</div>
      {editor ? (
        <textarea className="input textarea" value={text} placeholder="Escreva uma nota para o grupo…"
          aria-label="Notas do arquivo" onChange={(e) => setText(e.target.value)}
          onBlur={() => text !== file.notes && onSave(text)} />
      ) : (
        <p className="notes">{file.notes || <span className="muted">Sem notas.</span>}</p>
      )}
    </div>
  );
}

export default function Inspector({ files, editor, pathOf, allTags, actions }) {
  if (files.length === 0) {
    return (
      <aside className="inspector">
        <div className="empty-side">Selecione um arquivo para ver os detalhes.<br /><span className="muted small">Ctrl/Shift + clique seleciona vários.</span></div>
      </aside>
    );
  }

  if (files.length > 1) {
    const ids = files.map((f) => f.id);
    const total = files.reduce((s, f) => s + f.size, 0);
    return (
      <aside className="inspector">
        <h2 className="insp-title">{files.length} arquivos selecionados</h2>
        <div className="muted small">{fmtSize(total)} no total</div>
        <button className="btn btn-primary btn-block" onClick={() => actions.download(ids)}>
          <Icon name="download" size={16} stroke={2.2} />Baixar .zip
        </button>
        {editor && (
          <>
            <div className="action-grid two">
              <button className="btn btn-tile" onClick={() => actions.move(ids)}><Icon name="move" />Mover</button>
              <button className="btn btn-tile danger" onClick={() => actions.trash(ids)}><Icon name="trash" />Excluir</button>
            </div>
            <TagEditor tags={[]} allTags={allTags} editor onChange={(t) => t[0] && actions.addTagMany(ids, t[0])} />
            <div className="muted small">A tag digitada é adicionada a todos os selecionados.</div>
          </>
        )}
      </aside>
    );
  }

  const f = files[0];
  const rows = [
    ['Tipo', f.kind === 'gif' ? 'GIF animado' : `${KIND_LABEL[f.kind]}${f.ext ? ' ' + f.ext : ''}`],
    f.w && f.h ? ['Dimensões', `${f.w}×${f.h} px`] : null,
    ['Tamanho', fmtSize(f.size)],
    ['Enviado em', fmtDate(f.created)],
    ['Modificado em', fmtDate(f.modified)],
  ].filter(Boolean);

  return (
    <aside className="inspector">
      {f.kind === 'audio' ? (
        <div className="preview audio-preview"><AudioPlayer file={f} /></div>
      ) : (
        <button className="preview" onClick={() => actions.view(f.id)} aria-label="Abrir em tela cheia"
          disabled={!(f.kind === 'image' || f.kind === 'gif')}>
          <Thumb key={f.id} file={f} large />
          {(f.kind === 'image' || f.kind === 'gif') && <span className="preview-hint"><Icon name="expand" size={14} />Tela cheia</span>}
        </button>
      )}

      <div>
        <h2 className="insp-title break">{f.name}</h2>
        <div className="muted small">{pathOf(f)}</div>
      </div>

      <button className="btn btn-primary btn-block" onClick={() => actions.download([f.id])}>
        <Icon name="download" size={16} stroke={2.2} />Baixar
      </button>

      {editor && (
        <div className="action-grid">
          <button className="btn btn-tile" onClick={() => actions.rename(f.id)}><Icon name="pencil" />Renomear</button>
          <button className="btn btn-tile" onClick={() => actions.move([f.id])}><Icon name="move" />Mover</button>
          <button className="btn btn-tile danger" onClick={() => actions.trash([f.id])}><Icon name="trash" />Excluir</button>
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
