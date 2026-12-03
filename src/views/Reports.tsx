import { useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import {
  ACTIVITY_KINDS,
  ACTIVITY_KIND_LABEL,
  activityTotal,
  buildActivityBuckets,
  buildProjectBreakdown,
  exportActivityCsv,
  GRANULARITY_LABEL,
  GRANULARITY_ORDER,
  startOfDay,
  sumActivityCounts,
  type ActivityBucket,
  type Granularity,
} from '../report';
import { parseDate } from '../lib';
import { useApp } from '../store';
import { EmptyState } from '../components/ui';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const PERIOD_NOUN: Record<Granularity, string> = {
  jour: 'jour',
  semaine: 'semaine',
  mois: 'mois',
};

function periodCountLabel(count: number, granularity: Granularity): string {
  const plural = count > 1 && granularity !== 'mois';
  return `${count} ${PERIOD_NOUN[granularity]}${plural ? 's' : ''}`;
}

export function Reports() {
  const { data } = useApp();
  const [granularity, setGranularity] = useState<Granularity>('semaine');
  const [memberFilter, setMemberFilter] = useState<string>('all');

  const activity =
    memberFilter === 'all'
      ? data.activity
      : data.activity.filter((entry) => entry.memberId === memberFilter);
  const buckets = buildActivityBuckets(granularity, activity);
  const projectRows = buildProjectBreakdown(activity, data);
  const totals = sumActivityCounts(buckets);
  const grandTotal = activityTotal(totals);

  const rangeStart = buckets.length > 0 ? buckets[0].start : 0;
  const rangeEnd = buckets.length > 0 ? buckets[buckets.length - 1].end : 0;
  const rangeLastDay = Math.min(rangeEnd - 1, startOfDay(new Date()).getTime());

  const maxPeriod = Math.max(1, ...buckets.map((bucket) => bucket.total));
  const average =
    buckets.length === 0 ? 0 : Math.round((grandTotal / buckets.length) * 10) / 10;
  const averageLabel = average.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

  const busiest = buckets.reduce<ActivityBucket | null>(
    (best, bucket) =>
      bucket.total > 0 && (!best || bucket.total > best.total) ? bucket : best,
    null,
  );

  const memberCounts = new Map<string, number>();
  for (const entry of activity) {
    const at = parseDate(entry.createdAt).getTime();
    if (at < rangeStart || at >= rangeEnd) continue;
    memberCounts.set(entry.memberId, (memberCounts.get(entry.memberId) ?? 0) + 1);
  }
  const [topMemberId, topMemberCount = 0] =
    [...memberCounts.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  const topMember = data.members.find((member) => member.id === topMemberId);

  const kindRows = ACTIVITY_KINDS.map((kind) => ({
    kind,
    label: ACTIVITY_KIND_LABEL[kind],
    count: totals[kind],
    share: grandTotal === 0 ? 0 : totals[kind] / grandTotal,
  }));

  const axisStep = Math.max(1, Math.ceil(buckets.length / 8));
  const chartMinWidth = Math.max(280, buckets.length * 14);

  const rangeLabel =
    buckets.length === 0
      ? 'Aucune action enregistrée'
      : `Du ${dateFormatter.format(new Date(rangeStart))} au ${dateFormatter.format(
          new Date(rangeLastDay),
        )}`;

  return (
    <>
      <div className="greeting">
        <div>
          <h1 className="greeting-title">
            Rapports
            <span className="greeting-accent" aria-hidden="true" />
          </h1>
          <p className="greeting-date">
            L’activité du studio, période par période, depuis la première action
            enregistrée.
          </p>
        </div>
        <div className="greeting-actions">
          <select
            className="select report-select"
            value={memberFilter}
            onChange={(event) => setMemberFilter(event.target.value)}
            aria-label="Filtrer par membre"
          >
            <option value="all">Tout le studio</option>
            {data.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
          <div className="segmented report-segmented">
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
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => exportActivityCsv(buckets, granularity)}
            disabled={buckets.length === 0}
          >
            <Download size={16} />
            Exporter CSV
          </button>
        </div>
      </div>

      <div className="reports-kpis">
        <div className="report-kpi">
          <span className="report-kpi-label">Actions</span>
          <span className="report-kpi-value">{grandTotal}</span>
          <span className="report-kpi-note">
            sur {periodCountLabel(buckets.length, granularity)} d’historique
          </span>
        </div>
        <div className="report-kpi">
          <span className="report-kpi-label">Moyenne</span>
          <span className="report-kpi-value">{averageLabel}</span>
          <span className="report-kpi-note">actions par période</span>
        </div>
        <div className="report-kpi">
          <span className="report-kpi-label">Période la plus active</span>
          <span className="report-kpi-value report-kpi-value-text">
            {busiest ? busiest.label : '—'}
          </span>
          <span className="report-kpi-note">
            {busiest ? `${busiest.total} actions` : 'Aucune action'}
          </span>
        </div>
        <div className="report-kpi">
          <span className="report-kpi-label">Membre le plus actif</span>
          <span className="report-kpi-value report-kpi-value-text">
            {topMember?.name ?? '—'}
          </span>
          <span className="report-kpi-note">
            {topMemberCount > 0 ? `${topMemberCount} actions` : 'Aucune action'}
          </span>
        </div>
      </div>

      <div className="reports-layout">
        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Activité par période</div>
              <div className="card-sub">{rangeLabel}</div>
            </div>
            <div className="chart-summary">
              <span className="chart-total">{grandTotal}</span>
              <span className="chart-total-label">actions</span>
            </div>
          </div>
          <div className="card-body">
            {buckets.length === 0 ? (
              <EmptyState
                icon={<BarChart3 size={20} />}
                title="Aucune activité"
                text="Le rapport se remplira dès la première action dans l’espace."
              />
            ) : (
              <div className="report-chart-scroll">
                <div className="report-bars" style={{ minWidth: chartMinWidth }}>
                  {buckets.map((bucket, index) => (
                    <span
                      className={`report-bar${
                        index === buckets.length - 1 ? ' current' : ''
                      }`}
                      key={bucket.start}
                      title={`${bucket.label} · ${bucket.total} action${
                        bucket.total > 1 ? 's' : ''
                      }`}
                    >
                      <span
                        className="report-bar-fill"
                        style={{ height: `${(bucket.total / maxPeriod) * 100}%` }}
                      />
                    </span>
                  ))}
                </div>
                <div className="report-axis" style={{ minWidth: chartMinWidth }}>
                  {buckets.map((bucket, index) => (
                    <span key={bucket.start}>
                      {index % axisStep === 0 ? bucket.short : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Répartition</div>
              <div className="card-sub">Actions par type sur la période</div>
            </div>
          </div>
          <div className="card-body">
            <div className="report-kinds">
              {kindRows.map((row) => (
                <div className="report-kind" key={row.kind}>
                  <div className="report-kind-head">
                    <span className="report-kind-label">{row.label}</span>
                    <span className="report-kind-value">
                      {row.count}
                      <i>{Math.round(row.share * 100)}%</i>
                    </span>
                  </div>
                  <div className="report-kind-track">
                    <span
                      className="report-kind-fill"
                      style={{ width: `${row.share * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Par projet</div>
            <div className="card-sub">
              Actions rattachées à chaque projet, membre le plus actif
            </div>
          </div>
          <span className="tag">{projectRows.length} projets</span>
        </div>
        <div className="card-body">
          {activity.length === 0 ? (
            <p className="muted" style={{ fontSize: 12 }}>
              Aucune action pour ce filtre.
            </p>
          ) : (
            <div className="report-projects">
              {projectRows.map((row) => (
                <div className="report-project" key={row.id ?? 'unattached'}>
                  <div className="report-project-head">
                    <span className="report-project-name">{row.name}</span>
                    <span className="report-project-value">
                      {row.count}
                      <i>{Math.round(row.share * 100)}%</i>
                    </span>
                  </div>
                  <div className="report-kind-track">
                    <span
                      className="report-kind-fill"
                      style={{ width: `${row.share * 100}%` }}
                    />
                  </div>
                  <span className="report-project-meta">
                    {row.topMemberName
                      ? `Principalement ${row.topMemberName}`
                      : 'Aucune action'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Détail par période</div>
            <div className="card-sub">
              {rangeLabel} · {periodCountLabel(buckets.length, granularity)}
            </div>
          </div>
        </div>
        <div className="card-body">
          {buckets.length === 0 ? (
            <p className="muted" style={{ fontSize: 12 }}>
              Aucune action enregistrée pour le moment.
            </p>
          ) : (
            <div className="report-scroll tall">
              <table className="data-table report-table">
                <thead>
                  <tr>
                    <th>Période</th>
                    {ACTIVITY_KINDS.map((kind) => (
                      <th key={kind} className="num">
                        {ACTIVITY_KIND_LABEL[kind]}
                      </th>
                    ))}
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {buckets.map((bucket) => (
                    <tr key={bucket.start}>
                      <td>{bucket.label}</td>
                      {ACTIVITY_KINDS.map((kind) => (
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
                    {ACTIVITY_KINDS.map((kind) => (
                      <td key={kind} className="num">
                        {totals[kind]}
                      </td>
                    ))}
                    <td className="num report-total">{grandTotal}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
