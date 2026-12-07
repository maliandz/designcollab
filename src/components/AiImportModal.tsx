import { useState } from 'react';
import { Check, Loader2, Sparkles, UploadCloud, X } from 'lucide-react';
import { dateInputValue, PRIORITY_LABEL, PROJECT_COLORS, uid } from '../lib';
import { extractDocumentText } from '../lib/extract';
import { useApp } from '../store';
import type { Priority } from '../types';
import { FileModal } from './CreateModals';
import { Modal } from './Modal';

interface IncomingDocument {
  key: string;
  name: string;
  size: number;
  file: File;
}

interface ProjectDraft {
  key: string;
  name: string;
  description: string;
  proposedClient: string | null;
  clientId: string;
  deadline: string | null;
  checked: boolean;
}

interface TaskDraft {
  key: string;
  title: string;
  description: string;
  projectRef: string;
  projectName: string;
  projectHint: string | null;
  assigneeId: string;
  assigneeHint: string | null;
  dueDate: string;
  priority: Priority;
  checked: boolean;
}

const PRIORITIES: Priority[] = ['haute', 'moyenne', 'basse'];

function asPriority(value: unknown): Priority {
  return PRIORITIES.includes(value as Priority) ? (value as Priority) : 'moyenne';
}

function normalise(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function AiImportModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (summary: { projects: number; tasks: number; skipped: number }) => void;
}) {
  const { data, me, createProject, createTask } = useApp();
  const [documents, setDocuments] = useState<IncomingDocument[]>([]);
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const [needsKey, setNeedsKey] = useState(false);
  const [projects, setProjects] = useState<ProjectDraft[] | null>(null);
  const [tasks, setTasks] = useState<TaskDraft[]>([]);

  const analysed = projects !== null;
  const fallbackAssignee = me?.id ?? data.members[0]?.id ?? '';

  // An exact name or e-mail wins; a looser match is only trusted when it lands
  // on a single person, otherwise the proposed name is surfaced for the user.
  function matchMember(name: string | null): { id: string; hint: string | null } {
    const proposed = name?.trim();
    if (!proposed) return { id: fallbackAssignee, hint: null };
    const needle = normalise(proposed);
    const exact = data.members.find(
      (member) =>
        normalise(member.name) === needle || normalise(member.email) === needle,
    );
    if (exact) return { id: exact.id, hint: null };

    const loose = data.members.filter((member) => {
      const full = normalise(member.name);
      return full.startsWith(needle) || full.split(' ').includes(needle);
    });
    if (loose.length === 1) return { id: loose[0].id, hint: null };
    return { id: fallbackAssignee, hint: proposed };
  }

  function matchClient(name: string | null): string {
    if (!name) return '';
    const needle = normalise(name);
    return data.clients.find((client) => normalise(client.name) === needle)?.id ?? '';
  }

  function addDocument(file: File) {
    setDocuments((prev) => {
      const duplicate = prev.some(
        (entry) => entry.name === file.name && entry.size === file.size,
      );
      if (duplicate) return prev;
      return [...prev, { key: uid('doc'), name: file.name, size: file.size, file }].slice(0, 6);
    });
    setError('');
  }

  function projectIsKept(reference: string): boolean {
    if (!reference.startsWith('plan:')) return true;
    const key = reference.slice('plan:'.length);
    return projects?.find((project) => project.key === key)?.checked ?? false;
  }

  function toggleProject(key: string, checked: boolean) {
    setProjects((prev) =>
      (prev ?? []).map((project) =>
        project.key === key ? { ...project, checked } : project,
      ),
    );
    // Tasks can't outlive their project: unchecking the project takes them out
    // of the selection instead of leaving them to disappear at creation time.
    if (!checked) {
      setTasks((prev) =>
        prev.map((task) =>
          task.projectRef === `plan:${key}` ? { ...task, checked: false } : task,
        ),
      );
    }
  }

  async function analyse() {
    if (documents.length === 0) {
      setError('Ajoutez au moins un document à analyser.');
      return;
    }
    setBusy(true);
    setError('');
    setNeedsKey(false);
    try {
      const payload = await Promise.all(
        documents.map(async (entry) => {
          // The upload already put the file in the library; text is read here,
          // in the browser, so only plain text reaches the worker.
          const text = await extractDocumentText(entry.file);
          return { name: entry.name, text };
        }),
      );

      const response = await fetch('/api/ai/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          instruction: instruction.trim(),
          today: new Date().toISOString().slice(0, 10),
          documents: payload,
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
        projects?: {
          name?: string;
          description?: string;
          client?: string | null;
          deadline?: string | null;
        }[];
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
        proposedClient: project.client ?? null,
        clientId: matchClient(project.client ?? null),
        deadline: project.deadline ?? null,
        checked: true,
      }));

      const plannedTasks: TaskDraft[] = (plan.tasks ?? []).map((task) => {
        const proposedProject = task.project?.trim() || null;
        const needle = proposedProject ? normalise(proposedProject) : '';
        const plannedProject = needle
          ? planned.find((project) => normalise(project.name) === needle)
          : undefined;
        const existingProject = needle
          ? data.projects.find((project) => normalise(project.name) === needle)
          : undefined;
        const reference = plannedProject
          ? `plan:${plannedProject.key}`
          : (existingProject?.id ?? (planned[0] ? `plan:${planned[0].key}` : ''));
        const assignee = matchMember(task.assignee ?? null);
        return {
          key: uid('ait'),
          title: String(task.title ?? '').trim() || 'Tâche sans intitulé',
          description: String(task.description ?? '').trim(),
          projectRef: reference,
          projectName: plannedProject?.name ?? existingProject?.name ?? planned[0]?.name ?? '—',
          projectHint:
            proposedProject && !plannedProject && !existingProject ? proposedProject : null,
          assigneeId: assignee.id,
          assigneeHint: assignee.hint,
          dueDate: task.dueDate ?? dateInputValue(7),
          priority: asPriority(task.priority),
          checked: Boolean(reference),
        };
      });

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
    let skipped = 0;

    const keptProjects = projects.filter((project) => project.checked);
    keptProjects.forEach((project, index) => {
      const assignees = new Set<string>();
      if (fallbackAssignee) assignees.add(fallbackAssignee);
      tasks
        .filter((task) => task.checked && task.projectRef === `plan:${project.key}`)
        .forEach((task) => assignees.add(task.assigneeId));

      const id = createProject({
        name: project.name,
        description: project.description,
        clientId: project.clientId,
        deadline: project.deadline ?? dateInputValue(30),
        color: PROJECT_COLORS[index % PROJECT_COLORS.length],
        team: [...assignees],
      });
      createdIds.set(`plan:${project.key}`, id);
      projectCount += 1;
    });

    tasks
      .filter((task) => task.checked)
      .forEach((task) => {
        const projectId = task.projectRef.startsWith('plan:')
          ? createdIds.get(task.projectRef)
          : task.projectRef;
        if (!projectId) {
          skipped += 1;
          return;
        }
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

    onCreated({ projects: projectCount, tasks: taskCount, skipped });
  }

  const availableTasks = tasks.filter((task) => projectIsKept(task.projectRef));
  const selectedTasks = availableTasks.filter((task) => task.checked).length;
  const selectedProjects = projects?.filter((project) => project.checked).length ?? 0;

  return (
    <>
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
                disabled={busy || documents.length === 0}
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
            <div className="ai-docs">
              {documents.length === 0 && (
                <p className="ai-empty">
                  Aucun document sélectionné. Les fichiers rejoignent la bibliothèque
                  du projet, puis leur texte est analysé.
                </p>
              )}
              {documents.map((document, index) => (
                <div className="ai-file" key={document.key}>
                  <span className="ai-file-name">{document.name}</span>
                  <span className="ai-file-size">
                    {Math.max(1, Math.round(document.size / 1024))} Ko
                  </span>
                  <button
                    type="button"
                    className="icon-btn small"
                    aria-label={`Retirer ${document.name}`}
                    onClick={() =>
                      setDocuments((prev) =>
                        prev.filter((_, position) => position !== index),
                      )
                    }
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-secondary btn-sm ai-add"
                onClick={() => setPicking(true)}
                disabled={documents.length >= 6}
              >
                <UploadCloud size={15} />
                Importer un document
              </button>
            </div>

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
                <span className="ai-group-hint">
                  Choisissez le client de chaque projet ; décocher un projet retire aussi
                  ses tâches.
                </span>
              </div>
              {projects.length === 0 && (
                <p className="ai-empty">Aucun nouveau projet proposé.</p>
              )}
              {projects.map((project) => (
                <div className="ai-row" key={project.key}>
                  <input
                    type="checkbox"
                    checked={project.checked}
                    aria-label={`Créer le projet ${project.name}`}
                    onChange={(event) => toggleProject(project.key, event.target.checked)}
                  />
                  <div className="ai-row-main">
                    <span className="ai-row-title">{project.name}</span>
                    <span className="ai-row-meta">
                      {[project.deadline, project.description].filter(Boolean).join(' · ')}
                    </span>
                    <div className="ai-row-client">
                      <select
                        className="select select-sm"
                        aria-label={`Client de ${project.name}`}
                        value={project.clientId}
                        onChange={(event) =>
                          setProjects((prev) =>
                            (prev ?? []).map((item) =>
                              item.key === project.key
                                ? { ...item, clientId: event.target.value }
                                : item,
                            ),
                          )
                        }
                      >
                        <option value="">Sans client</option>
                        {data.clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name}
                          </option>
                        ))}
                      </select>
                      {project.proposedClient && !project.clientId && (
                        <span className="ai-hint">
                          Client proposé « {project.proposedClient} » introuvable — créez-le
                          dans Clients.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="ai-group">
              <div className="ai-group-head">
                <span className="ai-group-title">Tâches proposées ({tasks.length})</span>
                <span className="ai-group-hint">
                  Vérifiez la personne et la date ; le projet et la priorité restent
                  modifiables après création.
                </span>
              </div>
              {tasks.length === 0 && <p className="ai-empty">Aucune tâche proposée.</p>}
              {tasks.map((task, index) => {
                const blocked = !projectIsKept(task.projectRef);
                return (
                  <div
                    className={`ai-row ai-row-task${blocked ? ' blocked' : ''}`}
                    key={task.key}
                  >
                    <input
                      type="checkbox"
                      checked={task.checked}
                      disabled={blocked}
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
                      <span className="ai-row-meta">
                        {[
                          task.projectName,
                          PRIORITY_LABEL[task.priority],
                          task.description,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {blocked && (
                        <span className="ai-hint">
                          Projet « {task.projectName} » laissé de côté : cette tâche ne
                          sera pas créée.
                        </span>
                      )}
                      {task.projectHint && (
                        <span className="ai-hint">
                          Projet proposé « {task.projectHint} » introuvable — rattaché à «{' '}
                          {task.projectName} ».
                        </span>
                      )}
                      <div className="ai-row-controls">
                        <select
                          className="select select-sm"
                          aria-label="Assigné à"
                          value={task.assigneeId}
                          disabled={blocked}
                          onChange={(event) =>
                            setTasks((prev) =>
                              prev.map((item, position) =>
                                position === index
                                  ? { ...item, assigneeId: event.target.value, assigneeHint: null }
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
                          disabled={blocked}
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
                      </div>
                      {task.assigneeHint && (
                        <span className="ai-hint">
                          Personne proposée « {task.assigneeHint} » non reconnue —
                          choisissez l’assignation.
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {error && (
              <span className="field-error" role="alert">
                {error}
              </span>
            )}
          </div>
        )}
      </Modal>

      {picking && (
        <FileModal
          defaultProjectId={data.projects[0]?.id}
          onClose={() => setPicking(false)}
          onCreated={() => setPicking(false)}
          onUploaded={addDocument}
        />
      )}
    </>
  );
}
