import { useState } from 'react';
import { ArrowUpRight, FolderOpen, Plus } from 'lucide-react';
import {
  FILE_KIND_LABEL,
  formatBytes,
  formatDate,
  totalStorage,
} from '../lib';
import { useApp } from '../store';
import type { View } from '../types';
import {
  Avatar,
  EmptyState,
  FileKindIcon,
  cardButtonProps,
} from '../components/ui';

export function FilesView({
  navigate,
  onCreate,
}: {
  navigate: (view: View) => void;
  onCreate: () => void;
}) {
  const { data } = useApp();
  const [projectFilter, setProjectFilter] = useState('tous');

  const files = data.files
    .filter((file) => projectFilter === 'tous' || file.projectId === projectFilter)
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      <div className="section-head">
        <div>
          <div className="section-title">Fichiers</div>
          <div className="section-sub">
            {data.files.length} fichiers · {formatBytes(totalStorage(data))} référencés
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          <Plus size={16} />
          Importer un fichier
        </button>
      </div>

      <div className="toolbar">
        <div className="filters">
          <label className="field" style={{ minWidth: 240 }}>
            <span className="field-hint">Filtrer par projet</span>
            <select
              className="select"
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              aria-label="Filtrer les fichiers par projet"
            >
              <option value="tous">Tous les projets</option>
              {data.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <span className="tiny muted">
          {files.length} fichier{files.length > 1 ? 's' : ''} affiché
          {files.length > 1 ? 's' : ''}
        </span>
      </div>

      {files.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FolderOpen size={21} />}
            title="Aucun fichier pour cette vue"
            text="Importez un livrable ou sélectionnez un autre projet."
          />
        </div>
      ) : (
        <div className="file-grid">
          {files.map((file) => {
            const project = data.projects.find((item) => item.id === file.projectId);
            const owner = data.members.find((item) => item.id === file.ownerId);
            return (
              <div
                className="file-card"
                key={file.id}
                {...cardButtonProps(() => navigate({ name: 'file', id: file.id }))}
              >
                <div className="file-card-top">
                  <span className={`file-icon ${file.kind}`}>
                    <FileKindIcon kind={file.kind} size={20} />
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="file-name">{file.name}</div>
                    <div className="file-meta">
                      {FILE_KIND_LABEL[file.kind]} · {formatBytes(file.size)}
                    </div>
                  </div>
                  <span className="circle-arrow">
                    <ArrowUpRight size={14} />
                  </span>
                </div>
                <div className="project-client" style={{ marginTop: 0 }}>
                  <span className="tag">{project?.name ?? 'Projet supprimé'}</span>
                </div>
                <div className="file-card-foot">
                  <span className="file-owner">
                    <Avatar member={owner} size={20} />
                    <span>{owner?.name ?? 'Inconnu'}</span>
                  </span>
                  <span className="file-size">{formatDate(file.updatedAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
