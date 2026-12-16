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
        <p className="login-text">Biblioteca de assets do grupo. Entre com a sua conta Google para ver, ouvir e baixar os arquivos.</p>
        <button className="btn btn-primary btn-lg" disabled={busy} onClick={onLogin}>
          {busy ? 'Entrando…' : 'Entrar com Google'}
        </button>
        {error && <div className="login-error" role="alert">{error}</div>}
      </div>
    </div>
  );
}
