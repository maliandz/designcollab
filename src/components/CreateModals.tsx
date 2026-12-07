import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, UploadCloud } from 'lucide-react';
import {
  dateInputValue,
  FILE_KIND_LABEL,
  fileKindFromName,
  PRIORITY_LABEL,
  PROJECT_COLORS,
} from '../lib';
import { useApp } from '../store';
import type { FileKind, Priority } from '../types';
import { Modal } from './Modal';

export function ProjectModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { data, me, createProject } = useApp();
  const [name, setName] = useState('');
  const [clientId, setClientId] = useState(data.clients[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState(dateInputValue(21));
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [team, setTeam] = useState<string[]>(me ? [me.id] : []);
  const [error, setError] = useState('');

  function toggleMember(id: string) {
    setTeam((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError('Donnez un nom d’au moins 2 caractères au projet.');
      return;
    }
    if (!clientId) {
      setError('Sélectionnez le client associé au projet.');
      return;
    }
    if (!deadline) {
      setError('Indiquez une date d’échéance.');
      return;
    }
    const id = createProject({
      name,
      description,
      clientId,
      deadline,
      color,
      team,
    });
    onCreated(id);
  }

  return (
    <Modal
      title="Nouveau projet"
      subtitle="Un espace de travail pour rassembler tâches, fichiers et échanges."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" form="project-form" className="btn btn-primary btn-sm">
            <Check size={15} />
            Créer le projet
          </button>
        </>
      }
    >
      <form id="project-form" className="modal-form" onSubmit={submit}>
        <div className="form-grid">
          <div className="field span-2">
            <label className="field-label" htmlFor="project-name">
              Nom du projet
            </label>
            <input
              id="project-name"
              className="input"
              placeholder="Ex. Refonte identité — Studio Mistral"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-client">
              Client
            </label>
            <select
              id="project-client"
              className="select"
              value={clientId}
              onChange={(event) => setClientId(event.target.value)}
            >
              {data.clients.length === 0 && <option value="">Aucun client</option>}
              {data.clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-deadline">
              Échéance
            </label>
            <input
              id="project-deadline"
              type="date"
              className="input"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
          </div>

          <div className="field span-2">
            <label className="field-label" htmlFor="project-description">
              Description
            </label>
            <textarea
              id="project-description"
              className="textarea"
              placeholder="Objectif, périmètre, livrables attendus…"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <div className="field span-2">
            <span className="field-label">Couleur du projet</span>
            <div className="swatches">
              {PROJECT_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  className={`swatch${color === swatch ? ' active' : ''}`}
                  style={{ background: swatch }}
                  aria-label={`Couleur ${swatch}`}
                  aria-pressed={color === swatch}
                  onClick={() => setColor(swatch)}
                />
              ))}
            </div>
          </div>

          <div className="field span-2">
            <span className="field-label">Équipe</span>
            <div className="check-chips">
              {data.members.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  className={`check-chip${team.includes(member.id) ? ' active' : ''}`}
                  aria-pressed={team.includes(member.id)}
                  onClick={() => toggleMember(member.id)}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: member.color,
                    }}
                  />
                  {member.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <span className="field-error" role="alert">
            {error}
          </span>
        )}
      </form>
    </Modal>
  );
}

export function TaskModal({
  defaultProjectId,
  onClose,
}: {
  defaultProjectId?: string;
  onClose: () => void;
}) {
  const { data, me, createTask } = useApp();
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState(
    defaultProjectId ?? data.projects[0]?.id ?? '',
  );
  const [assigneeId, setAssigneeId] = useState(
    me?.id ?? data.members[0]?.id ?? '',
  );
  const [dueDate, setDueDate] = useState(dateInputValue(7));
  const [priority, setPriority] = useState<Priority>('moyenne');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Donnez un intitulé à la tâche.');
      return;
    }
    if (!projectId) {
      setError('Sélectionnez le projet concerné.');
      return;
    }
    if (!dueDate) {
      setError('Indiquez une date d’échéance.');
      return;
    }
    createTask({ title, description, projectId, assigneeId, dueDate, priority });
    onClose();
  }

  return (
    <Modal
      title="Nouvelle tâche"
      subtitle="Planifiez le travail et confiez-le à un membre de l’équipe."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" form="task-form" className="btn btn-primary btn-sm">
            <Check size={15} />
            Ajouter la tâche
          </button>
        </>
      }
    >
      <form id="task-form" className="modal-form" onSubmit={submit}>
        <div className="form-grid">
          <div className="field span-2">
            <label className="field-label" htmlFor="task-title">
              Intitulé
            </label>
            <input
              id="task-title"
              className="input"
              placeholder="Ex. Décliner la palette sur les supports print"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-project">
              Projet
            </label>
            <select
              id="task-project"
              className="select"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
            >
              {data.projects.length === 0 && <option value="">Aucun projet</option>}
              {data.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-assignee">
              Assigné à
            </label>
            <select
              id="task-assignee"
              className="select"
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
            >
              {data.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-due">
              Échéance
            </label>
            <input
              id="task-due"
              type="date"
              className="input"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Priorité</span>
            <div className="segmented">
              {(['haute', 'moyenne', 'basse'] as Priority[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`segment${priority === level ? ' active' : ''}`}
                  onClick={() => setPriority(level)}
                >
                  {PRIORITY_LABEL[level]}
                </button>
              ))}
            </div>
          </div>

          <div className="field span-2">
            <label className="field-label" htmlFor="task-description">
              Description
            </label>
            <textarea
              id="task-description"
              className="textarea"
              placeholder="Contexte, attendus, points d’attention…"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
        </div>

        {error && (
          <span className="field-error" role="alert">
            {error}
          </span>
        )}
      </form>
    </Modal>
  );
}

