import {
  CalendarDays,
  Clock,
  FolderKanban,
  Trash2,
  UserRound,
} from 'lucide-react';
import {
  dueInfo,
  formatDate,
  PRIORITY_LABEL,
  PRIORITY_TONE,
  TASK_STATUS_LABEL,
  TASK_STATUS_ORDER,
} from '../lib';
import { useApp } from '../store';
import { Comments } from './Comments';
import { Modal } from './Modal';
import { Avatar, Pill } from './ui';

export function TaskDetailModal({
  taskId,
  onClose,
  onOpenProject,
}: {
  taskId: string;
  onClose: () => void;
  onOpenProject: (projectId: string) => void;
}) {
  const { data, updateTaskStatus, deleteTask } = useApp();
  const task = data.tasks.find((item) => item.id === taskId);

  if (!task) {
    return (
      <Modal
        title="Tâche introuvable"
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Fermer
          </button>
        }
      >
        <p className="muted" style={{ fontSize: 13 }}>
          Cette tâche n’existe plus dans votre espace de travail.
        </p>
      </Modal>
    );
  }

  const project = data.projects.find((item) => item.id === task.projectId);
  const assignee = data.members.find((item) => item.id === task.assigneeId);
  const due = dueInfo(task.dueDate, task.status === 'termine');

  return (
    <Modal
      title={task.title}
      subtitle={project ? `Projet · ${project.name}` : undefined}
      wide
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              const confirmed = window.confirm(
                `Supprimer la tâche « ${task.title} » ?\n\nElle sera retirée du tableau et ses commentaires seront perdus.`,
              );
              if (!confirmed) return;
              deleteTask(task.id);
              onClose();
            }}
          >
            <Trash2 size={15} />
            Supprimer
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onClose();
              onOpenProject(task.projectId);
            }}
          >
            <FolderKanban size={15} />
            Ouvrir le projet
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Fermer
          </button>
        </>
      }
    >
      <div className="form-stack">
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          <Pill tone={PRIORITY_TONE[task.priority]} dot>
            Priorité {PRIORITY_LABEL[task.priority].toLowerCase()}
          </Pill>
          <Pill tone={due.tone === 'danger' ? 'red' : due.tone === 'warn' ? 'amber' : 'gray'}>
            {due.label}
          </Pill>
          <Pill tone={task.status === 'termine' ? 'green' : 'blue'}>
            {TASK_STATUS_LABEL[task.status]}
          </Pill>
        </div>

        <div className="meta-list">
          <div className="meta-row">
            <span className="meta-label">
              <UserRound size={14} />
              Assigné à
            </span>
            <span className="meta-value" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Avatar member={assignee} size={22} />
              {assignee?.name ?? 'Non assigné'}
            </span>
          </div>
          <div className="meta-row">
            <span className="meta-label">
              <CalendarDays size={14} />
              Échéance
            </span>
            <span className="meta-value">{formatDate(task.dueDate)}</span>
          </div>
          <div className="meta-row">
            <span className="meta-label">
              <Clock size={14} />
              Créée le
            </span>
            <span className="meta-value">{formatDate(task.createdAt)}</span>
          </div>
        </div>

        {task.description && (
          <p style={{ fontSize: 12.5, lineHeight: 1.65, color: '#33465e' }}>
            {task.description}
          </p>
        )}

        <div className="field">
          <span className="field-label">Changer le statut</span>
          <div className="segmented">
            {TASK_STATUS_ORDER.map((status) => (
              <button
                key={status}
                type="button"
                className={`segment${task.status === status ? ' active' : ''}`}
                onClick={() => updateTaskStatus(task.id, status)}
              >
                {TASK_STATUS_LABEL[status]}
              </button>
            ))}
          </div>
        </div>

        <Comments targetType="task" targetId={task.id} title="Discussion" />
      </div>
    </Modal>
  );
}
