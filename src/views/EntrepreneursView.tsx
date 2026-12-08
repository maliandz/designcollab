import { useState, type FormEvent } from 'react';
import { Plus, Rocket } from 'lucide-react';
import { dateKey } from '../lib';
import { useApp } from '../store';
import { EmptyState } from '../components/ui';
import type { Entrepreneur } from '../types';

const STAGE_LABEL: Record<Entrepreneur['stage'], string> = {
  incubation: 'Incubation',
  acceleration: 'Accélération',
  sortie: 'Sortie',
};

const STAGE_ORDER: Entrepreneur['stage'][] = ['incubation', 'acceleration', 'sortie'];

export function EntrepreneursView() {
  const { data, addEntrepreneur, setEntrepreneurStage } = useApp();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [contact, setContact] = useState('');
  const [stage, setStage] = useState<Entrepreneur['stage']>('incubation');
  const [notes, setNotes] = useState('');

  const entrepreneurs = data.entrepreneurs ?? [];
  const counts = STAGE_ORDER.map((key) => ({
    key,
    count: entrepreneurs.filter((item) => item.stage === key).length,
  }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2) return;
    addEntrepreneur({ name, company, contact, stage, notes });
    setName('');
    setCompany('');
    setContact('');
    setNotes('');
    setOpen(false);
  }

  return (
    <div className="tool-page">
      <div className="section-head">
        <div>
          <div className="section-title">Entrepreneurs</div>
          <div className="section-sub">
            Suivi des porteurs accompagnés : parcours, contacts et notes de suivi.
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen((v) => !v)}>
          <Plus size={15} />
          {open ? 'Fermer' : 'Ajouter'}
        </button>
      </div>

      <div className="tool-kpis">
        {counts.map((item) => (
          <div className="card tool-kpi-card" key={item.key}>
            <span className="tool-kpi-value">{item.count}</span>
            <span className="tool-kpi-label">{STAGE_LABEL[item.key]}</span>
          </div>
        ))}
      </div>

      {open && (
        <form className="card" onSubmit={submit}>
          <div className="card-head">
            <div className="card-title">Nouvel entrepreneur</div>
          </div>
          <div className="card-body tool-form">
            <div className="field">
              <label className="field-label" htmlFor="ent-name">
                Nom
              </label>
              <input
                id="ent-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ent-company">
                Entreprise
              </label>
              <input
                id="ent-company"
                className="input"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ent-contact">
                Contact
              </label>
              <input
                id="ent-contact"
                className="input"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                placeholder="email ou téléphone"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ent-stage">
                Étape
              </label>
              <select
                id="ent-stage"
                className="select"
                value={stage}
                onChange={(event) => setStage(event.target.value as Entrepreneur['stage'])}
              >
                {STAGE_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {STAGE_LABEL[key]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field span-2">
              <label className="field-label" htmlFor="ent-notes">
                Notes de suivi
              </label>
              <textarea
                id="ent-notes"
                className="textarea"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
            <div className="tool-form-actions">
              <button type="submit" className="btn btn-primary btn-sm">
                Enregistrer
              </button>
            </div>
          </div>
        </form>
      )}

      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Portefeuille</div>
            <div className="card-sub">{entrepreneurs.length} entrepreneur(s) suivi(s)</div>
          </div>
        </div>
        <div className="card-body tool-stack">
          {entrepreneurs.length === 0 && (
            <EmptyState
              icon={<Rocket size={20} />}
              title="Aucun entrepreneur"
              text="Ajoutez un premier porteur de projet."
            />
          )}
          {entrepreneurs.map((item) => (
            <div className="entrepreneur-row" key={item.id}>
              <div className="entrepreneur-main">
                <span className="entrepreneur-name">{item.name}</span>
                <span className="entrepreneur-company">{item.company || '—'}</span>
                <span className="tool-muted">
                  {item.contact || 'Contact non renseigné'} · depuis{' '}
                  {new Intl.DateTimeFormat('fr-FR', {
                    month: 'short',
                    year: 'numeric',
                  }).format(new Date(item.createdAt || dateKey(new Date())))}
                </span>
                {item.notes && <p className="entrepreneur-notes">{item.notes}</p>}
              </div>
              <select
                className="select select-sm"
                aria-label={`Étape de ${item.name}`}
                value={item.stage}
                onChange={(event) =>
                  setEntrepreneurStage(item.id, event.target.value as Entrepreneur['stage'])
                }
              >
                {STAGE_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {STAGE_LABEL[key]}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