export function FileModal({
  defaultProjectId,
  onClose,
  onCreated,
  onUploaded,
}: {
  defaultProjectId?: string;
  onClose: () => void;
  onCreated: (id: string) => void;
  onUploaded?: (file: File) => void;
}) {
  const { data, createFile, uploadFile } = useApp();
  const [name, setName] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [kind, setKind] = useState<FileKind>('document');
  const [projectId, setProjectId] = useState(
    defaultProjectId ?? data.projects[0]?.id ?? '',
  );
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    setSelectedFile(selected);
    setFileName(selected.name);
    setFileSize(selected.size);
    setKind(fileKindFromName(selected.name, selected.type));
    setName(selected.name);
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const finalName = name.trim() || fileName;
    if (!finalName) {
      setError('Choisissez un fichier ou saisissez son nom.');
      return;
    }
    if (!projectId) {
      setError('Sélectionnez le projet de destination.');
      return;
    }
    setBusy(true);
    try {
      if (selectedFile) {
        const id = await uploadFile(selectedFile, {
          name: finalName,
          projectId,
          kind,
          description,
        });
        onUploaded?.(selectedFile);
        onCreated(id);
        return;
      }
      const id = createFile({
        name: finalName,
        projectId,
        kind,
        size: fileSize,
        description,
      });
      onCreated(id);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : 'Téléversement impossible.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Importer un fichier"
      subtitle="Ajoutez un livrable à la bibliothèque d’un projet."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Annuler
          </button>
          <button
            type="submit"
            form="file-form"
            className="btn btn-primary btn-sm"
            disabled={busy}
          >
            <UploadCloud size={15} />
            {busy ? 'Envoi…' : 'Importer'}
          </button>
        </>
      }
    >
      <form id="file-form" className="modal-form" onSubmit={submit}>
        <input
          id="file-input"
          type="file"
          className="file-input-hidden"
          onChange={handleFile}
        />
        <label className={`dropzone${fileName ? ' has-file' : ''}`} htmlFor="file-input">
          <UploadCloud size={22} />
          {fileName ? (
            <>
              <span className="dropzone-name">{fileName}</span>
              <span className="dropzone-hint">
                {fileSize > 0
                  ? `${Math.max(1, Math.round(fileSize / 1024))} Ko · cliquez pour remplacer`
                  : 'Cliquez pour remplacer le fichier'}
              </span>
            </>
          ) : (
            <>
              <span className="dropzone-name">Choisir un fichier</span>
              <span className="dropzone-hint">
                Images, PDF, présentations, archives… l’aperçu est disponible pour les
                images.
              </span>
            </>
          )}
        </label>

        <div className="form-grid">
          <div className="field span-2">
            <label className="field-label" htmlFor="file-name">
              Nom affiché
            </label>
            <input
              id="file-name"
              className="input"
              placeholder="Ex. maquette-accueil-v2.fig"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="file-project">
              Projet
            </label>
            <select
              id="file-project"
              className="select"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
            >
              {data.projects.length === 0 && <option value="">Aucun projet</option>}
              {data.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="file-kind">
              Type
            </label>
            <select
              id="file-kind"
              className="select"
              value={kind}
              onChange={(event) => setKind(event.target.value as FileKind)}
            >
              {(Object.keys(FILE_KIND_LABEL) as FileKind[]).map((value) => (
                <option key={value} value={value}>
                  {FILE_KIND_LABEL[value]}
                </option>
              ))}
            </select>
          </div>

          <div className="field span-2">
            <label className="field-label" htmlFor="file-description">
              Description
            </label>
            <textarea
              id="file-description"
              className="textarea"
              placeholder="Version, contenu, points à valider…"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
        </div>

        {error && (
          <span className="field-error" role="alert">
            {error}
          </span>
        )}
      </form>
    </Modal>
  );
}
