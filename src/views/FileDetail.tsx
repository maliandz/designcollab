import { useState } from 'react';
import {
  ArrowDownToLine,
  ChevronLeft,
  FileQuestion,
  FolderKanban,
  HardDrive,
  Layers,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Comments } from '../components/Comments';
import { EmptyState, FileKindIcon } from '../components/ui';
import { FILE_KIND_LABEL, formatBytes, formatDate } from '../lib';
import { useApp } from '../store';
import type { View } from '../types';

export function FileDetail({
  fileId,
  navigate,
}: {
  fileId: string;
  navigate: (view: View) => void;
}) {
  const { data, deleteFile } = useApp();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const file = data.files.find((item) => item.id === fileId);

  if (!file) {
    return (
      <>
        <button
          type="button"
          className="back-link"
          onClick={() => navigate({ name: 'files' })}
        >
          <ChevronLeft size={14} />
          Bibliothèque de fichiers
        </button>
        <div className="card">
          <EmptyState
            icon={<FileQuestion size={21} />}
            title="Fichier introuvable"
            text="Ce fichier n’est plus référencé dans votre espace de travail."
          />
        </div>
      </>
    );
  }

  const project = data.projects.find((item) => item.id === file.projectId);
  const owner = data.members.find((item) => item.id === file.ownerId);

  async function handleDelete(id: string, name: string) {
    const confirmed = window.confirm(
      `Supprimer « ${name} » ?\n\nLe fichier sera retiré de la bibliothèque et sa copie stockée sera effacée définitivement.`,
    );
    if (!confirmed) return;
    setDeleting(true);
    setDeleteError('');
    const result = await deleteFile(id);
    setDeleting(false);
    if (!result.ok) {
      setDeleteError(result.error ?? 'Suppression impossible.');
      return;
    }
    navigate({ name: 'files' });
  }

  return (
    <>
      <button
        type="button"
        className="back-link"
        onClick={() => navigate({ name: 'files' })}
      >
        <ChevronLeft size={14} />
        Bibliothèque de fichiers
      </button>

      <div className="detail-head">
        <div className="detail-head-main">
          <div className="file-hero">
            <span className="file-hero-icon">
              <FileKindIcon kind={file.kind} size={26} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="file-hero-name">{file.name}</div>
              <div className="file-hero-meta">
                {FILE_KIND_LABEL[file.kind]} · {formatBytes(file.size)} · modifié le{' '}
                {formatDate(file.updatedAt)}
              </div>
              {project && (
                <div style={{ marginTop: 8 }}>
                  <span className="tag">
                    <FolderKanban size={11} />
                    {project.name}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="detail-actions">
          {file.remoteId && (
            <a
              className="btn btn-primary"
              href={`/api/files/${file.remoteId}`}
              target="_blank"
              rel="noreferrer"
            >
              <ArrowDownToLine size={16} />
              Télécharger
            </a>
          )}
          {project && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate({ name: 'project', id: project.id })}
            >
              <FolderKanban size={16} />
              Voir le projet
            </button>
          )}
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => void handleDelete(file.id, file.name)}
            disabled={deleting}
          >
            <Trash2 size={16} />
            {deleting ? 'Suppression…' : 'Supprimer'}
          </button>
        </div>
      </div>

      {deleteError && (
        <div className="field-error" role="alert" style={{ marginBottom: 12 }}>
          {deleteError}
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Aperçu</div>
                <div className="card-sub">
                  {file.dataUrl
                    ? 'Aperçu du fichier importé'
                    : 'Aperçu indisponible pour ce type de fichier'}
                </div>
              </div>
            </div>
            <div className="card-body">
              <div className="file-preview">
                {file.dataUrl ? (
                  <img src={file.dataUrl} alt={`Aperçu de ${file.name}`} />
                ) : (
                  <div className="file-preview-empty">
                    <FileKindIcon kind={file.kind} size={36} />
                    <span>Aucun aperçu disponible pour ce fichier.</span>
                    <span className="tiny">
                      Le fichier reste référencé dans la bibliothèque du projet.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>

          <Comments targetType="file" targetId={file.id} />
        </div>

        <div className="detail-side">
          <section className="card">
            <div className="card-head">
              <div className="card-title">Informations</div>
            </div>
            <div className="card-body" style={{ paddingTop: 10 }}>
              <div className="meta-list">
                <div className="meta-row">
                  <span className="meta-label">
                    <FolderKanban size={14} />
                    Projet
                  </span>
                  <span className="meta-value">{project?.name ?? '—'}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <Layers size={14} />
                    Type
                  </span>
                  <span className="meta-value">{FILE_KIND_LABEL[file.kind]}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <HardDrive size={14} />
                    Taille
                  </span>
                  <span className="meta-value">{formatBytes(file.size)}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">
                    <UserRound size={14} />
                    Ajouté par
                  </span>
                  <span className="meta-value">{owner?.name ?? '—'}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div className="card-title">Description</div>
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              <p style={{ fontSize: 12.5, lineHeight: 1.65, color: '#33465e' }}>
                {file.description || 'Aucune description pour ce fichier.'}
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
