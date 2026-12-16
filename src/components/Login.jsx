import { CONFIG, DEMO } from '../config.js';
import Icon from './Icon.jsx';

export default function Login({ onLogin, error, busy }) {
  const last = (() => { try { return JSON.parse(localStorage.getItem('bau:lastMode')); } catch { return null; } })();
  return (
    <div className="login">
      <div className="login-card">
        <div className="brand brand-lg">
          <div className="brand-mark"><Icon name="chest" size={26} stroke={2.2} /></div>
          <div>
            <div className="brand-name">{CONFIG.APP_NAME}</div>
            <div className="brand-sub">{CONFIG.GAME_NAME}</div>
          </div>
        </div>
        <p className="login-text">Biblioteca de assets do grupo. Entre com a sua conta Google para ver, ouvir e baixar os arquivos.</p>
        {DEMO && (
          <div className="demo-note">
            <strong>Modo demonstração.</strong> O <code>src/config.js</code> ainda não tem Client ID e pasta, então os arquivos são exemplos e nada vai pro Drive.
          </div>
        )}
        <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => onLogin(DEMO ? false : last === 'editor')}>
          {DEMO ? 'Entrar no modo galeria' : 'Entrar com Google'}
        </button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => onLogin(true)}>
          {DEMO ? 'Entrar como organizador' : 'Sou o organizador (pede permissão de edição)'}
        </button>
        {DEMO && (
          <span className="login-hint">Os dois botões mostram como cada pessoa vê o app.</span>
        )}
        {error && <div className="login-error" role="alert">{error}</div>}
      </div>
    </div>
  );
}
