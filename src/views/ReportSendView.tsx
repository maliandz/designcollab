import { useState, type FormEvent } from 'react';
import { Check, Send } from 'lucide-react';
import { relativeTime } from '../lib';
import { useApp } from '../store';
import { EmptyState } from '../components/ui';

function currentMonth(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

const MONTH_FORMAT = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

function monthLabel(value: string): string {
  const [year, month] = value.split('-').map(Number);
  if (!year || !month) return value || '—';
  return MONTH_FORMAT.format(new Date(year, month - 1, 1));
}

export function ReportSendView() {
  const { data, me, sendReport } = useApp();
  const [title, setTitle] = useState('Rapport d’activité');
  const [period, setPeriod] = useState(currentMonth());
  const [recipients, setRecipients] = useState<string[]>([]);
  const [body, setBody] = useState('');
  const [sent, setSent] = useState(false);

  const reports = data.sentReports ?? [];

  function toggle(id: string) {
    setRecipients((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text =
      body.trim() ||
      `Synthèse du hub pour ${monthLabel(period)} : ${data.projects.length} projets suivis, ` +
        `${data.tasks.filter((task) => task.status !== 'termine').length} tâches ouvertes.`;
    sendReport({ title, period, recipients, body: text });
    setBody('');
    setSent(true);
    window.setTimeout(() => setSent(false), 2500);
  }

  return (
    <div className="tool-page">
      <div className="section-head">
        <div>
          <div className="section-title">Envoi de rapports</div>
          <div className="section-sub">
            Composez un rapport du hub et transmettez-le aux membres concernés.
          </div>
        </div>
      </div>

      <div className="tool-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Nouveau rapport</div>
              <div className="card-sub">Envoyé depuis le compte de {me?.name ?? 'hub'}</div>
            </div>
          </div>
          <form className="card-body tool-stack" onSubmit={submit}>
            <div className="field">
              <label className="field-label" htmlFor="report-title">
                Titre
              </label>
              <input
                id="report-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="report-period">
                Période
              </label>
              <input
                id="report-period"
                className="input"
                type="month"
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              />
            </div>

            <div className="field">
              <span className="field-label">Destinataires</span>
              <div className="tool-chips">
                {data.members.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`filter-chip${recipients.includes(member.id) ? ' active' : ''}`}
                    onClick={() => toggle(member.id)}
                  >
                    {member.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="report-body">
                Contenu
              </label>
              <textarea
                id="report-body"
                className="textarea"
                rows={5}
                placeholder="Laissez vide pour générer la synthèse automatique du studio."
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary">
              {sent ? <Check size={15} /> : <Send size={15} />}
              {sent ? 'Rapport envoyé' : 'Envoyer le rapport'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Rapports envoyés</div>
              <div className="card-sub">{reports.length} envoi(s)</div>
            </div>
          </div>
          <div className="card-body tool-stack">
            {reports.length === 0 && (
              <EmptyState
                icon={<Send size={20} />}
                title="Aucun rapport envoyé"
                text="Vos envois apparaîtront ici."
              />
            )}
            {reports.map((report) => (
              <div className="report-row" key={report.id}>
                <div className="report-row-head">
                  <span className="report-row-title">{report.title}</span>
                  <span className="tool-muted">{relativeTime(report.createdAt)}</span>
                </div>
                <div className="report-row-meta">
                  {monthLabel(report.period)} ·{' '}
                  {report.recipients.length === 0
                    ? 'toute l’équipe'
                    : report.recipients
                        .map(
                          (id) =>
                            data.members.find((member) => member.id === id)?.name ?? '—',
                        )
                        .join(', ')}
                </div>
                {report.body && <p className="report-row-body">{report.body}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
