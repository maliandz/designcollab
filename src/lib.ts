import type {
  AppData,
  FileKind,
  Priority,
  ProjectStatus,
  Task,
  TaskStatus,
} from './types';

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  'en-cours': 'En cours',
  termine: 'Terminé',
  'en-attente': 'En attente',
};

export const PROJECT_STATUS_TONE: Record<ProjectStatus, string> = {
  'en-cours': 'blue',
  termine: 'green',
  'en-attente': 'amber',
};

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  'a-faire': 'À faire',
  'en-cours': 'En cours',
  termine: 'Terminé',
};

export const TASK_STATUS_ORDER: TaskStatus[] = ['a-faire', 'en-cours', 'termine'];

export const PRIORITY_LABEL: Record<Priority, string> = {
  haute: 'Haute',
  moyenne: 'Moyenne',
  basse: 'Basse',
};

export const PRIORITY_TONE: Record<Priority, string> = {
  haute: 'red',
  moyenne: 'amber',
  basse: 'gray',
};

export const FILE_KIND_LABEL: Record<FileKind, string> = {
  image: 'Image',
  document: 'Document',
  presentation: 'Présentation',
  archive: 'Archive',
  autre: 'Fichier',
};

export const AVATAR_COLORS = [
  '#0F1E33',
  '#1F5EA8',
  '#3E6E9E',
  '#4B7BB5',
  '#5A7C3A',
  '#55701F',
  '#6B7A90',
  '#2C4A6E',
];

export const PROJECT_COLORS = [
  '#0F1E33',
  '#1F5EA8',
  '#3E6E9E',
  '#5A7C3A',
  '#55701F',
  '#2C4A6E',
];

// Avatar colours stored by the earlier warm palette. Workspaces saved before
// the blue restyle still carry them, so they are remapped whenever data loads.
const LEGACY_COLORS: Record<string, string> = {
  '#191716': '#0F1E33',
  '#6F7A56': '#5A7C3A',
  '#B08968': '#1F5EA8',
  '#7A6B8A': '#3E6E9E',
  '#A6625A': '#2C4A6E',
  '#8C6A4F': '#4B7BB5',
  '#4F6D7A': '#55701F',
  '#6B4B5D': '#4B7BB5',
  // Swatches from the worker's old member palette.
  '#4B5D3A': '#5A7C3A',
  '#7A4B2A': '#2C4A6E',
  '#3F4C6B': '#3E6E9E',
  '#2F5D62': '#4B7BB5',
  // Two avatar swatches dropped from AVATAR_COLORS.
  '#8A7B6A': '#6B7A90',
  '#3A3532': '#0F1E33',
};

/** Rewrites legacy warm member, client and project colours in place. */
export function retintLegacyColors(data: AppData): number {
  let changed = 0;
  for (const items of [data.members, data.clients, data.projects]) {
    for (const item of items) {
      const next = LEGACY_COLORS[String(item.color).toUpperCase()];
      if (next && next !== item.color) {
        item.color = next;
        changed += 1;
      }
    }
  }
  return changed;
}

export const PROJECT_STATUS_ORDER: ProjectStatus[] = [
  'en-cours',
  'en-attente',
  'termine',
];

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now()
    .toString(36)
    .slice(-4)}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Parse an ISO timestamp or a YYYY-MM-DD date as local time. */
export function parseDate(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(value);
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0',
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dateInputValue(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return dateKey(date);
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseDate(value));
}

export function formatDateShort(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
  }).format(parseDate(value));
}

export function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '—';
  const units = ['o', 'Ko', 'Mo', 'Go'];
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 || value >= 10 ? 0 : 1)} ${units[index]}`;
}

export function relativeTime(value: string): string {
  const then = parseDate(value).getTime();
  const diff = Date.now() - then;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'hier';
  if (days < 7) return `il y a ${days} j`;
  return formatDate(value);
}

export function dueInfo(
  dueDate: string,
  done = false,
): { label: string; tone: 'danger' | 'warn' | 'muted' } {
  if (done) return { label: formatDateShort(dueDate), tone: 'muted' };
  const target = parseDate(dueDate);
  target.setHours(12, 0, 0, 0);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { label: `En retard de ${Math.abs(diff)} j`, tone: 'danger' };
  if (diff === 0) return { label: "Aujourd'hui", tone: 'danger' };
  if (diff === 1) return { label: 'Demain', tone: 'warn' };
  if (diff <= 7) return { label: `Dans ${diff} jours`, tone: 'warn' };
  return { label: formatDateShort(dueDate), tone: 'muted' };
}

export function tasksOfProject(data: AppData, projectId: string): Task[] {
  return data.tasks
    .filter((task) => task.projectId === projectId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function projectProgress(data: AppData, projectId: string): number {
  const tasks = tasksOfProject(data, projectId);
  if (tasks.length === 0) return 0;
  const done = tasks.filter((task) => task.status === 'termine').length;
  return Math.round((done / tasks.length) * 100);
}

type ActivitySeriesPoint = { label: string; full: string; value: number };

export function activitySeries(data: AppData): ActivitySeriesPoint[] {
  const formatter = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
  const fullFormatter = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const points: ActivitySeriesPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - offset);
    const key = dateKey(day);
    const value = data.activity.filter(
      (entry) => dateKey(parseDate(entry.createdAt)) === key,
    ).length;
    points.push({
      label: formatter.format(day).replace('.', ''),
      full: fullFormatter.format(day),
      value,
    });
  }
  return points;
}

export function totalStorage(data: AppData): number {
  return data.files.reduce((sum, file) => sum + file.size, 0);
}

export function nextTaskStatus(status: TaskStatus): TaskStatus {
  if (status === 'a-faire') return 'en-cours';
  if (status === 'en-cours') return 'termine';
  return 'a-faire';
}

export function fileKindFromName(name: string, mime = ''): FileKind {
  if (mime.startsWith('image/')) return 'image';
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif'].includes(ext)) {
    return 'image';
  }
  if (['pdf', 'doc', 'docx', 'txt', 'md', 'rtf', 'pages'].includes(ext)) {
    return 'document';
  }
  if (['ppt', 'pptx', 'key', 'odp'].includes(ext)) return 'presentation';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
  return 'autre';
}
