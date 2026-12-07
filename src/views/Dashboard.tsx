import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  FolderOpen,
  ListChecks,
  Plus,
  Users,
} from 'lucide-react';
import {
  activitySeries,
  dateKey,
  formatBytes,
  formatDateShort,
  parseDate,
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_ORDER,
  PROJECT_STATUS_TONE,
  relativeTime,
  TASK_STATUS_LABEL,
  tasksOfProject,
  totalStorage,
} from '../lib';
import { useApp } from '../store';
import type { CreateKind, Project, ProjectStatus, Task, View } from '../types';
import { Avatar, EmptyState, Pill, Progress } from '../components/ui';

const STATUS_COLORS: Record<ProjectStatus, string> = {
  'en-cours': '#1F5EA8',
  'en-attente': '#94B521',
  termine: '#C9DAEE',
};

function MetricCard({
  icon,
  tone,
  value,
  label,
  note,
  danger,
  onClick,
}: {
  icon: ReactNode;
  tone: string;
  value: number;
  label: string;
  note: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="metric" onClick={onClick}>
      <span className={`metric-icon tone-${tone}`}>{icon}</span>
      <span className="metric-main">
        <span className="metric-value">{value}</span>
        <span className="metric-label">{label}</span>
        <span className={`metric-note${danger ? ' danger' : ''}`}>{note}</span>
      </span>
    </button>
  );
}

type CalendarEntry = {
  id: string;
  kind: 'project' | 'task';
  label: string;
  meta: string;
};

