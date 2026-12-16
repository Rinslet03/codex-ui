import { useEffect, useRef, useState } from 'react';
import { getObjectUrl, fakeBars } from '../media.js';
import { fmtSize, fmtTime } from '../util.js';
import Icon from './Icon.jsx';

const DRAG = 'application/x-bau';

function useInView() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); }
    }, { rootMargin: '300px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}

export function Thumb({ file, large }) {
  const [ref, seen] = useInView();
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  const isImg = file.kind === 'image' || file.kind === 'gif';
  useEffect(() => {
    if (!seen || !isImg) return;
    let alive = true;
    getObjectUrl(file.id).then((u) => alive && setUrl(u)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [seen, isImg, file.id]);

  const small = !file.w || file.w <= 256;
  if (file.isFolder) {
    return <div ref={ref} className="thumb folder-thumb"><Icon name="folder" size={44} stroke={1.6} /></div>;
  }
  return (
    <div ref={ref} className={'thumb' + (isImg ? ' checker' : ' tile-' + file.kind)}>
      {isImg && url && !failed && <img src={url} alt="" draggable={false} className={small ? 'pixel' : ''} onError={() => setFailed(true)} />}
      {isImg && !url && !failed && <div className="skeleton" />}
      {file.kind === 'audio' && (
        <div className="bars" aria-hidden="true">
          {fakeBars(file.id, large ? 40 : 18).map((h, i) => <div key={i} style={{ height: `${h * 100}%` }} />)}
        </div>
      )}
      {(file.kind === 'other' || failed) && <div className="ext-big">{file.ext || '?'}</div>}
    </div>
  );
}

function FolderCard({ folder, count, onOpen, onDropItems, editor }) {
  const [over, setOver] = useState(false);
  return (
    <button
      className={'card folder-card' + (over ? ' drop' : '')}
      onClick={() => onOpen(folder.id)}
      draggable={editor}
      onDragStart={(e) => e.dataTransfer.setData(DRAG, JSON.stringify([folder.id]))}
      onDragOver={(e) => { if (editor && e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const d = e.dataTransfer.getData(DRAG); if (d) { e.preventDefault(); e.stopPropagation(); onDropItems(JSON.parse(d), folder.id); } }}
    >
      <div className="thumb folder-thumb"><Icon name="folder" size={44} stroke={1.6} /></div>
      <div className="card-text">
        <div className="card-name ellipsis">{folder.name}</div>
        <div className="card-meta">{count} {count === 1 ? 'file' : 'files'}</div>
      </div>
    </button>
  );
}

export default function Grid({ files, folders, counts, thumb, selected, onClick, onOpen, onOpenFolder, onDropItems, editor }) {
  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${thumb}px, 1fr))` }}>
      {folders.map((f) => (
        <FolderCard key={f.id} folder={f} count={counts.get(f.id) || 0} onOpen={onOpenFolder} onDropItems={onDropItems} editor={editor} />
      ))}
      {files.map((f) => {
        const on = selected.includes(f.id);
        const meta = f.isFolder ? 'Folder' : f.kind === 'audio'
          ? fmtSize(f.size)
          : [f.w && f.h ? `${f.w}×${f.h}` : null, fmtSize(f.size)].filter(Boolean).join(' · ');
        return (
          <button
            key={f.id}
            className={'card' + (on ? ' selected' : '')}
            aria-pressed={on}
            onClick={(e) => onClick(e, f.id)}
            onDoubleClick={() => onOpen(f.id)}
            draggable={editor}
            onDragStart={(e) => {
              const ids = on ? selected : [f.id];
              e.dataTransfer.setData(DRAG, JSON.stringify(ids));
              e.dataTransfer.effectAllowed = 'move';
            }}
          >
            <div className="thumb-wrap">
              <Thumb file={f} />
              {!f.isFolder && <span className={'badge badge-' + f.kind}>{f.ext || '—'}</span>}
            </div>
            <div className="card-text">
              <div className="card-name ellipsis" title={f.name}>{f.name}</div>
              <div className="card-meta">{meta}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export { fmtTime };
