import { useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  FolderKanban,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  formatDateShort,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_TONE,
  projectProgress,
} from '../lib';
import { useApp } from '../store';
import type { ProjectStatus, View } from '../types';
import {
  AvatarStack,
  cardButtonProps,
  EmptyState,
  Pill,
  Progress,
} from '../components/ui';

type Filter = 'tous' | ProjectStatus;

export function ProjectsView({
  navigate,
  onCreate,
}: {
  navigate: (view: View) => void;
  onCreate: () => void;
}) {
  const { data, permission, createProjectFromTemplate, deleteTemplate } = useApp();
  const [filter, setFilter] = useState<Filter>('tous');

  const filters: Array<{ key: Filter; label: string }> = [
    { key: 'tous', label: 'Tous' },
    { key: 'en-cours', label: 'En cours' },
    { key: 'en-attente', label: 'En attente' },
    { key: 'termine', label: 'Terminés' },
  ];

  const counts = (key: Filter) =>
    key === 'tous'
      ? data.projects.length
      : data.projects.filter((project) => project.status === key).length;

  const projects = data.projects.filter(
    (project) => filter === 'tous' || project.status === filter,
  );

  return (
    <>
      <div className="section-head">
        <div>
          <div className="section-title">Projets</div>
          <div className="section-sub">
            Suivez l’avancement, les échéances et les équipes de chaque projet.
          </div>
        </div>
        {permission !== 'lecteur' && (
          <button type="button" className="btn btn-primary" onClick={onCreate}>
            <Plus size={16} />
            Nouveau projet
          </button>
        )}
      </div>

      <div className="filters" role="group" aria-label="Filtrer par statut">
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`filter-chip${filter === item.key ? ' active' : ''}`}
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
            <span className="count">{counts(item.key)}</span>
          </button>
        ))}
      </div>

      {projects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FolderKanban size={21} />}
            title="Aucun projet dans cette vue"
            text="Créez un projet ou changez de filtre pour retrouver vos espaces de travail."
          />
        </div>
      ) : (
        <div className="grid-cards">
          {projects.map((project) => {
            const team = project.team
              .map((id) => data.members.find((member) => member.id === id))
              .filter((member): member is NonNullable<typeof member> => Boolean(member));
            const progress = projectProgress(data, project.id);
            return (
              <div
                className="project-card"
                key={project.id}
                {...cardButtonProps(() => navigate({ name: 'project', id: project.id }))}
              >
                <div className="project-head">
                  <span
                    className="project-icon"
                    style={{ background: `${project.color}18`, color: project.color }}
                  >
                    <FolderKanban size={18} />
                  </span>
                  <div className="project-head-right">
                    <Pill tone={PROJECT_STATUS_TONE[project.status]} dot>
                      {PROJECT_STATUS_LABEL[project.status]}
                    </Pill>
                    <span className="circle-arrow">
                      <ArrowUpRight size={15} />
                    </span>
                  </div>
                </div>
                <div>
                  <div className="project-name">{project.name}</div>
                </div>
                <p className="project-desc">{project.description}</p>
                <div className="progress-line">
                  <Progress value={progress} />
                  <span className="progress-num">{progress}%</span>
                </div>
                <div className="project-foot">
                  <span className="project-deadline">
                    <CalendarDays size={12} />
                    {formatDateShort(project.deadline)}
                  </span>
                  <AvatarStack members={team} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {data.templates.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <div className="section-head">
            <div>
              <div className="section-title">Modèles de projet</div>
              <div className="section-sub">
                Réutilisez la structure et les tâches d’un projet existant.
              </div>
            </div>
          </div>
          <div className="grid-cards">
            {data.templates.map((template) => (
              <div className="project-card" key={template.id}>
                <div className="project-head">
                  <span
                    className="project-icon"
                    style={{ background: `${template.color}18`, color: template.color }}
                  >
                    <Bookmark size={18} />
                  </span>
                  <div className="project-head-right">
                    <span className="circle-arrow">
                      <Trash2
                        size={15}
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          if (window.confirm(`Supprimer le modèle « ${template.name} » ?`))
                            deleteTemplate(template.id);
                        }}
                      />
                    </span>
                  </div>
                </div>
                <div>
                  <div className="project-name">{template.name}</div>
                </div>
                <p className="project-desc">{template.description}</p>
                <div className="project-foot">
                  <span className="project-deadline">
                    {template.tasks.length} tâche{template.tasks.length > 1 ? 's' : ''}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      const name = window.prompt(
                        'Nom du nouveau projet',
                        `${template.name} — copie`,
                      );
                      if (name === null) return;
                      const id = createProjectFromTemplate(
                        template.id,
                        name.trim() || template.name,
                      );
                      if (id) navigate({ name: 'project', id });
                    }}
                  >
                    <Play size={14} />
                    Utiliser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
