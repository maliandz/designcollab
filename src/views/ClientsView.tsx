import { ArrowUpRight, FolderKanban, Mail, Phone, Users } from 'lucide-react';
import { useApp } from '../store';
import { initials } from '../lib';
import type { View } from '../types';
import { cardButtonProps } from '../components/ui';

export function ClientsView({ navigate }: { navigate: (view: View) => void }) {
  const { data } = useApp();

  return (
    <>
      <div className="section-head">
        <div>
          <div className="section-title">Clients</div>
          <div className="section-sub">
            Coordonnées, sociétés et projets associés à chaque compte.
          </div>
        </div>
        <span className="tag">
          <Users size={11} />
          {data.clients.length} clients
        </span>
      </div>

      <div className="grid-cards">
        {data.clients.map((client) => {
          const projects = data.projects.filter(
            (project) => project.clientId === client.id,
          );
          return (
            <div
              className="client-card"
              key={client.id}
              {...cardButtonProps(() => navigate({ name: 'client', id: client.id }))}
            >
              <div className="client-top">
                <span
                  className="avatar"
                  style={{
                    width: 44,
                    height: 44,
                    fontSize: 15,
                    background: client.color,
                  }}
                >
                  {initials(client.name)}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="client-name">{client.name}</div>
                  <div className="client-contact">{client.contact}</div>
                </div>
                <span className="circle-arrow">
                  <ArrowUpRight size={15} />
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span className="contact-line">
                  <Mail size={13} />
                  <span>{client.email}</span>
                </span>
                <span className="contact-line">
                  <Phone size={13} />
                  <span>{client.phone}</span>
                </span>
              </div>

              <span className="client-count">
                <FolderKanban size={12} />
                {projects.length} projet{projects.length > 1 ? 's' : ''} associé
                {projects.length > 1 ? 's' : ''}
              </span>

              <div className="client-projects">
                {projects.length === 0 ? (
                  <span className="tag">Aucun projet</span>
                ) : (
                  projects.map((project) => (
                    <span className="tag" key={project.id}>
                      {project.name}
                    </span>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