function CalendarCard({
  projects,
  tasks,
  onOpenProject,
  onOpenTask,
}: {
  projects: Project[];
  tasks: Task[];
  onOpenProject: (projectId: string) => void;
  onOpenTask: (taskId: string) => void;
}) {
  const dayFormatter = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const entriesByDay = new Map<string, CalendarEntry[]>();
  const addEntry = (key: string, entry: CalendarEntry) => {
    const list = entriesByDay.get(key);
    if (list) list.push(entry);
    else entriesByDay.set(key, [entry]);
  };
  projects.forEach((project) => {
    addEntry(project.deadline, {
      id: project.id,
      kind: 'project',
      label: project.name,
      meta: `Projet · ${PROJECT_STATUS_LABEL[project.status]}`,
    });
  });
  tasks
    .filter((task) => task.status !== 'termine')
    .forEach((task) => {
      addEntry(task.dueDate, {
        id: task.id,
        kind: 'task',
        label: task.title,
        meta: `Tâche · ${TASK_STATUS_LABEL[task.status]}`,
      });
    });

  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  // A day pinned open by a tap, for pointers that cannot hover.
  const [openDay, setOpenDay] = useState<string | null>(null);

  useEffect(() => {
    if (!openDay) return;
    const closeOnOutsideTap = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('.calendar-day.is-open')) return;
      setOpenDay(null);
    };
    document.addEventListener('pointerdown', closeOnOutsideTap);
    return () => document.removeEventListener('pointerdown', closeOnOutsideTap);
  }, [openDay]);

  function toggleDay(key: string) {
    // Desktop keeps the hover-only behaviour; a tap pins the list on touch.
    if (window.matchMedia('(hover: hover)').matches) return;
    setOpenDay((current) => (current === key ? null : key));
  }

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const todayKey = dateKey(new Date());
  const lead = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const dayCount = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ];
  const monthLabel = new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
  }).format(month);

  function shiftMonth(delta: number) {
    setOpenDay(null);
    setMonth(new Date(year, monthIndex + delta, 1));
  }

  return (
    <section className="card calendar-card">
      <div className="card-head">
        <div>
          <div className="card-title">Calendrier</div>
          <div className="card-sub">Échéances des projets et des tâches</div>
        </div>
        <div className="calendar-nav">
          <button
            type="button"
            className="icon-btn small"
            onClick={() => shiftMonth(-1)}
            aria-label="Mois précédent"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="icon-btn small"
            onClick={() => shiftMonth(1)}
            aria-label="Mois suivant"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="card-body">
        <div className="calendar-month">{monthLabel}</div>
        <div className="calendar-weekdays" aria-hidden="true">
          {['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="calendar-grid">
          {cells.map((day, index) => {
            if (day === null) {
              return <span className="calendar-day is-empty" key={`empty-${index}`} />;
            }
            const date = new Date(year, monthIndex, day);
            const key = dateKey(date);
            const entries = entriesByDay.get(key) ?? [];
            const hasProject = entries.some((entry) => entry.kind === 'project');
            const hasTask = entries.some((entry) => entry.kind === 'task');
            return (
              <div
                className={`calendar-day${key === todayKey ? ' today' : ''}${
                  entries.length > 0 ? ' has-events' : ''
                }${openDay === key ? ' is-open' : ''}`}
                key={key}
                tabIndex={entries.length > 0 ? 0 : undefined}
                onClick={entries.length > 0 ? () => toggleDay(key) : undefined}
                aria-expanded={
                  entries.length > 0 && openDay !== null ? openDay === key : undefined
                }
                aria-label={
                  entries.length > 0
                    ? `${dayFormatter.format(date)} : ${entries
                        .map((entry) => entry.label)
                        .join(', ')}`
                    : undefined
                }
              >
                <span className="calendar-day-number">{day}</span>
                {(hasProject || hasTask) && (
                  <span className="calendar-dots" aria-hidden="true">
                    {hasProject && <i className="calendar-dot project" />}
                    {hasTask && <i className="calendar-dot task" />}
                  </span>
                )}
                {entries.length > 0 && (
                  <span className="calendar-tip">
                    <span className="calendar-tip-date">
                      {dayFormatter.format(date)}
                    </span>
                    {entries.map((entry, entryIndex) => (
                      <button
                        type="button"
                        className="calendar-tip-row"
                        key={`${key}-${entryIndex}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenDay(null);
                          if (entry.kind === 'project') onOpenProject(entry.id);
                          else onOpenTask(entry.id);
                        }}
                      >
                        <i className={`calendar-dot ${entry.kind}`} />
                        <span className="calendar-tip-text">
                          <span className="calendar-tip-label">{entry.label}</span>
                          <span className="calendar-tip-meta">{entry.meta}</span>
                        </span>
                      </button>
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="calendar-legend">
          <span>
            <i className="calendar-dot project" />
            Projet
          </span>
          <span>
            <i className="calendar-dot task" />
            Tâche
          </span>
        </div>
      </div>
    </section>
  );
}

export function Dashboard({
  navigate,
  onCreate,
  onOpenTask,
}: {
  navigate: (view: View) => void;
  onCreate: (kind: CreateKind) => void;
  onOpenTask: (taskId: string) => void;
}) {
  const { data, me } = useApp();
  const projects = data.projects;
  const activeProjects = projects.filter((project) => project.status === 'en-cours').length;
  const openTasks = data.tasks.filter((task) => task.status !== 'termine').length;
  const inProgress = data.tasks.filter((task) => task.status === 'en-cours').length;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const lateTasks = data.tasks.filter(
    (task) =>
      task.status !== 'termine' && parseDate(task.dueDate).getTime() < todayStart.getTime(),
  ).length;
  const series = activitySeries(data);
  const weekTotal = series.reduce((sum, point) => sum + point.value, 0);
  const chartMax = Math.max(4, ...series.map((point) => point.value));

  const width = 600;
  const top = 14;
  const bottom = 166;
  const left = 4;
  const right = 596;
  const coords = series.map((point, index) => ({
    x: left + (index * (right - left)) / (series.length - 1),
    y: bottom - (point.value / chartMax) * (bottom - top),
    value: point.value,
  }));
  const line = coords
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(' ');
  const area = `${line} L${right},${bottom + 4} L${left},${bottom + 4} Z`;

  const statusData = PROJECT_STATUS_ORDER.map((status) => ({
    status,
    count: projects.filter((project) => project.status === status).length,
    color: STATUS_COLORS[status],
  }));

  const projectRows = projects.slice(0, 4).map((project) => {
    const tasks = tasksOfProject(data, project.id);
    const done = tasks.filter((task) => task.status === 'termine').length;
    return {
      project,
      client: data.clients.find((item) => item.id === project.clientId),
      progress: tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100),
    };
  });

  const progressProjects = projects
    .map((project) => {
      const tasks = tasksOfProject(data, project.id);
      const done = tasks.filter((task) => task.status === 'termine').length;
      return {
        project,
        total: tasks.length,
        done,
        progress: tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100),
      };
    })
    .filter((item) => item.total > 0)
    .sort((a, b) => a.progress - b.progress)
    .slice(0, 4);

  const feed = data.activity.slice(0, 5);
  const firstName = me?.name.split(' ')[0] ?? '';

  const donutRadius = 52;
  const circumference = 2 * Math.PI * donutRadius;
  const donutSegments = statusData.map((segment, index) => {
    const length = (segment.count / Math.max(1, projects.length)) * circumference;
    const offset =
      (statusData.slice(0, index).reduce((sum, item) => sum + item.count, 0) /
        Math.max(1, projects.length)) *
      circumference;
    return { ...segment, length, offset };
  });

  return (
    <>
      <div className="greeting">
        <div>
          <h1 className="greeting-title">
            Bonjour, {firstName}
            <span className="greeting-accent" aria-hidden="true" />
          </h1>
          <p className="greeting-date">
            Voici un aperçu de votre studio aujourd’hui.
          </p>
        </div>
        <div className="greeting-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onCreate('task')}
          >
            <ListChecks size={16} />
            Nouvelle tâche
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onCreate('project')}
          >
            <Plus size={16} />
            Nouveau projet
          </button>
        </div>
      </div>

      <div className="metrics">
        <MetricCard
          icon={<FolderKanban size={18} />}
          tone="blue"
          value={activeProjects}
          label="Projets actifs"
          note={`${projects.length} projets au total`}
          onClick={() => navigate({ name: 'projects' })}
        />
        <MetricCard
          icon={<ListChecks size={18} />}
          tone="amber"
          value={inProgress}
          label="Tâches en cours"
          note={lateTasks > 0 ? `${lateTasks} en retard` : `${openTasks} tâches ouvertes`}
          danger={lateTasks > 0}
          onClick={() => navigate({ name: 'tasks' })}
        />
        <MetricCard
          icon={<FolderOpen size={18} />}
          tone="teal"
          value={data.files.length}
          label="Fichiers"
          note={formatBytes(totalStorage(data))}
          onClick={() => navigate({ name: 'files' })}
        />
        <MetricCard
          icon={<Users size={18} />}
          tone="violet"
          value={data.clients.length}
          label="Clients"
          note="Répertoire partagé"
          onClick={() => navigate({ name: 'clients' })}
        />
      </div>

      <div className="dashboard-layout">
        <div className="dash-main">
          <section className="card projects-panel">
            <div className="card-head">
              <div>
                <div className="card-title">Projets</div>
                <div className="card-sub">Vos projets en cours et à venir</div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate({ name: 'projects' })}
              >
                Tout voir
                <ArrowUpRight size={14} />
              </button>
            </div>
            {projectRows.length === 0 ? (
              <EmptyState
                icon={<FolderKanban size={20} />}
                title="Aucun projet"
                text="Créez un premier projet pour lancer votre espace de travail."
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Projet</th>
                      <th>Statut</th>
                      <th>Progression</th>
                      <th>Échéance</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {projectRows.map(({ project, client, progress }) => (
                      <tr key={project.id}>
                        <td>
                          <button
                            type="button"
                            className="table-link"
                            onClick={() =>
                              navigate({ name: 'project', id: project.id })
                            }
                          >
                            {project.name}
                          </button>
                          <span className="table-sub">
                            {client?.name ?? 'Client non renseigné'}
                          </span>
                        </td>
                        <td>
                          <Pill tone={PROJECT_STATUS_TONE[project.status]} dot>
                            {PROJECT_STATUS_LABEL[project.status]}
                          </Pill>
                        </td>
                        <td>
                          <div className="table-progress">
                            <Progress value={progress} small />
                            <span className="table-progress-value">{progress}%</span>
                          </div>
                        </td>
                        <td>
                          <span className="table-date">
                            <CalendarDays size={13} />
                            {formatDateShort(project.deadline)}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="row-arrow"
                            aria-label={`Ouvrir le projet ${project.name}`}
                            onClick={() =>
                              navigate({ name: 'project', id: project.id })
                            }
                          >
                            <ArrowUpRight size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Activité</div>
                <div className="card-sub">Les sept derniers jours dans votre espace</div>
              </div>
              <div className="head-actions">
                <div className="chart-summary">
                  <span className="chart-total">{weekTotal}</span>
                  <span className="chart-total-label">actions</span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate({ name: 'reports' })}
                >
                  Rapport
                </button>
              </div>
            </div>
            <div className="card-body chart-area">
              <svg
                className="chart-svg"
                viewBox={`0 0 ${width} 180`}
                preserveAspectRatio="none"
                role="img"
                aria-label={`Activité des sept derniers jours : ${weekTotal} actions`}
              >
                <defs>
                  <linearGradient id="dcChartFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1F5EA8" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#1F5EA8" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75].map((ratio) => (
                  <line
                    key={ratio}
                    x1={left}
                    x2={right}
                    y1={top + (bottom - top) * ratio}
                    y2={top + (bottom - top) * ratio}
                    stroke="#E2EAF4"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <path d={area} fill="url(#dcChartFill)" />
                <path
                  d={line}
                  fill="none"
                  stroke="#1F5EA8"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className="chart-labels">
                {series.map((point) => (
                  <div className="chart-day" key={point.full}>
                    <strong>{point.value}</strong>
                    {point.label}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Activité récente</div>
                <div className="card-sub">Ce qui bouge dans l’équipe</div>
              </div>
              <span className="tag">
                <CalendarDays size={11} />
                Aujourd’hui
              </span>
            </div>
            <div className="card-body">
              <div className="feed">
                {feed.map((entry) => {
                  const member = data.members.find((item) => item.id === entry.memberId);
                  return (
                    <div className="feed-item" key={entry.id}>
                      <Avatar member={member} size={30} />
                      <div className="feed-body">
                        <div className="feed-text">
                          <strong>{member?.name ?? 'Un membre'}</strong> {entry.text}
                        </div>
                        <div className="feed-time">{relativeTime(entry.createdAt)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        <aside className="dash-side">
          <CalendarCard
            projects={projects}
            tasks={data.tasks}
            onOpenProject={(projectId) => navigate({ name: 'project', id: projectId })}
            onOpenTask={onOpenTask}
          />

          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Répartition</div>
                <div className="card-sub">Projets par statut</div>
              </div>
            </div>
            <div className="card-body">
              <div className="donut-wrap">
                <div className="donut">
                  <svg viewBox="0 0 132 132" aria-hidden="true">
                    <circle
                      cx="66"
                      cy="66"
                      r={donutRadius}
                      fill="none"
                      stroke="#E2EAF4"
                      strokeWidth="14"
                    />
                    {donutSegments
                      .filter((segment) => segment.count > 0)
                      .map((segment) => (
                        <circle
                          key={segment.status}
                          cx="66"
                          cy="66"
                          r={donutRadius}
                          fill="none"
                          stroke={segment.color}
                          strokeWidth="14"
                          strokeDasharray={`${segment.length} ${circumference - segment.length}`}
                          strokeDashoffset={-segment.offset}
                        />
                      ))}
                  </svg>
                  <div className="donut-center">
                    <span className="donut-value">{projects.length}</span>
                    <span className="donut-label">projets</span>
                  </div>
                </div>
                <div className="legend">
                  {statusData.map((segment) => (
                    <div className="legend-row" key={segment.status}>
                      <span
                        className="legend-dot"
                        style={{ background: segment.color }}
                      />
                      <span className="legend-name">
                        {PROJECT_STATUS_LABEL[segment.status]}
                      </span>
                      <span className="legend-value">{segment.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Progression</div>
                <div className="card-sub">Avancement des tâches par projet</div>
              </div>
              <button
                type="button"
                className="card-link"
                onClick={() => navigate({ name: 'projects' })}
              >
                Projets
              </button>
            </div>
            <div className="card-body">
              {progressProjects.length === 0 ? (
                <p className="muted" style={{ fontSize: 12 }}>
                  Aucune tâche planifiée pour l’instant.
                </p>
              ) : (
                <div className="progress-list">
                  {progressProjects.map((item) => (
                    <div className="progress-item" key={item.project.id}>
                      <div className="progress-item-head">
                        <span className="progress-item-name">{item.project.name}</span>
                        <span className="progress-item-meta">
                          {item.done}/{item.total} · {item.progress}%
                        </span>
                      </div>
                      <Progress value={item.progress} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
