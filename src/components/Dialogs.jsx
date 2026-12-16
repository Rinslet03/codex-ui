import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

function Modal({ title, children, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <h2 className="modal-title">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function PromptDialog({ title, label, initial = '', confirm = 'Salvar', onConfirm, onClose }) {
  const [v, setV] = useState(initial);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.focus();
    const dot = initial.lastIndexOf('.');
    el.setSelectionRange(0, dot > 0 ? dot : initial.length);
  }, [initial]);
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onConfirm(v.trim()); onClose(); } }}>
        <label className="field-label">{label}
          <input ref={ref} className="input" value={v} onChange={(e) => setV(e.target.value)} />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={!v.trim()}>{confirm}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmDialog({ title, text, confirm = 'Confirmar', danger, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="modal-text">{text}</p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className={'btn ' + (danger ? 'btn-danger' : 'btn-primary')} autoFocus onClick={() => { onConfirm(); onClose(); }}>{confirm}</button>
      </div>
    </Modal>
  );
}

export function MoveDialog({ count, rootId, childrenOf, blocked, onConfirm, onClose }) {
  const [target, setTarget] = useState(null);
  const rows = [];
  (function walk(id, depth) {
    for (const f of childrenOf(id)) {
      rows.push({ f, depth });
      walk(f.id, depth + 1);
    }
  })(rootId, 1);
  return (
    <Modal title={`Mover ${count} ${count === 1 ? 'item' : 'itens'} para…`} onClose={onClose}>
      <div className="folder-pick">
        <button className={'pick-row' + (target === rootId ? ' on' : '')} onClick={() => setTarget(rootId)} disabled={blocked.has(rootId)}>
          <Icon name="book" size={16} />Raiz (fora de pastas)
        </button>
        {rows.map(({ f, depth }) => (
          <button key={f.id} className={'pick-row' + (target === f.id ? ' on' : '')} style={{ paddingLeft: 10 + depth * 16 }}
            disabled={blocked.has(f.id)} onClick={() => setTarget(f.id)}>
            <Icon name="folder" size={16} />{f.name}
          </button>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" disabled={!target} onClick={() => { onConfirm(target); onClose(); }}>Mover</button>
      </div>
    </Modal>
  );
}
