import { useEffect, useState } from 'react';
import { getObjectUrl } from '../media.js';
import Icon from './Icon.jsx';

// Visualizador em tela cheia com zoom sem borrar (bom para pixel art).
export default function Viewer({ file, onClose, onPrev, onNext }) {
  const [url, setUrl] = useState(null);
  const [zoom, setZoom] = useState(null); // null = ajustar à tela
  const [nat, setNat] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let alive = true;
    setUrl(null); setZoom(null);
    getObjectUrl(file.id).then((u) => alive && setUrl(u)).catch(() => {});
    return () => { alive = false; };
  }, [file.id]);

  useEffect(() => {
    function key(e) {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') onPrev();
      else if (e.key === 'ArrowRight') onNext();
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(64, (z || fit()) * 2));
      else if (e.key === '-') setZoom((z) => Math.max(0.25, (z || fit()) / 2));
      else if (e.key === '0') setZoom(null);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  function fit() {
    if (!nat.w) return 1;
    return Math.max(0.1, Math.min((window.innerWidth - 160) / nat.w, (window.innerHeight - 160) / nat.h));
  }
  // Ajustar: usa um zoom inteiro quando a imagem é pequena (pixel art fica nítida).
  const f0 = fit();
  const s = zoom ?? (f0 >= 1 ? Math.floor(f0) : f0);

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={file.name} onClick={onClose}>
      <div className="viewer-bar" onClick={(e) => e.stopPropagation()}>
        <span className="ellipsis strong">{file.name}</span>
        <span className="muted small">{nat.w ? `${nat.w}×${nat.h} px · ${Math.round(s * 100)}%` : ''}</span>
        <div className="grow" />
        <button className="icon-btn" aria-label="Diminuir zoom" onClick={() => setZoom(Math.max(0.25, s / 2))}><Icon name="zoomOut" /></button>
        <button className="btn btn-ghost sm" onClick={() => setZoom(null)}>Ajustar</button>
        <button className="btn btn-ghost sm" onClick={() => setZoom(1)}>100%</button>
        <button className="icon-btn" aria-label="Aumentar zoom" onClick={() => setZoom(Math.min(64, s * 2))}><Icon name="zoomIn" /></button>
        <button className="icon-btn" aria-label="Fechar" onClick={onClose}><Icon name="x" /></button>
      </div>
      <button className="viewer-nav left" aria-label="Anterior" onClick={(e) => { e.stopPropagation(); onPrev(); }}><Icon name="left" size={22} /></button>
      <div className="viewer-stage checker" onClick={(e) => e.stopPropagation()}>
        {url && (
          <img src={url} alt={file.name} className="pixel"
            onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            style={nat.w ? { width: nat.w * s, height: nat.h * s } : { visibility: 'hidden' }} />
        )}
      </div>
      <button className="viewer-nav right" aria-label="Próximo" onClick={(e) => { e.stopPropagation(); onNext(); }}><Icon name="right" size={22} /></button>
    </div>
  );
}
