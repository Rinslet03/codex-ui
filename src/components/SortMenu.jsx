import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

const OPTIONS = [
  { id: 'name', label: 'Name' },
  { id: 'new', label: 'Newest first' },
  { id: 'size', label: 'Largest first' },
  { id: 'kind', label: 'Type' },
];

// Small dropdown for sorting, styled to match the app (instead of the browser's select).
export default function SortMenu({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const current = OPTIONS.find((o) => o.id === value) || OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <div className="menu" ref={box}>
      <button className={'menu-btn' + (open ? ' open' : '')} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="sort" size={15} />
        <span className="muted">Sort</span>
        <span>{current.label}</span>
        <Icon name="chevronDown" size={14} className="menu-caret" />
      </button>
      {open && (
        <div className="menu-pop" role="listbox" aria-label="Sort by">
          {OPTIONS.map((o) => (
            <button key={o.id} role="option" aria-selected={o.id === value} className={'menu-item' + (o.id === value ? ' on' : '')}
              onClick={() => { onChange(o.id); setOpen(false); }}>
              <span className="grow">{o.label}</span>
              {o.id === value && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
