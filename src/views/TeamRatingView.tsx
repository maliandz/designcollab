import { useMemo, useState } from 'react';
import { Star, Users } from 'lucide-react';
import { memberRole } from '../roles';
import { formatDate } from '../lib';
import { useApp } from '../store';
import { Avatar, EmptyState, Progress } from '../components/ui';

export function TeamRatingView() {
  const { data, me, roleDef, setRating } = useApp();
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const rated = useMemo(
    () =>
      [...data.members]
        .filter((member) => !memberRole(member).isCom)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data.members],
  );

  const excluded = data.members.filter((member) => memberRole(member).isCom);
  const ratings = data.ratings ?? [];
  const scored = rated
    .map((member) => ratings.find((item) => item.memberId === member.id))
    .filter(Boolean);
  const average =
    scored.length === 0
      ? 0
      : Math.round(
          (scored.reduce((sum, item) => sum + (item?.score ?? 0), 0) / scored.length) * 10,
        ) / 10;

  const openTasks = data.tasks.filter((task) => task.status !== 'termine');
  const doneTasks = data.tasks.filter((task) => task.status === 'termine');

  if (roleDef.permission !== 'admin') {
    return (
      <div className="card">
        <EmptyState
          icon={<Star size={22} />}
          title="Notation réservée à la direction"
          text="Seul le directeur note l’équipe. Votre rôle actuel ne donne pas accès à cet outil."
        />
      </div>
    );
  }

  return (
    <div className="tool-page">
      <div className="section-head">
        <div>
          <div className="section-title">Notation équipe</div>
          <div className="section-sub">
            Évaluez chaque collaborateur sur 10, hors pôle communication.
          </div>
        </div>
        <div className="tool-stat">
          <span className="tool-stat-label">Moyenne</span>
          <span className="tool-stat-value">{average.toFixed(1)}/10</span>
        </div>
      </div>

      <div className="tool-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Équipe notée</div>
              <div className="card-sub">
                {rated.length} personne{rated.length > 1 ? 's' : ''} · {scored.length} évaluée
                {scored.length > 1 ? 's' : ''}
              </div>
            </div>
            <Users size={18} />
          </div>
          <div className="card-body rating-list">
            {rated.length === 0 && (
              <EmptyState icon={<Users size={20} />} title="Aucun membre à noter" />
            )}
            {rated.map((member) => {
              const entry = ratings.find((item) => item.memberId === member.id);
              const score = entry?.score ?? 0;
              const note = draftNotes[member.id] ?? entry?.note ?? '';
              return (
                <div className="rating-row" key={member.id}>
                  <Avatar member={member} size={34} />
                  <div className="rating-body">
                    <div className="rating-head">
                      <span className="rating-name">{member.name}</span>
                      <span className="rating-role">
                        {memberRole(member).label}
                      </span>
                      <span className="rating-score">{score.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      className="rating-range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={score}
                      aria-label={`Note de ${member.name}`}
                      onChange={(event) =>
                        setRating(member.id, Number(event.target.value), note)
                      }
                    />
                    <input
                      className="input input-sm rating-note"
                      placeholder="Note interne (optionnel)"
                      value={note}
                      onChange={(event) =>
                        setDraftNotes((prev) => ({ ...prev, [member.id]: event.target.value }))
                      }
                      onBlur={() => setRating(member.id, score, note)}
                    />
                    {entry && (
                      <span className="rating-updated">
                        Mis à jour le {formatDate(entry.updatedAt)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Rapport d’équipe</div>
              <div className="card-sub">Synthèse calculée sur les données du studio</div>
            </div>
          </div>
          <div className="card-body tool-stack">
            <div className="tool-kpis">
              <div>
                <span className="tool-kpi-value">{data.projects.length}</span>
                <span className="tool-kpi-label">projets</span>
              </div>
              <div>
                <span className="tool-kpi-value">{openTasks.length}</span>
                <span className="tool-kpi-label">tâches ouvertes</span>
              </div>
              <div>
                <span className="tool-kpi-value">{doneTasks.length}</span>
                <span className="tool-kpi-label">tâches terminées</span>
              </div>
            </div>

            <div className="tool-block">
              <div className="tool-block-title">Membres les mieux notés</div>
              {[...rated]
                .map((member) => ({
                  member,
                  score: ratings.find((item) => item.memberId === member.id)?.score ?? 0,
                }))
                .sort((a, b) => b.score - a.score)
                .slice(0, 3)
                .map(({ member, score }) => (
                  <div className="rating-line" key={member.id}>
                    <span className="rating-line-name">{member.name}</span>
                    <Progress value={score * 10} small />
                    <span className="rating-line-score">{score.toFixed(1)}</span>
                  </div>
                ))}
              {rated.length === 0 && <span className="tool-muted">Aucune note saisie.</span>}
            </div>

            <div className="tool-block">
              <div className="tool-block-title">Hors notation</div>
              <div className="tool-chips">
                {excluded.map((member) => (
                  <span className="tag" key={member.id}>
                    {member.name} · {memberRole(member).label}
                  </span>
                ))}
                {excluded.length === 0 && <span className="tool-muted">Pôle com vide.</span>}
              </div>
            </div>

            <p className="tool-note">
              L’assistant IA reste disponible via le bouton flottant pour rédiger un
              commentaire de rapport à partir de vos documents.
            </p>
            <span className="tool-muted">
              Évaluateur : {me?.name ?? 'Direction'} · Direction
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
