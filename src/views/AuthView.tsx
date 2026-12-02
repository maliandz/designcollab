import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Asterisk,
  FolderKanban,
  LayoutDashboard,
  Lock,
  Mail,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { DEMO_CREDENTIALS } from '../seed';
import { useApp } from '../store';

type Mode = 'login' | 'signup';

export function AuthView() {
  const { login, signup } = useApp();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function switchMode(next: Mode) {
    setMode(next);
    setError('');
    setPassword('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result =
      mode === 'login' ? login(email, password) : signup(name, email, password);
    if (!result.ok) {
      setError(result.error ?? 'Une erreur est survenue.');
    }
  }

  function fillDemo() {
    setMode('login');
    setError('');
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
  }

  return (
    <div className="auth">
      <aside className="auth-art">
        <div className="auth-art-inner">
          <div className="auth-logo">
            <span className="brand-mark">
              <Asterisk size={21} strokeWidth={2.4} />
            </span>
            <div>
              <span className="auth-logo-name">DesignCollab</span>
              <span className="auth-logo-sub">Édition Bureau</span>
            </div>
          </div>

          <div>
            <h1 className="auth-art-title">
              Toute votre activité créative, dans une seule fenêtre.
            </h1>
            <p className="auth-art-text">
              Projets, tâches, fichiers et clients réunis dans un espace de travail
              pensé comme une application de bureau.
            </p>
            <div className="auth-points">
              <div className="auth-point">
                <span className="auth-point-icon">
                  <LayoutDashboard size={14} />
                </span>
                <span>Un tableau de bord clair : projets, échéances et activité.</span>
              </div>
              <div className="auth-point">
                <span className="auth-point-icon">
                  <FolderKanban size={14} />
                </span>
                <span>Des fiches projet complètes, des tâches et des fichiers liés.</span>
              </div>
              <div className="auth-point">
                <span className="auth-point-icon">
                  <Sparkles size={14} />
                </span>
                <span>Une interface inspirée des outils de collaboration, en bleu.</span>
              </div>
            </div>
          </div>
        </div>
        <div className="auth-footnote">
          DesignCollab Édition Bureau · Version 1.0.0 — Espace de démonstration inclus.
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-head">
            <h1>{mode === 'login' ? 'Connexion' : 'Créer un compte'}</h1>
            <p>
              {mode === 'login'
                ? 'Retrouvez votre espace de travail et poursuivez vos projets.'
                : 'Ouvrez votre espace de travail en quelques secondes.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentification">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab${mode === 'login' ? ' active' : ''}`}
              onClick={() => switchMode('login')}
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
              Créer un compte
            </button>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {mode === 'signup' && (
              <div className="input-wrap">
                <UserRound size={16} />
                <input
                  className="input"
                  type="text"
                  aria-label="Nom complet"
                  placeholder="Nom complet"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
            )}
            <div className="input-wrap">
              <Mail size={16} />
              <input
                className="input"
                type="email"
                aria-label="Adresse e-mail"
                placeholder="Adresse e-mail"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="input-wrap">
              <Lock size={16} />
              <input
                className="input"
                type="password"
                aria-label="Mot de passe"
                placeholder="Mot de passe"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>

            {error && (
              <div className="auth-error" role="alert">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block">
              {mode === 'login' ? 'Se connecter' : 'Créer mon espace'}
              <ArrowRight size={16} />
            </button>
          </form>

          {mode === 'login' && (
            <div className="auth-demo">
              <div className="auth-demo-title">Accès de démonstration</div>
              <p>
                <code>{DEMO_CREDENTIALS.email}</code> ·{' '}
                <code>{DEMO_CREDENTIALS.password}</code>
              </p>
              <button type="button" onClick={fillDemo}>
                Remplir le compte de démonstration
                <ArrowRight size={12} />
              </button>
            </div>
          )}

          <div className="auth-switch">
            {mode === 'login' ? (
              <>
                Pas encore de compte ?{' '}
                <button type="button" onClick={() => switchMode('signup')}>
                  Créer un compte
                </button>
              </>
            ) : (
              <>
                Vous avez déjà un compte ?{' '}
                <button type="button" onClick={() => switchMode('login')}>
                  Se connecter
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
