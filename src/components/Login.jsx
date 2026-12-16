import { CONFIG } from '../config.js';
import Icon from './Icon.jsx';

export default function Login({ onLogin, error, busy }) {
  return (
    <div className="login">
      <div className="login-card">
        <div className="brand brand-lg">
          <div className="brand-mark"><Icon name="book" size={26} stroke={2.2} /></div>
          <div>
            <div className="brand-name">{CONFIG.APP_NAME}</div>
            <div className="brand-sub">{CONFIG.GAME_NAME}</div>
          </div>
        </div>
        <p className="login-text">The team's asset library. Sign in with your Google account to view, listen to and download files.</p>
        <button className="btn btn-primary btn-lg" disabled={busy} onClick={onLogin}>
          {busy ? 'Signing in…' : 'Sign in with Google'}
        </button>
        {error && <div className="login-error" role="alert">{error}</div>}
      </div>
    </div>
  );
}
