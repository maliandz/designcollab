import { dateKey, parseDate } from './lib';
import type { Activity, ActivityKind, AppData } from './types';

export type Granularity = 'jour' | 'semaine' | 'mois';

export const GRANULARITY_ORDER: Granularity[] = ['jour', 'semaine', 'mois'];

export const GRANULARITY_LABEL: Record<Granularity, string> = {
  jour: 'Jour',
  semaine: 'Semaine',
  mois: 'Mois',
};

export const ACTIVITY_KINDS: ActivityKind[] = [
  'project',
  'task',
  'file',
  'comment',
  'client',
];

export const ACTIVITY_KIND_LABEL: Record<ActivityKind, string> = {
  project: 'Projets',
  task: 'Tâches',
  file: 'Fichiers',
  comment: 'Commentaires',
  client: 'Clients',
};

export type ActivityCounts = Record<ActivityKind, number>;

export type ActivityBucket = {
  label: string;
  short: string;
  start: number;
  end: number;
  counts: ActivityCounts;
  total: number;
};

const dayFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const shortFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
});
const monthFormatter = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
});
const monthShortFormatter = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

function emptyActivityCounts(): ActivityCounts {
  return { project: 0, task: 0, file: 0, comment: 0, client: 0 };
}

export function activityTotal(counts: ActivityCounts): number {
  return ACTIVITY_KINDS.reduce((sum, kind) => sum + counts[kind], 0);
}

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfWeek(date: Date): Date {
  const copy = startOfDay(date);
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
  return copy;
}

function periodStart(date: Date, granularity: Granularity): Date {
  if (granularity === 'jour') return startOfDay(date);
  if (granularity === 'semaine') return startOfWeek(date);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function nextPeriod(date: Date, granularity: Granularity): Date {
  if (granularity === 'jour') {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    return next;
  }
  if (granularity === 'semaine') {
    const next = new Date(date);
    next.setDate(next.getDate() + 7);
    return next;
  }
  return new Date(date.getFullYear(), date.getMonth() + 1, 1);
}

function bucketLabels(
  start: Date,
  end: Date,
  granularity: Granularity,
): { label: string; short: string } {
  if (granularity === 'jour') {
    return {
      label: dayFormatter.format(start).replace('.', ''),
      short: shortFormatter.format(start),
    };
  }
  if (granularity === 'semaine') {
    const lastDay = new Date(end);
    lastDay.setDate(lastDay.getDate() - 1);
    return {
      label: `${shortFormatter.format(start)} – ${shortFormatter.format(lastDay)}`,
      short: shortFormatter.format(start),
    };
  }
  return {
    label: monthFormatter.format(start),
    short: monthShortFormatter.format(start).replace('.', ''),
  };
}

/** Builds every period from the first recorded activity up to today. */
export function buildActivityBuckets(
  granularity: Granularity,
  activity: Activity[],
): ActivityBucket[] {
  if (activity.length === 0) return [];

  const countsByStart = new Map<number, ActivityCounts>();
  let firstStart = periodStart(parseDate(activity[0].createdAt), granularity);

  for (const entry of activity) {
    const start = periodStart(parseDate(entry.createdAt), granularity);
    if (start.getTime() < firstStart.getTime()) firstStart = start;
    const counts = countsByStart.get(start.getTime()) ?? emptyActivityCounts();
    counts[entry.kind] += 1;
    countsByStart.set(start.getTime(), counts);
  }

  const lastStart = periodStart(startOfDay(new Date()), granularity);
  const buckets: ActivityBucket[] = [];
  let cursor = firstStart;

  while (cursor.getTime() <= lastStart.getTime()) {
    const end = nextPeriod(cursor, granularity);
    const counts = countsByStart.get(cursor.getTime()) ?? emptyActivityCounts();
    const labels = bucketLabels(cursor, end, granularity);
    buckets.push({
      label: labels.label,
      short: labels.short,
      start: cursor.getTime(),
      end: end.getTime(),
      counts,
      total: activityTotal(counts),
    });
    cursor = end;
  }

  return buckets;
}

export type ProjectBreakdownRow = {
  id: string | null;
  name: string;
  count: number;
  share: number;
  topMemberName: string | null;
};

type BreakdownData = Pick<AppData, 'projects' | 'tasks' | 'files' | 'members'>;

const QUOTED_NAME = /«\s*([^»]+?)\s*»/g;

/** Activities only carry their sentence, so the project is read back from it. */
function projectIdOfActivity(
  entry: Activity,
  data: BreakdownData,
): string | null {
  for (const match of entry.text.matchAll(QUOTED_NAME)) {
    const name = match[1];
    const task = data.tasks.find((item) => item.title === name);
    if (task) return task.projectId;
    const project = data.projects.find((item) => item.name === name);
    if (project) return project.id;
    const file = data.files.find((item) => item.name === name);
    if (file) return file.projectId;
  }
  const project = data.projects.find((item) => entry.text.includes(item.name));
  return project ? project.id : null;
}

export function buildProjectBreakdown(
  activity: Activity[],
  data: BreakdownData,
): ProjectBreakdownRow[] {
  const counts = new Map<string | null, number>();
  const memberTally = new Map<string | null, Map<string, number>>();

  for (const entry of activity) {
    const projectId = projectIdOfActivity(entry, data);
    counts.set(projectId, (counts.get(projectId) ?? 0) + 1);
    const tally = memberTally.get(projectId) ?? new Map<string, number>();
    tally.set(entry.memberId, (tally.get(entry.memberId) ?? 0) + 1);
    memberTally.set(projectId, tally);
  }

  const total = activity.length;
  const rows: ProjectBreakdownRow[] = data.projects.map((project) => ({
    id: project.id,
    name: project.name,
    count: counts.get(project.id) ?? 0,
    share: total === 0 ? 0 : (counts.get(project.id) ?? 0) / total,
    topMemberName: null,
  }));

  const unattached = counts.get(null) ?? 0;
  if (unattached > 0) {
    rows.push({
      id: null,
      name: 'Sans projet rattaché',
      count: unattached,
      share: total === 0 ? 0 : unattached / total,
      topMemberName: null,
    });
  }

  for (const row of rows) {
    const tally = memberTally.get(row.id);
    if (!tally) continue;
    const [topId] = [...tally.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
    row.topMemberName = data.members.find((member) => member.id === topId)?.name ?? null;
  }

  return rows.sort((a, b) => b.count - a.count);
}

export function sumActivityCounts(buckets: ActivityBucket[]): ActivityCounts {
  const totals = emptyActivityCounts();
  for (const bucket of buckets) {
    for (const kind of ACTIVITY_KINDS) totals[kind] += bucket.counts[kind];
  }
  return totals;
}

export function exportActivityCsv(
  buckets: ActivityBucket[],
  granularity: Granularity,
): void {
  const header = [
    'Période',
    ...ACTIVITY_KINDS.map((kind) => ACTIVITY_KIND_LABEL[kind]),
    'Total',
  ];
  const rows = buckets.map((bucket) => [
    bucket.label,
    ...ACTIVITY_KINDS.map((kind) => String(bucket.counts[kind])),
    String(bucket.total),
  ]);
  const totals = sumActivityCounts(buckets);
  const footer = [
    'Total',
    ...ACTIVITY_KINDS.map((kind) => String(totals[kind])),
    String(activityTotal(totals)),
  ];
  const csv = [header, ...rows, footer]
    .map((cells) => cells.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(';'))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `designcollab-activite-${granularity}-${dateKey(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
