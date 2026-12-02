import {
  Building2,
  CalendarDays,
  ChevronLeft,
  FolderKanban,
  Mail,
  MapPin,
  Phone,
  Users,
} from 'lucide-react';
import { EmptyState, Progress, cardButtonProps } from '../components/ui';
import {
  formatDateShort,
  initials,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_TONE,
  projectProgress,
  PROJECT_STATUS_ORDER,
} from '../lib';
import { useApp } from '../store';
import type { View } from '../types';

export function ClientDetail({
  clientId,
  navigate,
}: {
  clientId: string;
  navigate: (view: View) => void;
}) {
  const { data } = useApp();
  const client = data.clients.find((item) => item.id === clientId);

  if (!client) {
    return (
      <>
        <button
          type="button"
          className="back-link"
          onClick={() => navigate({ name: 'clients' })}
        >
          <ChevronLeft size={14} />
          Répertoire clients
        </button>
        <div className="card">
          <EmptyState
            icon={<Users size={21} />}
            title="Client introuvable"
            text="Ce client ne figure plus dans votre répertoire."
          />
        </div>
      </>
    );
  }

  const projects = data.projects.filter((project) => project.clientId === client.id);
  const activeProjects = projects.filter((project) => project.status === 'en-cours').length;
  const files = data.files.filter((file) =>
    projects.some((project) => project.id === file.projectId),
  );
  const nextDeadline = projects
    .slice()
    .sort((a, b) => a.deadline.localeCompare(b.deadline))[0];

  return (
    <>
      <button
        type="button"
        className="back-link"
        onClick={() => navigate({ name: 'clients' })}
      >
        <ChevronLeft size={14} />
        Répertoire clients
      </button>

      <div className="detail-head">
        <div className="detail-head-main">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span
              className="avatar"
              style={{
                width: 54,
                height: 54,
                fontSize: 18,
                background: client.color,
              }}
            >
              {initials(client.name)}
            </span>
            <div>
              <h1 className="detail-title">{client.name}</h1>
              <div className="detail-sub">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={13} />
                  {client.city}
                </span>
                <span>·</span>
                <span>Contact : {client.contact}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Projets associés</div>
                <div className="card-sub">
                  {projects.length} projet{projects.length > 1 ? 's' : ''} ·{' '}
                  {activeProjects} en cours
                </div>
              </div>
              <button
                type="button"
                className="card-link"
                onClick={() => navigate({ name: 'projects' })}
              >
                Voir tous les projets
              </button>
            </div>
            <div className="card-body" style={{ paddingTop: 6 }}>
              {projects.length === 0 ? (
                <EmptyState
                  icon={<FolderKanban size={20} />}
                  title="Aucun projet pour ce client"
                  text="Créez un projet depuis la section Projets pour le rattacher à ce compte."
                />
              ) : (
                projects.map((project) => {
                  const progress = projectProgress(data, project.id);
                  return (
                    <div
                      className="linked-task"
                      key={project.id}
                      {...cardButtonProps(() =>
                        navigate({ name: 'project', id: project.id }),
                      )}
                    >
                      <span
                        className="project-icon"
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          background: `${project.color}18`,
                          color: project.color,
                        }}
                      >
                        <FolderKanban size={16} />
                      </span>
                      <div className="linked-task-main">
                        <div className="linked-task-title">{project.name}</div>
                        <div className="linked-task-sub">
                          {PROJECT_STATUS_LABEL[project.status]} · échéance{' '}
                          {formatDateShort(project.deadline)}
                        </div>
                      </div>
                      <div className="progress-line" style={{ maxWidth: 110 }}>
                        <Progress value={progress} small />
                        <span className="progress-num">{progress}%</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        <div className="detail-side">
          <section className="card">
            <div className="card-head">
              <div className="card-title">Coordonnées</div>
            </div>
            <div className="card-body" style={{ paddingTop: 10 }}>
              <div className="meta-list">
                <div className="meta-row">
                  <span className="meta-label">
                    <Mail size={14} />
                    E-mail
                  </span>
                  <a className="card-link" href={`mailto:${client.email}`}>
                    {client.email}
                  </a>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <Phone size={14} />
                    Téléphone
                  </span>
                  <a className="card-link" href={`tel:${client.phone.replace(/\s/g, '')}`}>
                    {client.phone}
                  </a>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <MapPin size={14} />
                    Ville
                  </span>
                  <span className="meta-value">{client.city}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <Building2 size={14} />
                    Société
                  </span>
                  <span className="meta-value">{client.name}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div className="card-title">Vue d’ensemble</div>
            </div>
            <div className="card-body" style={{ paddingTop: 10 }}>
              <div className="meta-list">
                <div className="meta-row">
                  <span className="meta-label">
                    <FolderKanban size={14} />
                    Projets actifs
                  </span>
                  <span className="meta-value">{activeProjects}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <Users size={14} />
                    Fichiers partagés
                  </span>
                  <span className="meta-value">{files.length}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <CalendarDays size={14} />
                    Prochaine échéance
                  </span>
                  <span className="meta-value">
                    {nextDeadline ? formatDateShort(nextDeadline.deadline) : '—'}
                  </span>
                </div>
              </div>
              <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {PROJECT_STATUS_ORDER.map((status) => (
                  <span
                    key={status}
                    className={`pill pill-${PROJECT_STATUS_TONE[status]}`}
                  >
                    {PROJECT_STATUS_LABEL[status]} ·{' '}
                    {projects.filter((project) => project.status === status).length}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
