import {
  ArrowRight,
  Asterisk,
  FolderKanban,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../store';

export function AuthView() {
  const { signIn } = useApp();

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

          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={signIn}
          >
            Se connecter avec Freebuff
            <ArrowRight size={16} />
          </button>

          <div className="auth-demo">
            <div className="auth-demo-title">
              <ShieldCheck size={13} /> Compte vérifié
            </div>
            <p>
              La connexion passe par votre compte Freebuff (Google, GitHub ou Apple).
              Aucun mot de passe n’est stocké par DesignCollab.
            </p>
          </div>

          <div className="auth-switch">
            Premier accès ? Votre compte rejoint automatiquement l’espace de travail du
            studio.
          </div>
        </div>
      </main>
    </div>
  );
}
