import { useState, type DragEvent } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import {
  dueInfo,
  nextTaskStatus,
  PRIORITY_LABEL,
  PRIORITY_TONE,
  TASK_STATUS_LABEL,
} from '../lib';
import { useApp } from '../store';
import type { TaskStatus } from '../types';
import { Avatar, Pill, StatusButton, cardButtonProps } from '../components/ui';

type Filter = 'toutes' | TaskStatus;

const COLUMNS: TaskStatus[] = ['a-faire', 'en-cours', 'termine'];

export function TasksView({
  onCreate,
  onOpenTask,
}: {
  onCreate: () => void;
  onOpenTask: (id: string) => void;
}) {
  const { data, updateTaskStatus } = useApp();
  const [filter, setFilter] = useState<Filter>('toutes');
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);

  function dropOn(status: TaskStatus, event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/plain') || dragTaskId;
    if (id) updateTaskStatus(id, status);
    setDragTaskId(null);
    setOverColumn(null);
  }

  const filters: Array<{ key: Filter; label: string }> = [
    { key: 'toutes', label: 'Toutes' },
    { key: 'a-faire', label: 'À faire' },
    { key: 'en-cours', label: 'En cours' },
    { key: 'termine', label: 'Terminées' },
  ];

  const counts = (key: Filter) =>
    key === 'toutes'
      ? data.tasks.length
      : data.tasks.filter((task) => task.status === key).length;

  const tasks = data.tasks
    .filter((task) => filter === 'toutes' || task.status === filter)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <>
      <div className="section-head">
        <div>
          <div className="section-title">Tâches</div>
          <div className="section-sub">
            Planifiez, assignez et faites avancer le travail de l’équipe.
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          <Plus size={16} />
          Nouvelle tâche
        </button>
      </div>

      <div className="toolbar">
        <div className="filters" role="group" aria-label="Filtrer les tâches">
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
        <span className="toolbar-count">
          {tasks.length} tâche{tasks.length > 1 ? 's' : ''} affichée
          {tasks.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="kanban">
        {COLUMNS.map((status) => {
          const columnTasks = tasks.filter((task) => task.status === status);
          return (
            <section
              className={`kanban-col${dragTaskId && overColumn === status ? ' drop-target' : ''}`}
              key={status}
            >
              <div className="kanban-head">
                <div className="kanban-title">
                  {TASK_STATUS_LABEL[status]}
                  <span className="kanban-count">{columnTasks.length}</span>
                </div>
              </div>

              <div
                className="kanban-cards"
                onDragOver={(event) => {
                  event.preventDefault();
                  setOverColumn(status);
                }}
                onDragLeave={() =>
                  setOverColumn((current) => (current === status ? null : current))
                }
                onDrop={(event) => dropOn(status, event)}
              >
                {columnTasks.map((task) => {
                  const project = data.projects.find(
                    (item) => item.id === task.projectId,
                  );
                  const assignee = data.members.find(
                    (item) => item.id === task.assigneeId,
                  );
                  const due = dueInfo(task.dueDate, task.status === 'termine');
                  return (
                    <div
                      className={`task-card${dragTaskId === task.id ? ' dragging' : ''}`}
                      key={task.id}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/plain', task.id);
                        event.dataTransfer.effectAllowed = 'move';
                        setDragTaskId(task.id);
                      }}
                      onDragEnd={() => {
                        setDragTaskId(null);
                        setOverColumn(null);
                      }}
                      {...cardButtonProps(() => onOpenTask(task.id))}
                    >
                      <div className="task-card-top">
                        <Pill tone={PRIORITY_TONE[task.priority]}>
                          {PRIORITY_LABEL[task.priority]}
                        </Pill>
                        <StatusButton
                          status={task.status}
                          label={`Statut : ${TASK_STATUS_LABEL[task.status]}. Faire avancer la tâche.`}
                          onClick={() =>
                            updateTaskStatus(task.id, nextTaskStatus(task.status))
                          }
                        />
                      </div>
                      <div
                        className={`task-card-title${task.status === 'termine' ? ' done' : ''}`}
                      >
                        {task.title}
                      </div>
                      {task.description && (
                        <p className="task-card-desc">{task.description}</p>
                      )}
                      <span className="task-card-project">
                        {project?.name ?? 'Projet supprimé'}
                      </span>
                      <div className="task-card-foot">
                        <span className={`task-due ${due.tone}`}>
                          <CalendarDays size={12} />
                          {due.label}
                        </span>
                        <Avatar member={assignee} size={24} />
                      </div>
                    </div>
                  );
                })}

                {columnTasks.length === 0 && (
                  <div className="kanban-empty">Aucune tâche</div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
