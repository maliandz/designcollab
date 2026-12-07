import { useState } from 'react';
import {
  Bookmark,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock,
  FolderKanban,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { Comments } from '../components/Comments';
import {
  Avatar,
  AvatarStack,
  EmptyState,
  FileKindIcon,
  Pill,
  Progress,
  StatusButton,
  cardButtonProps,
} from '../components/ui';
import {
  dueInfo,
  formatBytes,
  formatDate,
  nextTaskStatus,
  PRIORITY_LABEL,
  PRIORITY_TONE,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_TONE,
  TASK_STATUS_LABEL,
  tasksOfProject,
} from '../lib';
import { useApp } from '../store';
import type { CreateKind, View } from '../types';

export function ProjectDetail({
  projectId,
  navigate,
  onCreate,
  onOpenTask,
}: {
  projectId: string;
  navigate: (view: View) => void;
  onCreate: (kind: CreateKind, projectId?: string) => void;
  onOpenTask: (id: string) => void;
}) {
  const { data, permission, updateTaskStatus, deleteProject, saveProjectAsTemplate } = useApp();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const project = data.projects.find((item) => item.id === projectId);

  if (!project) {
    return (
      <>
        <button
          type="button"
          className="back-link"
          onClick={() => navigate({ name: 'projects' })}
        >
          <ChevronLeft size={14} />
          Tous les projets
        </button>
        <div className="card">
          <EmptyState
            icon={<FolderKanban size={21} />}
            title="Projet introuvable"
            text="Ce projet a peut-être été supprimé de votre espace de travail."
          />
        </div>
      </>
    );
  }

  const team = project.team
    .map((id) => data.members.find((member) => member.id === id))
    .filter((member): member is NonNullable<typeof member> => Boolean(member));
  const tasks = tasksOfProject(data, project.id);
  const doneCount = tasks.filter((task) => task.status === 'termine').length;
  const progress = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
  const files = data.files
    .filter((file) => file.projectId === project.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      <button
        type="button"
        className="back-link"
        onClick={() => navigate({ name: 'projects' })}
      >
        <ChevronLeft size={14} />
        Tous les projets
      </button>

      <div className="detail-head">
        <div className="detail-head-main">
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 8 }}>
            <Pill tone={PROJECT_STATUS_TONE[project.status]} dot>
              {PROJECT_STATUS_LABEL[project.status]}
            </Pill>
          </div>
          <h1 className="detail-title">{project.name}</h1>
          <div className="detail-sub">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <CalendarDays size={13} />
              Échéance {formatDate(project.deadline)}
            </span>
            <span>·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Users size={13} />
              {team.length} membre{team.length > 1 ? 's' : ''}
            </span>
          </div>
          <p className="detail-desc">{project.description}</p>
        </div>
        <div className="detail-actions">
          {permission !== 'lecteur' && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onCreate('task', project.id)}
            >
              <Plus size={16} />
              Nouvelle tâche
            </button>
          )}
          {permission !== 'lecteur' && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                const id = saveProjectAsTemplate(project.id);
                if (id) window.alert('Modèle enregistré.');
              }}
            >
              <Bookmark size={16} />
              Enregistrer comme modèle
            </button>
          )}
          {permission === 'admin' && (
            <button
              type="button"
              className="btn btn-danger"
            disabled={deleting}
            onClick={() => {
              const confirmed = window.confirm(
                `Supprimer le projet « ${project.name} » ?\n\nSes ${tasks.length} tâche(s), ses fichiers et ses commentaires seront supprimés définitivement.`,
              );
              if (!confirmed) return;
              setDeleting(true);
              setDeleteError('');
              void deleteProject(project.id).then((result) => {
                setDeleting(false);
                if (!result.ok) {
                  setDeleteError(result.error ?? 'Suppression impossible.');
                  return;
                }
                navigate({ name: 'projects' });
              });
            }}
          >
            <Trash2 size={16} />
            {deleting ? 'Suppression…' : 'Supprimer'}
          </button>
          )}
        </div>
      </div>

      {deleteError && (
        <div className="field-error" role="alert" style={{ marginBottom: 12 }}>
          {deleteError}
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Tâches liées</div>
                <div className="card-sub">
                  {doneCount}/{tasks.length} terminées · {progress}% d’avancement
                </div>
              </div>
              <button
                type="button"
                className="card-link"
                onClick={() => onCreate('task', project.id)}
              >
                <Plus size={13} />
                Ajouter
              </button>
            </div>
            <div className="card-body" style={{ paddingTop: 6 }}>
              {tasks.length === 0 ? (
                <EmptyState
                  icon={<Check size={20} />}
                  title="Aucune tâche planifiée"
                  text="Ajoutez une première tâche pour lancer ce projet."
                />
              ) : (
                tasks.map((task) => {
                  const assignee = data.members.find(
                    (member) => member.id === task.assigneeId,
                  );
                  const due = dueInfo(task.dueDate, task.status === 'termine');
                  return (
                    <div
                      className="linked-task"
                      key={task.id}
                      {...cardButtonProps(() => onOpenTask(task.id))}
                    >
                      <StatusButton
                        status={task.status}
                        label={`Statut : ${TASK_STATUS_LABEL[task.status]}. Cliquer pour changer.`}
                        onClick={() => updateTaskStatus(task.id, nextTaskStatus(task.status))}
                      />
                      <div className="linked-task-main">
                        <div
                          className="linked-task-title"
                          style={
                            task.status === 'termine'
                              ? { textDecoration: 'line-through', color: '#8a9099' }
                              : undefined
                          }
                        >
                          {task.title}
                        </div>
                        <div className="linked-task-sub">
                          {assignee?.name ?? 'Non assigné'} · {due.label}
                        </div>
                      </div>
                      <Pill tone={PRIORITY_TONE[task.priority]}>
                        {PRIORITY_LABEL[task.priority]}
                      </Pill>
                      <Avatar member={assignee} size={24} />
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <Comments targetType="project" targetId={project.id} />
        </div>

        <div className="detail-side">
          <section className="card">
            <div className="card-head">
              <div className="card-title">Informations</div>
            </div>
            <div className="card-body" style={{ paddingTop: 10 }}>
              <div className="meta-list">
                <div className="meta-row">
                  <span className="meta-label">
                    <CalendarDays size={14} />
                    Échéance
                  </span>
                  <span className="meta-value">{formatDate(project.deadline)}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <Check size={14} />
                    Progression
                  </span>
                  <span className="meta-value">
                    {doneCount}/{tasks.length} tâches
                  </span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <Clock size={14} />
                    Créé le
                  </span>
                  <span className="meta-value">{formatDate(project.createdAt)}</span>
                </div>
              </div>
              <div style={{ marginTop: 12 }}>
                <Progress value={progress} />
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Équipe</div>
                <div className="card-sub">
                  {team.length} membre{team.length > 1 ? 's' : ''} sur ce projet
                </div>
              </div>
              <AvatarStack members={team} />
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              <div className="member-list">
                {team.map((member) => (
                  <div className="member-row" key={member.id}>
                    <Avatar member={member} size={30} />
                    <div>
                      <div className="member-row-name">{member.name}</div>
                      <div className="member-row-role">{member.role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Fichiers</div>
                <div className="card-sub">
                  {files.length} fichier{files.length > 1 ? 's' : ''} lié
                  {files.length > 1 ? 's' : ''}
                </div>
              </div>
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              {files.length === 0 ? (
                <p className="muted" style={{ fontSize: 12 }}>
                  Aucun fichier pour ce projet.
                </p>
              ) : (
                files.map((file) => (
                  <button
                    type="button"
                    className="file-row"
                    key={file.id}
                    onClick={() => navigate({ name: 'file', id: file.id })}
                  >
                    <span
                      className={`file-icon ${file.kind}`}
                      style={{ width: 32, height: 32, borderRadius: 8 }}
                    >
                      <FileKindIcon kind={file.kind} size={16} />
                    </span>
                    <span style={{ minWidth: 0, flex: 1, display: 'block' }}>
                      <span className="file-row-name" style={{ display: 'block' }}>
                        {file.name}
                      </span>
                      <span className="file-row-meta" style={{ display: 'block' }}>
                        {formatBytes(file.size)} · {formatDate(file.updatedAt)}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
