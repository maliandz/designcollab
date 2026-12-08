import { CalendarRange } from 'lucide-react';
import { formatDate, parseDate, PROJECT_STATUS_LABEL, projectProgress } from '../lib';
import { useApp } from '../store';
import type { View } from '../types';
import { EmptyState, Pill, Progress } from '../components/ui';

const DAY = 86_400_000;

export function TimelineView({ navigate }: { navigate: (view: View) => void }) {
  const { data, me } = useApp();

  const projects = [...data.projects].sort((a, b) => a.deadline.localeCompare(b.deadline));
  if (projects.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={<CalendarRange size={22} />}
          title="Aucun projet à planifier"
          text="Créez un projet pour voir sa timeline."
        />
      </div>
    );
  }

  const starts = projects.map((project) => parseDate(project.createdAt).getTime());
  const ends = projects.map((project) => parseDate(project.deadline).getTime());
  const min = Math.min(...starts);
  const max = Math.max(...ends, min + DAY * 7);
  const span = Math.max(DAY, max - min);

  const months: Array<{ label: string; left: number }> = [];
  const cursor = new Date(min);
  cursor.setDate(1);
  cursor.setHours(0, 0, 0, 0);
  while (cursor.getTime() <= max) {
    months.push({
      label: new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(cursor),
      left: ((cursor.getTime() - min) / span) * 100,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return (
    <div className="tool-page">
      <div className="section-head">
        <div>
          <div className="section-title">Timeline des projets</div>
          <div className="section-sub">
            Du lancement à l’échéance, avec les jalons de tâches. Vue de {me?.name ?? 'projet'}.
          </div>
        </div>
      </div>

      <section className="card">
        <div className="timeline">
          <div className="timeline-scale">
            {months.map((month) => (
              <span
                className="timeline-month"
                key={`${month.label}-${month.left}`}
                style={{ left: `${month.left}%` }}
              >
                {month.label}
              </span>
            ))}
          </div>

          {projects.map((project) => {
            const start = parseDate(project.createdAt).getTime();
            const end = Math.max(parseDate(project.deadline).getTime(), start + DAY);
            const left = ((start - min) / span) * 100;
            const width = Math.max(3, ((end - start) / span) * 100);
            const tasks = data.tasks.filter((task) => task.projectId === project.id);
            return (
              <button
                type="button"
                className="timeline-row"
                key={project.id}
                onClick={() => navigate({ name: 'project', id: project.id })}
              >
                <span className="timeline-row-label">
                  <span className="timeline-row-name">{project.name}</span>
                  <span className="timeline-row-meta">
                    {formatDate(project.deadline)} · {PROJECT_STATUS_LABEL[project.status]}
                  </span>
                </span>
                <span className="timeline-track">
                  <span
                    className={`timeline-bar status-${project.status}`}
                    style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
                  >
                    <span className="timeline-bar-fill" style={{ width: `${projectProgress(data, project.id)}%` }} />
                  </span>
                  {tasks.map((task) => {
                    const at = parseDate(task.dueDate).getTime();
                    const pos = Math.min(100, Math.max(0, ((at - min) / span) * 100));
                    return (
                      <span
                        key={task.id}
                        className={`timeline-dot ${task.status}`}
                        style={{ left: `${pos}%` }}
                        title={`${task.title} — ${formatDate(task.dueDate)}`}
                      />
                    );
                  })}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Jalons à venir</div>
            <div className="card-sub">Tâches ouvertes triées par échéance</div>
          </div>
        </div>
        <div className="card-body tool-stack">
          {data.tasks
            .filter((task) => task.status !== 'termine')
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .slice(0, 6)
            .map((task) => {
              const project = data.projects.find((item) => item.id === task.projectId);
              return (
                <div className="milestone" key={task.id}>
                  <span className="milestone-date">{formatDate(task.dueDate)}</span>
                  <span className="milestone-title">{task.title}</span>
                  <span className="milestone-project">{project?.name ?? '—'}</span>
                  <Pill tone={task.status === 'en-cours' ? 'blue' : 'gray'}>
                    {task.status === 'en-cours' ? 'En cours' : 'À faire'}
                  </Pill>
                </div>
              );
            })}
          {data.tasks.every((task) => task.status === 'termine') && (
            <span className="tool-muted">Toutes les tâches sont terminées.</span>
          )}
          <div className="timeline-legend">
            <span><i className="legend-dot a-faire" /> À faire</span>
            <span><i className="legend-dot en-cours" /> En cours</span>
            <span><i className="legend-dot termine" /> Terminé</span>
          </div>
          <Progress value={100} small />
        </div>
      </section>
    </div>
  );
}
