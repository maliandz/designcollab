import { useState } from 'react';
import { Download } from 'lucide-react';
import { dateKey, parseDate } from '../lib';
import { useApp } from '../store';
import type { ActivityKind } from '../types';
import { Modal } from './Modal';

const KINDS: ActivityKind[] = ['project', 'task', 'file', 'comment', 'client'];

const KIND_LABEL: Record<ActivityKind, string> = {
  project: 'Projets',
  task: 'Tâches',
  file: 'Fichiers',
  comment: 'Commentaires',
  client: 'Clients',
};

type Granularity = 'jour' | 'semaine' | 'mois';

const GRANULARITY_ORDER: Granularity[] = ['jour', 'semaine', 'mois'];

const GRANULARITY_LABEL: Record<Granularity, string> = {
  jour: 'Jour',
  semaine: 'Semaine',
  mois: 'Mois',
};

const dayLabelFormatter = new Intl.DateTimeFormat('fr-FR', {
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

type Counts = Record<ActivityKind, number>;

type ActivityPoint = { kind: ActivityKind; at: number; memberId: string };

type Bucket = {
  label: string;
  start: number;
  end: number;
  counts: Counts;
  total: number;
};

function emptyCounts(): Counts {
  return { project: 0, task: 0, file: 0, comment: 0, client: 0 };
}

function totalOf(counts: Counts): number {
  return KINDS.reduce((sum, kind) => sum + counts[kind], 0);
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfWeek(date: Date): Date {
  const copy = startOfDay(date);
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
  return copy;
}

function buildBuckets(granularity: Granularity, activity: ActivityPoint[]): Bucket[] {
  const today = startOfDay(new Date());
  const buckets: Bucket[] = [];

  const push = (label: string, start: Date, end: Date) => {
    const counts = emptyCounts();
    const from = start.getTime();
    const to = end.getTime();
    for (const entry of activity) {
      if (entry.at >= from && entry.at < to) counts[entry.kind] += 1;
    }
    buckets.push({ label, start: from, end: to, counts, total: totalOf(counts) });
  };

  if (granularity === 'jour') {
    for (let offset = 13; offset >= 0; offset -= 1) {
      const start = new Date(today);
      start.setDate(start.getDate() - offset);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      push(dayLabelFormatter.format(start).replace('.', ''), start, end);
    }
  } else if (granularity === 'semaine') {
    const thisWeek = startOfWeek(today);
    for (let offset = 7; offset >= 0; offset -= 1) {
      const start = new Date(thisWeek);
      start.setDate(start.getDate() - offset * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const lastDay = new Date(end);
      lastDay.setDate(lastDay.getDate() - 1);
      push(
        `${shortFormatter.format(start)} – ${shortFormatter.format(lastDay)}`,
        start,
        end,
      );
    }
  } else {
    for (let offset = 5; offset >= 0; offset -= 1) {
      const start = new Date(today.getFullYear(), today.getMonth() - offset, 1);
      const end = new Date(today.getFullYear(), today.getMonth() - offset + 1, 1);
      push(monthFormatter.format(start), start, end);
    }
  }

  return buckets;
}

export function ActivityReport({ onClose }: { onClose: () => void }) {
  const { data } = useApp();
  const [granularity, setGranularity] = useState<Granularity>('semaine');

  const activity: ActivityPoint[] = data.activity.map((entry) => ({
    kind: entry.kind,
    at: parseDate(entry.createdAt).getTime(),
    memberId: entry.memberId,
  }));

  const buckets = buildBuckets(granularity, activity);
  const grandTotal = buckets.reduce((sum, bucket) => sum + bucket.total, 0);
  const rangeStart = buckets.length > 0 ? buckets[0].start : 0;
  const rangeEnd = buckets.length > 0 ? buckets[buckets.length - 1].end : 0;

  let busiest: Bucket | null = null;
  for (const bucket of buckets) {
    if (bucket.total > 0 && (!busiest || bucket.total > busiest.total)) busiest = bucket;
  }

  const memberCounts = new Map<string, number>();
  for (const entry of activity) {
    if (entry.at >= rangeStart && entry.at < rangeEnd) {
      memberCounts.set(entry.memberId, (memberCounts.get(entry.memberId) ?? 0) + 1);
    }
  }
  let topMemberId = '';
  let topMemberCount = 0;
  memberCounts.forEach((count, memberId) => {
    if (count > topMemberCount) {
      topMemberCount = count;
      topMemberId = memberId;
    }
  });
  const topMember = data.members.find((member) => member.id === topMemberId);

  const totals = KINDS.map((kind) =>
    buckets.reduce((sum, bucket) => sum + bucket.counts[kind], 0),
  );

  function exportCsv() {
    const header = ['Période', ...KINDS.map((kind) => KIND_LABEL[kind]), 'Total'];
    const rows = buckets.map((bucket) => [
      bucket.label,
      ...KINDS.map((kind) => String(bucket.counts[kind])),
      String(bucket.total),
    ]);
    const footer = [
      'Total',
      ...totals.map((value) => String(value)),
      String(grandTotal),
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

  return (
    <Modal
      title="Rapport d’activité"
      subtitle="Toutes les actions de l’espace, regroupées par période."
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}>
            <Download size={15} />
            Exporter en CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Fermer
          </button>
        </>
      }
    >
      <div className="form-stack">
        <div className="segmented">
          {GRANULARITY_ORDER.map((option) => (
            <button
              key={option}
              type="button"
              className={`segment${granularity === option ? ' active' : ''}`}
              onClick={() => setGranularity(option)}
            >
              {GRANULARITY_LABEL[option]}
            </button>
          ))}
        </div>

        <div className="report-stats">
          <div className="report-stat">
            <span className="report-stat-label">Actions</span>
            <span className="report-stat-value">{grandTotal}</span>
            <span className="report-stat-note">
              {buckets.length} {buckets.length > 1 ? 'périodes' : 'période'}
            </span>
          </div>
          <div className="report-stat">
            <span className="report-stat-label">Période la plus active</span>
            <span className="report-stat-value">{busiest ? busiest.label : '—'}</span>
            <span className="report-stat-note">
              {busiest ? `${busiest.total} actions` : 'Aucune action'}
            </span>
          </div>
          <div className="report-stat">
            <span className="report-stat-label">Membre le plus actif</span>
            <span className="report-stat-value">{topMember?.name ?? '—'}</span>
            <span className="report-stat-note">
              {topMemberCount > 0 ? `${topMemberCount} actions` : 'Aucune action'}
            </span>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table report-table">
            <thead>
              <tr>
                <th>Période</th>
                {KINDS.map((kind) => (
                  <th key={kind} className="num">
                    {KIND_LABEL[kind]}
                  </th>
                ))}
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket) => (
                <tr key={bucket.label}>
                  <td>{bucket.label}</td>
                  {KINDS.map((kind) => (
                    <td key={kind} className="num">
                      {bucket.counts[kind]}
                    </td>
                  ))}
                  <td className="num report-total">{bucket.total}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                {totals.map((value, index) => (
                  <td key={KINDS[index]} className="num">
                    {value}
                  </td>
                ))}
                <td className="num report-total">{grandTotal}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
          Les actions sont comptées à leur date d’enregistrement dans l’espace de travail.
          L’export CSV reprend ce tableau.
        </p>
      </div>
    </Modal>
  );
}
