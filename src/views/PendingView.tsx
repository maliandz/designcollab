import { useState } from 'react';
import { Asterisk, Clock3, LogOut, RefreshCw } from 'lucide-react';
import { useApp } from '../store';

export function PendingView() {
  const { user, signOut, reload } = useApp();
  const [checking, setChecking] = useState(false);

  async function check() {
    setChecking(true);
    await reload();
    setChecking(false);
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
              Un espace de travail privé, sur invitation.
            </h1>
            <p className="auth-art-text">
              Les projets, fichiers et échanges de votre studio restent réservés à
              l’équipe. Un administrateur valide chaque nouvel accès.
            </p>
          </div>
        </div>
        <div className="auth-footnote">
          DesignCollab Édition Bureau · Version 1.1.0 — Accès contrôlé.
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-head">
            <h1>Accès en attente</h1>
            <p>
              Votre compte est bien connecté, mais il doit être approuvé par un
              administrateur du studio avant de pouvoir consulter les projets.
            </p>
          </div>

          <div className="pending-account">
            <span className="pending-icon">
              <Clock3 size={18} />
            </span>
            <div>
              <div className="pending-name">{user?.name ?? 'Votre compte'}</div>
              <div className="pending-email">{user?.email ?? '—'}</div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => void check()}
            disabled={checking}
          >
            <RefreshCw size={15} />
            {checking ? 'Vérification…' : 'Vérifier mon accès'}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={signOut}
          >
            <LogOut size={15} />
            Changer de compte
          </button>

          <div className="auth-switch">
            Demandez à un administrateur de votre studio d’approuver votre accès
            depuis Paramètres → Membres.
          </div>
        </div>
      </main>
    </div>
  );
}
