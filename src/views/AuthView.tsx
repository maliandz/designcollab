import {
  ArrowRight,
  Asterisk,
  FolderKanban,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../store';

const AUTH_NOTICES: Record<string, string> = {
  unconfigured:
    'La connexion Google n’est pas encore configurée sur cette installation. Utilisez Freebuff en attendant.',
  denied: 'Connexion Google annulée.',
  invalid: 'La connexion Google a expiré. Réessayez.',
  failed: 'La connexion Google a échoué. Réessayez.',
};

export function AuthView() {
  const { signIn, signInWithGoogle } = useApp();
  const noticeKey = new URLSearchParams(window.location.search).get('auth');
  const notice = noticeKey ? AUTH_NOTICES[noticeKey] : undefined;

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
              partagé par votre équipe.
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
                  <Users size={14} />
                </span>
                <span>
                  Un espace commun : ce que vous modifiez apparaît pour toute l’équipe.
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="auth-footnote">
          DesignCollab Édition Bureau · Version 1.1.0 — Données synchronisées.
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-head">
            <h1>Connexion</h1>
            <p>Retrouvez l’espace de travail de votre studio et poursuivez vos projets.</p>
          </div>

          {notice && (
            <div className="auth-notice" role="status">
              {notice}
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={signInWithGoogle}
          >
            <span className="provider-mark" aria-hidden="true">
              G
            </span>
            Continuer avec Google
            <ArrowRight size={16} />
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={signIn}
          >
            Continuer avec Freebuff (GitHub ou Apple)
          </button>

          <div className="auth-demo">
            <div className="auth-demo-title">
              <ShieldCheck size={13} /> Compte vérifié
            </div>
            <p>
              Connexion directe avec votre compte Google, ou via Freebuff pour GitHub
              et Apple. DesignCollab ne stocke aucun mot de passe et ne voit jamais vos
              identifiants Google.
            </p>
          </div>

          <div className="auth-switch">
            Premier accès ? Votre compte devra être approuvé par un administrateur du
            studio avant d’ouvrir l’espace de travail.
          </div>
        </div>
      </main>
    </div>
  );
}
