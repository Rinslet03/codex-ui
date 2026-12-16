import { useEffect, useRef, useState } from 'react';
import { getObjectUrl, getPeaks } from '../media.js';
import { fmtTime } from '../util.js';
import Icon from './Icon.jsx';

export default function AudioPlayer({ file }) {
  const audio = useRef(null);
  const [url, setUrl] = useState(null);
  const [peaks, setPeaks] = useState(null);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setUrl(null); setPeaks(null); setTime(0); setPlaying(false); setError('');
    getObjectUrl(file.id).then((u) => alive && setUrl(u)).catch((e) => alive && setError(e.message));
    getPeaks(file.id, 64).then((p) => { if (alive) { setPeaks(p.peaks); setDuration((d) => d || p.duration); } }).catch(() => {});
    return () => { alive = false; };
  }, [file.id]);

  function toggle() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play(); else a.pause();
  }
  function seek(e) {
    const a = audio.current;
    if (!a || !duration) return;
    const r = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - r.left) / r.width) * duration;
  }

  const progress = duration ? time / duration : 0;
  const bars = peaks || Array.from({ length: 64 }, () => 0.08);
  return (
    <div className="player">
      {url && (
        <audio ref={audio} src={url} preload="auto"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (isFinite(d) && d > 0) setDuration(d); }} />
      )}
      <div className="wave" onClick={seek} role="presentation">
        {bars.map((h, i) => (
          <div key={i} style={{ height: `${Math.max(6, h * 100)}%`, background: i / bars.length < progress ? '#b98cff' : '#4a4d57' }} />
        ))}
      </div>
      <div className="player-row">
        <button className="play-btn" onClick={toggle} disabled={!url} aria-label={playing ? 'Pausar' : 'Tocar'}>
          <Icon name={playing ? 'pause' : 'play'} size={18} />
        </button>
        <span className="mono">{fmtTime(time)} / {fmtTime(duration)}</span>
        {!url && !error && <span className="muted small">carregando…</span>}
        {error && <span className="error small">{error}</span>}
      </div>
    </div>
  );
}
