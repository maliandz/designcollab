import { useState, type FormEvent } from 'react';
import {
  Check,
  Download,
  LogOut,
  MonitorSmartphone,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { Avatar } from '../components/ui';
import { AVATAR_COLORS } from '../lib';
import { useApp } from '../store';
import type { Density, Member } from '../types';

export function SettingsView() {
  const { data, me, user, roleLabel, updateProfile, updatePreferences, signOut, exportData } =
    useApp();
  const [name, setName] = useState(me?.name ?? '');
  const [role, setRole] = useState(me?.role ?? '');
  const [email, setEmail] = useState(me?.email ?? '');
  const [color, setColor] = useState(me?.color ?? AVATAR_COLORS[0]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const preview: Member = {
    id: me?.id ?? 'preview',
    name: name || 'Votre nom',
    role: role || 'Votre rôle',
    email: email || 'votre@email.fr',
    color,
  };

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = updateProfile({ name, role, email, color });
    if (!result.ok) {
      setError(result.error ?? 'Une erreur est survenue.');
      setSaved(false);
      return;
    }
    setError('');
    setSaved(true);
  }

  function changeDensity(density: Density) {
    updatePreferences({ density });
  }

  return (
    <>
    <div className="section-head">
      <div>
        <div className="section-title">Paramètres</div>
        <div className="section-sub">Profil, préférences et session.</div>
      </div>
    </div>
    <div className="settings-grid">
      <div className="settings-col">
        <section className="card">
          <div className="settings-head">
            <div className="settings-title">Profil</div>
            <p className="settings-sub">
              Ces informations apparaissent auprès de votre équipe sur les projets, les
              tâches et les commentaires.
            </p>
          </div>
          <form className="settings-body" onSubmit={save}>
            <div className="profile-preview">
              <Avatar member={preview} size={58} />
              <div style={{ minWidth: 0 }}>
                <div className="profile-name">{preview.name}</div>
                <div className="profile-role">{preview.role}</div>
                <div className="profile-email">{preview.email}</div>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="settings-name">
                  Nom complet
                </label>
                <input
                  id="settings-name"
                  className="input"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setSaved(false);
                  }}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="settings-role">
                  Rôle
                </label>
                <input
                  id="settings-role"
                  className="input"
                  placeholder="Ex. Directrice artistique"
                  value={role}
                  onChange={(event) => {
                    setRole(event.target.value);
                    setSaved(false);
                  }}
                />
              </div>
              <div className="field span-2">
                <label className="field-label" htmlFor="settings-email">
                  Adresse e-mail
                </label>
                <input
                  id="settings-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setSaved(false);
                  }}
                />
              </div>
              <div className="field span-2">
                <span className="field-label">Couleur d’avatar</span>
                <div className="swatches">
                  {AVATAR_COLORS.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      className={`swatch${color === swatch ? ' active' : ''}`}
                      style={{ background: swatch }}
                      aria-label={`Couleur ${swatch}`}
                      aria-pressed={color === swatch}
                      onClick={() => {
                        setColor(swatch);
                        setSaved(false);
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <span className="field-error" role="alert">
                {error}
              </span>
            )}
            {saved && (
              <div className="form-success" role="status">
                <Check size={14} />
                Profil mis à jour.
              </div>
            )}

            <div className="form-footer">
              <button type="submit" className="btn btn-primary btn-sm">
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <div className="settings-head">
            <div className="settings-title">Préférences</div>
            <p className="settings-sub">
              Ajustez l’affichage de votre espace de travail. Les préférences sont
              partagées avec l’équipe.
            </p>
          </div>
          <div className="settings-body">
            <div className="setting-row">
              <div>
                <div className="setting-name">Densité d’affichage</div>
                <div className="setting-desc">
                  Compact resserre les listes et les cartes pour afficher plus
                  d’informations.
                </div>
              </div>
              <div className="segmented" style={{ width: 180, flex: 'none' }}>
                <button
                  type="button"
                  className={`segment${data.preferences.density === 'confort' ? ' active' : ''}`}
                  onClick={() => changeDensity('confort')}
                >
                  Confort
                </button>
                <button
                  type="button"
                  className={`segment${data.preferences.density === 'compact' ? ' active' : ''}`}
                  onClick={() => changeDensity('compact')}
                >
                  Compact
                </button>
              </div>
            </div>

            <div className="setting-row">
              <div>
                <div className="setting-name">Indicateur d’activité</div>
                <div className="setting-desc">
                  Afficher une pastille sur l’icône d’activité de l’en-tête.
                </div>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={data.preferences.notifications}
                  aria-label="Afficher l’indicateur d’activité"
                  onChange={(event) =>
                    updatePreferences({ notifications: event.target.checked })
                  }
                />
                <span className="switch-track">
                  <span className="switch-thumb" />
                </span>
              </label>
            </div>
          </div>
        </section>
      </div>

      <div className="settings-col">
        <section className="card">
          <div className="settings-head">
            <div className="settings-title">Compte et session</div>
            <p className="settings-sub">
              Votre session reste active sur cet appareil jusqu’à la déconnexion.
            </p>
          </div>
          <div className="settings-body">
            <div className="meta-list">
              <div className="meta-row">
                <span className="meta-label">
                  <ShieldCheck size={14} />
                  Compte
                </span>
                <span className="meta-value">{user?.email ?? '—'}</span>
              </div>
              <div className="meta-row">
                <span className="meta-label">
                  <ShieldCheck size={14} />
                  Rôle
                </span>
                <span className="meta-value">{roleLabel}</span>
              </div>
              <div className="meta-row">
                <span className="meta-label">
                  <MonitorSmartphone size={14} />
                  Stockage
                </span>
                <span className="meta-value">Synchronisé (D1 + R2)</span>
              </div>
              <div className="meta-row">
                <span className="meta-label">
                  <Palette size={14} />
                  Espace
                </span>
                <span className="meta-value">DesignCollab Édition Bureau</span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={exportData}
            >
              <Download size={15} />
              Exporter les données (JSON)
            </button>
            <button
              type="button"
              className="btn btn-outline-danger btn-block"
              onClick={signOut}
            >
              <LogOut size={15} />
              Se déconnecter
            </button>
          </div>
        </section>

        <section className="card">
          <div className="settings-head">
            <div className="settings-title">À propos</div>
            <p className="settings-sub">
              DesignCollab réunit projets, tâches, fichiers et clients dans une seule
              fenêtre de travail.
            </p>
          </div>
          <div className="settings-body">
            <div className="about-list">
              <div className="about-row">
                <span>Version</span>
                <strong>1.0.0</strong>
              </div>
              <div className="about-row">
                <span>Langue</span>
                <strong>Français</strong>
              </div>
              <div className="about-row">
                <span>Catégorie</span>
                <strong>Gestion de projets</strong>
              </div>
              <div className="about-row">
                <span>Données</span>
                <strong>Synchronisées · D1 + R2</strong>
              </div>
            </div>

            <div className="release">
              <span className="release-version">1.0.0</span>
              <span>
                Première version bureau : navigation permanente, en-têtes, grilles
                adaptatives, fiches détaillées et fenêtres de création.
              </span>
            </div>

            <div className="notice">
              <ShieldCheck size={14} />
              <span>
                Pour signaler un problème ou proposer une amélioration, contactez
                l’équipe DesignCollab. Les projets, tâches et fichiers sont enregistrés
                côté serveur et partagés par tout le studio ; l’export JSON permet d’en
                conserver une copie.
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
    </>
  );
}
