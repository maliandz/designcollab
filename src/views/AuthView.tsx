import { useState, type FormEvent } from 'react';
import { ArrowRight, Asterisk, Loader2 } from 'lucide-react';
import { ROLE_OPTIONS, ROLES } from '../roles';
import { useApp } from '../store';
import type { RoleId } from '../types';

const AUTH_NOTICES: Record<string, string> = {
  unconfigured:
    'La connexion Google n’est pas encore configurée sur cette installation. Utilisez votre adresse e-mail.',
  denied: 'Connexion Google annulée.',
  invalid: 'La connexion Google a expiré. Réessayez.',
  failed: 'La connexion Google a échoué. Réessayez.',
};

type Mode = 'signin' | 'signup';

export function AuthView() {
  const { signInWithGoogle, signIn, signInDemo, reload } = useApp();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleId>('directeur');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  // The demo door comes first: the real account forms stay folded away.
  const [showReal, setShowReal] = useState(false);

  const noticeKey = new URLSearchParams(window.location.search).get('auth');
  const notice = noticeKey ? AUTH_NOTICES[noticeKey] : undefined;

  async function enterDemo() {
    setError('');
    setDemoBusy(true);
    try {
      const ok = await signInDemo();
      if (!ok) setError('Impossible d’ouvrir la démo. Réessayez.');
    } finally {
      setDemoBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response = await fetch(
        mode === 'signup' ? '/api/auth/signup' : '/api/auth/login',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(
            mode === 'signup'
              ? { name, email, password, role }
              : { email, password },
          ),
        },
      );
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(body.error ?? 'Connexion impossible.');
        return;
      }
      await reload();
    } catch {
      setError('Connexion impossible. Vérifiez votre réseau.');
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError('');
  }

  return (
    <div className="auth">
      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-brand">
            <span className="auth-brand-mark">
              <Asterisk size={19} strokeWidth={2.2} />
            </span>
            <span className="auth-brand-name">DesignCollab</span>
          </div>

          <div className="auth-card-head">
            <h1>Entrer dans DesignCollab</h1>
            <p>
              Ouvrez la démo de l’espace de travail. Aucun compte, aucun mot de
              passe.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-block"
            id="auth-demo"
            onClick={() => void enterDemo()}
            disabled={demoBusy}
          >
            {demoBusy ? <Loader2 size={15} className="spin" /> : null}
            Entrer en démo
            {!demoBusy && <ArrowRight size={15} />}
          </button>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <div className="auth-divider">
            <span>ou</span>
          </div>

          <button
            type="button"
            className="auth-link"
            onClick={() => {
              setShowReal((open) => !open);
              setError('');
            }}
          >
            {showReal
              ? 'Masquer la connexion avec un compte'
              : 'Connexion avec un compte réel'}
          </button>

          {showReal && (
            <>
              {notice && (
                <div className="auth-notice" role="status">
                  {notice}
                </div>
              )}

              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  className={`auth-tab${mode === 'signin' ? ' active' : ''}`}
                  onClick={() => switchMode('signin')}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  className={`auth-tab${mode === 'signup' ? ' active' : ''}`}
                  onClick={() => switchMode('signup')}
                >
                  Inscription
                </button>
              </div>

              <form className="auth-form" onSubmit={submit}>
                {mode === 'signup' && (
                  <div className="field">
                    <label className="field-label" htmlFor="auth-name">
                      Nom complet
                    </label>
                    <input
                      id="auth-name"
                      className="input"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Aminata Diallo"
                      autoComplete="name"
                      required
                    />
                  </div>
                )}

                <div className="field">
                  <label className="field-label" htmlFor="auth-email">
                    Adresse e-mail
                  </label>
                  <input
                    id="auth-email"
                    className="input"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="vous@entreprise.com"
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="auth-password">
                    Mot de passe
                  </label>
                  <input
                    id="auth-password"
                    className="input"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === 'signup' ? '8 caractères minimum' : '••••••••'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                  />
                </div>

                {mode === 'signup' && (
                  <div className="field">
                    <label className="field-label" htmlFor="auth-role">
                      Votre rôle
                    </label>
                    <select
                      id="auth-role"
                      className="select"
                      value={role}
                      onChange={(event) => setRole(event.target.value as RoleId)}
                    >
                      {ROLE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {ROLES[option].label}
                        </option>
                      ))}
                    </select>
                    <span className="field-hint">{ROLES[role].tagline}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary btn-block"
                  disabled={busy}
                >
                  {busy && <Loader2 size={15} className="spin" />}
                  {mode === 'signin' ? 'Se connecter' : 'Créer mon compte'}
                  {!busy && <ArrowRight size={15} />}
                </button>
              </form>

              <div className="auth-divider">
                <span>ou</span>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={signInWithGoogle}
              >
                <span className="provider-mark" aria-hidden="true">
                  G
                </span>
                Continuer avec Google
              </button>

              <button
                type="button"
                className="auth-link"
                onClick={signIn}
              >
                Continuer avec Freebuff (GitHub ou Apple)
              </button>
            </>
          )}

          <p className="auth-legal">
            La démo ouvre tous les outils avec le rôle Directeur. Vos changes
            restent dans l’espace de travail partagé.
          </p>
        </div>
      </main>
    </div>
  );
}
