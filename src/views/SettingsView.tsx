import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Download,
  KeyRound,
  LogOut,
  Mail,
  MonitorSmartphone,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { Avatar } from '../components/ui';
import { AVATAR_COLORS } from '../lib';
import { useApp } from '../store';
import type { Density, Member } from '../types';

export function SettingsView() {
  const {
    data,
    me,
    user,
    roleLabel,
    role: workspaceRole,
    updateProfile,
    updatePreferences,
    changeAccountEmail,
    changeAccountPassword,
    signOut,
    exportData,
    accounts,
    loadMembers,
    setMemberStatus,
  } = useApp();
  const [name, setName] = useState(me?.name ?? '');
  const [role, setRole] = useState(me?.role ?? '');
  const [color, setColor] = useState(me?.color ?? AVATAR_COLORS[0]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [memberError, setMemberError] = useState('');
  const [busySub, setBusySub] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState(user?.email ?? '');
  const [emailError, setEmailError] = useState('');
  const [emailNotice, setEmailNotice] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const hasPasswordAccount = user?.provider === 'password';

  useEffect(() => {
    if (workspaceRole === 'owner') void loadMembers();
  }, [workspaceRole, loadMembers]);

  useEffect(() => {
    setLoginEmail(user?.email ?? '');
  }, [user?.email]);

  async function changeAccess(
    sub: string,
    action: 'approve' | 'revoke' | 'promote' | 'demote',
  ) {
    setBusySub(sub);
    setMemberError('');
    const result = await setMemberStatus(sub, action);
    if (!result.ok) setMemberError(result.error ?? 'Action impossible.');
    setBusySub(null);
  }

  const pendingAccounts = accounts.filter((item) => item.status !== 'active');
  const activeAccounts = accounts.filter((item) => item.status === 'active');

  const preview: Member = {
    id: me?.id ?? 'preview',
    name: name || 'Votre nom',
    role: role || 'Votre rôle',
    permission: me?.permission ?? 'editeur',
    email: loginEmail || me?.email || 'votre@email.fr',
    color,
  };

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = updateProfile({
      name,
      role,
      email: me?.email ?? loginEmail,
      color,
    });
    if (!result.ok) {
      setError(result.error ?? 'Une erreur est survenue.');
      setSaved(false);
      return;
    }
    setError('');
    setSaved(true);
  }

  async function saveEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError('');
    setEmailNotice('');
    setEmailBusy(true);
    const result = await changeAccountEmail(loginEmail.trim());
    if (!result.ok) {
      setEmailError(result.error ?? 'Modification impossible.');
    } else {
      setEmailNotice('Adresse de connexion mise à jour.');
    }
    setEmailBusy(false);
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError('');
    setPasswordNotice('');
    if (newPassword !== confirmPassword) {
      setPasswordError('Les deux mots de passe ne sont pas identiques.');
      return;
    }
    setPasswordBusy(true);
    const result = await changeAccountPassword({ currentPassword, newPassword });
    if (!result.ok) {
      setPasswordError(result.error ?? 'Modification impossible.');
    } else {
      setPasswordNotice('Mot de passe mis à jour.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
    setPasswordBusy(false);
  }

  function changeDensity(density: Density) {
    updatePreferences({ density });
  }

  return (
    <>
    <div className="section-head">
      <div>
        <div className="section-title">Paramètres</div>
        <div className="section-sub">Profil, connexion, préférences et session.</div>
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

        {hasPasswordAccount ? (
          <section className="card">
            <div className="settings-head">
              <div className="settings-title">Connexion</div>
              <p className="settings-sub">
                L’adresse et le mot de passe de votre compte. Les autres appareils
                gardent leur session ouverte.
              </p>
            </div>
            <div className="settings-body">
              <form className="form-grid" onSubmit={saveEmail}>
                <div className="field span-2">
                  <label className="field-label" htmlFor="settings-login-email">
                    <Mail size={13} /> Adresse de connexion
                  </label>
                  <input
                    id="settings-login-email"
                    type="email"
                    className="input"
                    value={loginEmail}
                    onChange={(event) => setLoginEmail(event.target.value)}
                    required
                  />
                </div>
                {emailError && (
                  <span className="field-error span-2" role="alert">
                    {emailError}
                  </span>
                )}
                {emailNotice && (
                  <div className="form-success span-2" role="status">
                    <Check size={14} />
                    {emailNotice}
                  </div>
                )}
                <div className="form-footer span-2">
                  <button
                    type="submit"
                    className="btn btn-secondary btn-sm"
                    disabled={emailBusy}
                  >
                    Changer l’adresse
                  </button>
                </div>
              </form>

              <form className="form-grid" onSubmit={savePassword}>
                <div className="field span-2">
                  <span className="field-label">
                    <KeyRound size={13} /> Mot de passe
                  </span>
                  <input
                    className="input"
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    placeholder="Mot de passe actuel"
                    autoComplete="current-password"
                    aria-label="Mot de passe actuel"
                    required
                  />
                </div>
                <div className="field">
                  <input
                    className="input"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="Nouveau mot de passe"
                    autoComplete="new-password"
                    aria-label="Nouveau mot de passe"
                    minLength={8}
                    required
                  />
                </div>
                <div className="field">
                  <input
                    className="input"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Confirmer"
                    autoComplete="new-password"
                    aria-label="Confirmer le nouveau mot de passe"
                    minLength={8}
                    required
                  />
                </div>
                {passwordError && (
                  <span className="field-error span-2" role="alert">
                    {passwordError}
                  </span>
                )}
                {passwordNotice && (
                  <div className="form-success span-2" role="status">
                    <Check size={14} />
                    {passwordNotice}
                  </div>
                )}
                <div className="form-footer span-2">
                  <button
                    type="submit"
                    className="btn btn-secondary btn-sm"
                    disabled={passwordBusy}
                  >
                    Changer le mot de passe
                  </button>
                </div>
              </form>
            </div>
          </section>
        ) : null}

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
        {workspaceRole === 'owner' && (
          <section className="card">
            <div className="settings-head">
              <div className="settings-title">Membres</div>
              <p className="settings-sub">
                Toute personne qui se connecte entre directement dans l’espace de
                travail. Révoquer un accès le bloque jusqu’à ce qu’un administrateur
                le rétablisse.
              </p>
            </div>
            <div className="settings-body">
              {memberError && (
                <span className="field-error" role="alert">
                  {memberError}
                </span>
              )}

              {pendingAccounts.length > 0 && (
                <div className="member-group">
                  <div className="member-group-label">
                    Accès bloqués ({pendingAccounts.length})
                  </div>
                  {pendingAccounts.map((item) => (
                    <div className="member-row" key={item.user_sub}>
                      <div className="member-meta">
                        <span className="member-name">
                          {item.name ?? item.email ?? 'Compte sans nom'}
                        </span>
                        <span className="member-email">{item.email ?? '—'}</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busySub === item.user_sub}
                        onClick={() => void changeAccess(item.user_sub, 'approve')}
                      >
                        <Check size={14} />
                        Approuver
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="member-group">
                <div className="member-group-label">
                  Accès actifs ({activeAccounts.length})
                </div>
                {activeAccounts.map((item) => (
                  <div className="member-row" key={item.user_sub}>
                    <div className="member-meta">
                      <span className="member-name">
                        {item.name ?? item.email ?? 'Compte sans nom'}
                        {item.role === 'owner' && (
                          <span className="member-tag">Administrateur</span>
                        )}
                      </span>
                      <span className="member-email">{item.email ?? '—'}</span>
                    </div>
                    {item.role === 'owner'
                      ? item.user_sub !== user?.sub && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={busySub === item.user_sub}
                            onClick={() => void changeAccess(item.user_sub, 'demote')}
                          >
                            Retirer l’administration
                          </button>
                        )
                      : (
                          <div className="member-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busySub === item.user_sub}
                              onClick={() =>
                                void changeAccess(item.user_sub, 'promote')
                              }
                            >
                              <ShieldCheck size={14} />
                              Nommer administrateur
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busySub === item.user_sub}
                              onClick={() => void changeAccess(item.user_sub, 'revoke')}
                            >
                              Révoquer
                            </button>
                          </div>
                        )}
                  </div>
                ))}
                {activeAccounts.length === 0 && (
                  <div className="member-email">Aucun accès actif.</div>
                )}
              </div>
            </div>
          </section>
        )}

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
            {!hasPasswordAccount && (
              <div className="notice">
                <ShieldCheck size={14} />
                <span>
                  Cette connexion n’a pas de mot de passe DesignCollab : la démo et
                  Google gèrent l’identité. Le profil et les préférences se modifient
                  ici.
                </span>
              </div>
            )}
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
              DesignCollab réunit projets, tâches et fichiers dans une seule fenêtre de
              travail.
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
