import { useState, type ChangeEvent } from 'react';
import { Check, Loader2, Sparkles, UploadCloud, X } from 'lucide-react';
import { dateInputValue, PRIORITY_LABEL, PROJECT_COLORS, uid } from '../lib';
import { extractDocumentText } from '../lib/extract';
import { useApp } from '../store';
import type { Priority } from '../types';
import { Modal } from './Modal';

interface PlannedProject {
  key: string;
  name: string;
  description: string;
  client: string | null;
  deadline: string | null;
}

interface PlannedTask {
  key: string;
  title: string;
  description: string;
  projectRef: string;
  assigneeId: string;
  dueDate: string;
  priority: Priority;
}

interface TaskDraft extends PlannedTask {
  checked: boolean;
}

interface ProjectDraft extends PlannedProject {
  checked: boolean;
}

const PRIORITIES: Priority[] = ['haute', 'moyenne', 'basse'];

function asPriority(value: unknown): Priority {
  return PRIORITIES.includes(value as Priority) ? (value as Priority) : 'moyenne';
}

export function AiImportModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (summary: { projects: number; tasks: number }) => void;
}) {
  const { data, me, createProject, createTask } = useApp();
  const [files, setFiles] = useState<File[]>([]);
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsKey, setNeedsKey] = useState(false);
  const [projects, setProjects] = useState<ProjectDraft[] | null>(null);
  const [tasks, setTasks] = useState<TaskDraft[]>([]);

  const analysed = projects !== null;

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length === 0) return;
    setFiles((prev) => [...prev, ...picked].slice(0, 6));
    setError('');
    event.target.value = '';
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, position) => position !== index));
  }

  function fallbackAssignee(): string {
    return me?.id ?? data.members[0]?.id ?? '';
  }

  function matchMember(name: string | null): string {
    if (!name) return fallbackAssignee();
    const needle = name.trim().toLowerCase();
    const hit = data.members.find(
      (member) =>
        member.name.toLowerCase() === needle ||
        member.name.toLowerCase().includes(needle) ||
        member.email.toLowerCase() === needle,
    );
    return hit?.id ?? fallbackAssignee();
  }

  function matchProject(name: string | null, planned: ProjectDraft[]): string {
    if (name) {
      const needle = name.trim().toLowerCase();
      const planHit = planned.find((project) => project.name.toLowerCase() === needle);
      if (planHit) return `plan:${planHit.key}`;
      const existing = data.projects.find(
        (project) => project.name.toLowerCase() === needle,
      );
      if (existing) return existing.id;
    }
    return planned[0] ? `plan:${planned[0].key}` : (data.projects[0]?.id ?? '');
  }

  async function analyse() {
    if (files.length === 0) {
      setError('Ajoutez au moins un document à analyser.');
      return;
    }
    setBusy(true);
    setError('');
    setNeedsKey(false);
    try {
      const documents = await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          text: await extractDocumentText(file),
        })),
      );

      const response = await fetch('/api/ai/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          instruction: instruction.trim(),
          today: new Date().toISOString().slice(0, 10),
          documents,
          members: data.members.map((member) => ({
            name: member.name,
            role: member.role,
          })),
          projects: data.projects.map((project) => project.name),
          clients: data.clients.map((client) => client.name),
        }),
      });

      if (response.status === 503) {
        setNeedsKey(true);
        return;
      }
      if (response.status === 401) {
        setError('Reconnectez-vous pour utiliser l’assistant.');
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'L’assistant n’a pas pu analyser les fichiers.');
      }

      const plan = (await response.json()) as {
        projects?: Omit<PlannedProject, 'key'>[];
        tasks?: {
          title?: string;
          description?: string;
          project?: string | null;
          assignee?: string | null;
          dueDate?: string | null;
          priority?: string;
        }[];
      };

      const planned: ProjectDraft[] = (plan.projects ?? []).map((project) => ({
        key: uid('aip'),
        name: String(project.name ?? '').trim() || 'Projet sans nom',
        description: String(project.description ?? '').trim(),
        client: project.client ?? null,
        deadline: project.deadline ?? null,
        checked: true,
      }));

      const plannedTasks: TaskDraft[] = (plan.tasks ?? []).map((task) => ({
        key: uid('ait'),
        title: String(task.title ?? '').trim() || 'Tâche sans intitulé',
        description: String(task.description ?? '').trim(),
        projectRef: matchProject(task.project ?? null, planned),
        assigneeId: matchMember(task.assignee ?? null),
        dueDate: task.dueDate ?? dateInputValue(7),
        priority: asPriority(task.priority),
        checked: true,
      }));

      setProjects(planned);
      setTasks(plannedTasks);
      if (planned.length === 0 && plannedTasks.length === 0) {
        setError('Aucun projet ni tâche exploitable dans ces documents.');
      }
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Analyse impossible pour le moment.',
      );
    } finally {
      setBusy(false);
    }
  }

  function createSelection() {
    if (!projects) return;
    const createdIds = new Map<string, string>();
    let projectCount = 0;
    let taskCount = 0;

    projects.filter((project) => project.checked).forEach((project, index) => {
      const client =
        data.clients.find(
          (entry) =>
            entry.name.toLowerCase() === (project.client ?? '').trim().toLowerCase(),
        ) ?? data.clients[0];
      const id = createProject({
        name: project.name,
        description: project.description,
        clientId: client?.id ?? '',
        deadline: project.deadline ?? dateInputValue(30),
        color: PROJECT_COLORS[index % PROJECT_COLORS.length],
        team: data.members.map((member) => member.id),
      });
      createdIds.set(`plan:${project.key}`, id);
      projectCount += 1;
    });

    tasks.filter((task) => task.checked).forEach((task) => {
      const projectId = task.projectRef.startsWith('plan:')
        ? createdIds.get(task.projectRef)
        : task.projectRef;
      if (!projectId) return;
      createTask({
        title: task.title,
        description: task.description,
        projectId,
        assigneeId: task.assigneeId,
        dueDate: task.dueDate,
        priority: task.priority,
      });
      taskCount += 1;
    });

    onCreated({ projects: projectCount, tasks: taskCount });
  }

  const selectedTasks = tasks.filter((task) => task.checked).length;
  const selectedProjects = projects?.filter((project) => project.checked).length ?? 0;

  return (
    <Modal
      title="Assistant IA"
      subtitle="Importez une présentation, un document ou un classeur : l’assistant en tire des projets et des tâches, datés et assignés."
      onClose={onClose}
      wide
      footer={
        analysed ? (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              Annuler
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={selectedTasks + selectedProjects === 0}
              onClick={createSelection}
            >
              <Check size={15} />
              Créer la sélection
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              Annuler
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || files.length === 0}
              onClick={() => void analyse()}
            >
              {busy ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              {busy ? 'Analyse…' : 'Analyser avec l’IA'}
            </button>
          </>
        )
      }
    >
      {needsKey && (
        <div className="ai-notice" role="alert">
          <strong>Assistant non configuré.</strong> Ajoutez la clé du fournisseur
          (variable <code>ZAI_API_KEY</code>, optionnellement{' '}
          <code>ZAI_API_BASE</code> et <code>ZAI_MODEL</code>) dans les secrets du
          site, puis rechargez cette page.
        </div>
      )}

      {!analysed && (
        <div className="ai-upload">
          <input
            id="ai-files"
            type="file"
            className="file-input-hidden"
            multiple
            accept=".docx,.pptx,.xlsx,.txt,.md,.csv,.tsv,.json"
            onChange={addFiles}
          />
          <label className="dropzone" htmlFor="ai-files">
            <UploadCloud size={22} />
            <span className="dropzone-name">Choisir des documents</span>
            <span className="dropzone-hint">
              Word, PowerPoint, Excel, TXT ou CSV — jusqu’à 6 fichiers.
            </span>
          </label>

          {files.length > 0 && (
            <ul className="ai-files">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="ai-file">
                  <span className="ai-file-name">{file.name}</span>
                  <span className="ai-file-size">
                    {Math.max(1, Math.round(file.size / 1024))} Ko
                  </span>
                  <button
                    type="button"
                    className="icon-btn small"
                    aria-label={`Retirer ${file.name}`}
                    onClick={() => removeFile(index)}
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="field">
            <label className="field-label" htmlFor="ai-instruction">
              Consigne (facultatif)
            </label>
            <textarea
              id="ai-instruction"
              className="textarea"
              placeholder="Ex. Planifie la campagne de janvier pour Nordis et répartis les tâches dans l’équipe."
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
            />
          </div>

          {error && (
            <span className="field-error" role="alert">
              {error}
            </span>
          )}
        </div>
      )}

      {analysed && projects && (
        <div className="ai-review">
          <div className="ai-group">
            <div className="ai-group-head">
              <span className="ai-group-title">
                Projets proposés ({projects.length})
              </span>
              <span className="ai-group-hint">Décochez ce que vous ne voulez pas créer.</span>
            </div>
            {projects.length === 0 && (
              <p className="ai-empty">Aucun nouveau projet proposé.</p>
            )}
            {projects.map((project, index) => (
              <label className="ai-row" key={project.key}>
                <input
                  type="checkbox"
                  checked={project.checked}
                  onChange={(event) =>
                    setProjects((prev) =>
                      (prev ?? []).map((item, position) =>
                        position === index
                          ? { ...item, checked: event.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                <span className="ai-row-main">
                  <span className="ai-row-title">{project.name}</span>
                  <span className="ai-row-meta">
                    {[project.client, project.deadline, project.description]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <div className="ai-group">
            <div className="ai-group-head">
              <span className="ai-group-title">Tâches proposées ({tasks.length})</span>
              <span className="ai-group-hint">
                Ajustez le projet, la personne et la date avant de créer.
              </span>
            </div>
            {tasks.length === 0 && <p className="ai-empty">Aucune tâche proposée.</p>}
            {tasks.map((task, index) => (
              <div className="ai-row ai-row-task" key={task.key}>
                <input
                  type="checkbox"
                  checked={task.checked}
                  aria-label={`Créer ${task.title}`}
                  onChange={(event) =>
                    setTasks((prev) =>
                      prev.map((item, position) =>
                        position === index
                          ? { ...item, checked: event.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                <div className="ai-row-main">
                  <span className="ai-row-title">{task.title}</span>
                  {task.description && (
                    <span className="ai-row-meta">{task.description}</span>
                  )}
                  <div className="ai-row-controls">
                    <select
                      className="select select-sm"
                      aria-label="Projet"
                      value={task.projectRef}
                      onChange={(event) =>
                        setTasks((prev) =>
                          prev.map((item, position) =>
                            position === index
                              ? { ...item, projectRef: event.target.value }
                              : item,
                          ),
                        )
                      }
                    >
                      <optgroup label="Nouveaux projets">
                        {projects.map((project) => (
                          <option key={project.key} value={`plan:${project.key}`}>
                            {project.name}
                          </option>
                        ))}
                      </optgroup>
                      {data.projects.length > 0 && (
                        <optgroup label="Projets existants">
                          {data.projects.map((project) => (
                            <option key={project.id} value={project.id}>
                              {project.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <select
                      className="select select-sm"
                      aria-label="Assigné à"
                      value={task.assigneeId}
                      onChange={(event) =>
                        setTasks((prev) =>
                          prev.map((item, position) =>
                            position === index
                              ? { ...item, assigneeId: event.target.value }
                              : item,
                          ),
                        )
                      }
                    >
                      {data.members.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      className="input input-sm"
                      aria-label="Échéance"
                      value={task.dueDate}
                      onChange={(event) =>
                        setTasks((prev) =>
                          prev.map((item, position) =>
                            position === index
                              ? { ...item, dueDate: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                    <select
                      className="select select-sm"
                      aria-label="Priorité"
                      value={task.priority}
                      onChange={(event) =>
                        setTasks((prev) =>
                          prev.map((item, position) =>
                            position === index
                              ? { ...item, priority: asPriority(event.target.value) }
                              : item,
                          ),
                        )
                      }
                    >
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {PRIORITY_LABEL[priority]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <span className="field-error" role="alert">
              {error}
            </span>
          )}
        </div>
      )}
    </Modal>
  );
}
