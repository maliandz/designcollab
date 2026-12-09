import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  fileKindFromName,
  parseDate,
  retintLegacyColors,
  TASK_STATUS_LABEL,
  uid,
} from './lib';
import { createSeedData } from './seed';
import { resolveRole, type RoleDefinition } from './roles';
import type {
  ActionResult,
  Activity,
  ActivityKind,
  AppData,
  Comment,
  FileInput,
  Member,
  Permission,
  Preferences,
  Project,
  ProjectInput,
  RoleId,
  TargetType,
  Task,
  TaskInput,
  TaskStatus,
} from './types';

export type SessionStatus = 'loading' | 'ready' | 'pending' | 'signed-out' | 'error';
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAVE_DELAY = 600;

const EMPTY_DATA: AppData = {
  accounts: [],
  members: [],
  projects: [],
  tasks: [],
  files: [],
  comments: [],
  activity: [],
  preferences: { density: 'confort', notifications: true },
  templates: [],
  ratings: [],
  sentReports: [],
  entrepreneurs: [],
};

interface WorkspaceUser {
  sub: string;
  name?: string | null;
  email?: string | null;
  picture?: string | null;
  provider?: string | null;
}

export interface StudioAccount {
  user_sub: string;
  name: string | null;
  email: string | null;
  role: string;
  status: 'active' | 'pending';
  created_at: string;
  last_seen_at: string;
}

interface AppContextValue {
  data: AppData;
  me: Member | null;
  user: WorkspaceUser | null;
  role: string;
  roleId: RoleId;
  roleDef: RoleDefinition;
  roleLabel: string;
  permission: Permission;
  status: SessionStatus;
  saveState: SaveState;
  signIn: () => void;
  signInDemo: () => Promise<boolean>;
  signInWithGoogle: () => void;
  signOut: () => void;
  exportData: () => void;
  reload: () => Promise<void>;
  createProject: (input: ProjectInput) => string;
  saveProjectAsTemplate: (projectId: string) => string | null;
  createProjectFromTemplate: (templateId: string, name?: string) => string | null;
  deleteTemplate: (id: string) => void;
  setRating: (memberId: string, score: number, note: string) => void;
  sendReport: (input: {
    title: string;
    period: string;
    recipients: string[];
    body: string;
  }) => string;
  addEntrepreneur: (input: {
    name: string;
    company: string;
    stage: 'incubation' | 'acceleration' | 'sortie';
    contact: string;
    notes: string;
  }) => string;
  setEntrepreneurStage: (
    id: string,
    stage: 'incubation' | 'acceleration' | 'sortie',
  ) => void;
  createTask: (input: TaskInput) => string;
  createFile: (input: FileInput) => string;
  uploadFile: (file: File, input: Omit<FileInput, 'size'>) => Promise<string>;
  deleteFile: (id: string) => Promise<ActionResult>;
  deleteProject: (id: string) => Promise<ActionResult>;
  deleteTask: (id: string) => ActionResult;
  updateTaskStatus: (id: string, status: TaskStatus) => void;
  addComment: (targetType: TargetType, targetId: string, body: string) => void;
  updateProfile: (patch: {
    name: string;
    role: string;
    email: string;
    color: string;
  }) => ActionResult;
  updatePreferences: (patch: Partial<Preferences>) => void;
  changeAccountEmail: (email: string) => Promise<ActionResult>;
  changeAccountPassword: (input: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<ActionResult>;
  accounts: StudioAccount[];
  loadMembers: () => Promise<void>;
  setMemberStatus: (
    sub: string,
    action: 'approve' | 'revoke' | 'promote' | 'demote',
  ) => Promise<ActionResult>;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeActivity(
  memberId: string,
  kind: ActivityKind,
  text: string,
): Activity {
  return {
    id: uid('act'),
    memberId,
    kind,
    text,
    createdAt: new Date().toISOString(),
  };
}

function targetLabel(data: AppData, type: TargetType, targetId: string): string {
  if (type === 'project') {
    const project = data.projects.find((item) => item.id === targetId);
    return `le projet « ${project?.name ?? 'inconnu'} »`;
  }
  if (type === 'file') {
    const file = data.files.find((item) => item.id === targetId);
    return `le fichier « ${file?.name ?? 'inconnu'} »`;
  }
  const task = data.tasks.find((item) => item.id === targetId);
  return `la tâche « ${task?.title ?? 'inconnue'} »`;
}

function seedForServer(): AppData {
  const seeded = createSeedData();
  return { ...seeded, accounts: [] };
}

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  contentType: string;
}

async function uploadError(response: Response, fallback: string): Promise<Error> {
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  return new Error(body.error ?? fallback);
}

async function uploadThroughWorker(
  file: File,
  input: Omit<FileInput, 'size'>,
): Promise<UploadedFile> {
  const form = new FormData();
  form.append('file', file);
  form.append('projectId', input.projectId);
  const response = await fetch('/api/files', { method: 'POST', body: form });
  if (!response.ok) throw await uploadError(response, 'Téléversement impossible.');
  return (await response.json()) as UploadedFile;
}

// External bucket: presign, PUT straight to R2 from the browser, then confirm.
async function uploadToBucket(
  file: File,
  input: Omit<FileInput, 'size'>,
  contentType: string,
): Promise<UploadedFile> {
  const target = await fetch('/api/files/presign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: file.name,
      size: file.size,
      contentType,
      projectId: input.projectId,
    }),
  });
  if (!target.ok) throw await uploadError(target, 'Téléversement impossible.');
  const upload = (await target.json()) as {
    id: string;
    objectKey: string;
    uploadUrl: string;
  };

  // The bytes never pass through the Worker.
  const put = await fetch(upload.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': contentType },
    body: file,
  });
  if (!put.ok) throw new Error('Le stockage a refusé le fichier.');

  const done = await fetch('/api/files/complete', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: upload.id,
      objectKey: upload.objectKey,
      name: file.name,
      contentType,
      projectId: input.projectId,
    }),
  });
  if (!done.ok) throw await uploadError(done, 'Téléversement impossible.');
  return (await done.json()) as UploadedFile;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [sessionMember, setSessionMember] = useState<Member | null>(null);
  const [role, setRole] = useState('member');
  const [roleLabel, setRoleLabel] = useState("Membre de l'équipe");
  const [permission, setPermission] = useState<Permission>('editeur');
  const [accounts, setAccounts] = useState<StudioAccount[]>([]);
  const roleDef = useMemo(() => resolveRole(role), [role]);

  const dataRef = useRef<AppData>(EMPTY_DATA);
  const revRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const memberRef = useRef<Member | null>(null);
  const savingRef = useRef<Promise<void> | null>(null);
  // Set from /api/bootstrap: 'external' once the bucket is configured.
  const storageRef = useRef<'binding' | 'external'>('binding');

  function applyData(next: AppData) {
    dataRef.current = next;
    setData(next);
  }

  async function persist(next: AppData) {
    setSaveState('saving');
    try {
      const response = await fetch('/api/workspace', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ data: next, rev: revRef.current }),
      });
      if (response.status === 401) {
        setStatus('signed-out');
        setSaveState('error');
        return;
      }
      if (response.status === 409) {
        await reload();
        return;
      }
      if (!response.ok) {
        setSaveState('error');
        return;
      }
      const body = (await response.json()) as { rev: number };
      revRef.current = body.rev;
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }

  function scheduleSave(next: AppData) {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      savingRef.current = persist(next);
    }, SAVE_DELAY);
  }

  function mutate(updater: (prev: AppData) => AppData) {
    const next = updater(dataRef.current);
    applyData(next);
    scheduleSave(next);
  }

  async function reload() {
    try {
      const response = await fetch('/api/bootstrap', {
        headers: { accept: 'application/json' },
      });
      if (response.status === 401) {
        setStatus('signed-out');
        return;
      }
      if (!response.ok) throw new Error('bootstrap failed');
      const body = await response.json();
      revRef.current = body.rev ?? 0;
      setUser(body.user ?? null);
      storageRef.current = body.storage === 'external' ? 'external' : 'binding';

      if (body.pending) {
        setSessionMember(null);
        setRole(body.membership?.role ?? 'member');
        setRoleLabel("En attente d'approbation");
        setPermission('lecteur');
        setStatus('pending');
        return;
      }

      setSessionMember(body.member ?? null);
      const studioRole = body.membership?.role ?? 'member';
      setRole(studioRole);
      setRoleLabel(body.membership?.label ?? resolveRole(studioRole).label);
      setPermission(resolveRole(studioRole).permission);

      if (!body.data) {
        const seeded = seedForServer();
        applyData(seeded);
        setStatus('ready');
        await persist(seeded);
        return;
      }
      const loaded: AppData = {
        ...(body.data as AppData),
        accounts: [],
        templates: (body.data as AppData).templates ?? [],
        ratings: (body.data as AppData).ratings ?? [],
        sentReports: (body.data as AppData).sentReports ?? [],
        entrepreneurs: (body.data as AppData).entrepreneurs ?? [],
      };
      applyData(loaded);
      setStatus('ready');
      // A workspace saved before the blue restyle keeps its warm avatar colours.
      if (retintLegacyColors(loaded) > 0) await persist(loaded);
    } catch {
      setStatus('error');
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  // Coming back to the tab or window should show what changed elsewhere.
  // Local edits still waiting to be saved win, so a refresh never drops them.
  useEffect(() => {
    let last = 0;
    function refreshIfIdle() {
      if (document.visibilityState === 'hidden') return;
      if (timerRef.current || savingRef.current) return;
      const now = Date.now();
      if (now - last < 1000) return;
      last = now;
      // Show the skeleton while the background refresh is in flight, so the
      // reload is visible instead of happening silently behind the UI.
      setStatus('loading');
      void reload();
    }
    window.addEventListener('focus', refreshIfIdle);
    document.addEventListener('visibilitychange', refreshIfIdle);

    // Lightweight live sync: periodically pull changes made by other members
    // without flashing the skeleton, so collaboration feels live.
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (timerRef.current || savingRef.current) return;
      void reload();
    }, 15000);

    return () => {
      window.removeEventListener('focus', refreshIfIdle);
      document.removeEventListener('visibilitychange', refreshIfIdle);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (timerRef.current && dataRef.current) {
        void fetch('/api/workspace', {
          method: 'PUT',
          keepalive: true,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ data: dataRef.current, rev: revRef.current }),
        });
      }
    };
  }, []);

  const me = useMemo(() => {
    if (!sessionMember) return null;
    return data.members.find((item) => item.id === sessionMember.id) ?? sessionMember;
  }, [data.members, sessionMember]);

  memberRef.current = me ?? sessionMember;

  const value = useMemo<AppContextValue>(() => {
    function actorId() {
      return memberRef.current?.id ?? 'm1';
    }

    function currentReturnTo() {
      return `${window.location.pathname}${window.location.search}` || '/';
    }

    function signInWithGoogle() {
      window.location.assign(
        `/auth/google/start?returnTo=${encodeURIComponent(currentReturnTo())}`,
      );
    }

    function signIn() {
      window.location.assign(
        `/auth/freebuff/signin?returnTo=${encodeURIComponent(currentReturnTo())}`,
      );
    }

    async function signInDemo() {
      try {
        const response = await fetch('/api/auth/demo', { method: 'POST' });
        if (!response.ok) return false;
        await reload();
        return true;
      } catch {
        return false;
      }
    }

    async function signOut() {
      // Clear the board's own session, then the Freebuff cookie when present.
      await fetch('/auth/signout', { method: 'POST' }).catch(() => undefined);
      await fetch('/auth/freebuff/signout', {
        method: 'POST',
        redirect: 'follow',
      }).catch(() => undefined);
      window.location.assign('/');
    }

    function exportData() {
      window.location.assign('/api/export');
    }

    function createProject(input: ProjectInput): string {
      if (permission === 'lecteur') return '';
      const project: Project = {
        id: uid('prj'),
        name: input.name.trim(),
        description: input.description.trim(),
        status: 'en-cours',
        deadline: input.deadline,
        color: input.color,
        team: input.team,
        createdAt: new Date().toISOString(),
      };
      mutate((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
        activity: [
          makeActivity(actorId(), 'project', `a créé le projet « ${project.name} »`),
          ...prev.activity,
        ],
      }));
      return project.id;
    }

    function saveProjectAsTemplate(projectId: string): string | null {
      if (permission === 'lecteur') return null;
      const project = dataRef.current.projects.find((item) => item.id === projectId);
      if (!project) return null;
      const tasks = dataRef.current.tasks.filter((item) => item.projectId === projectId);
      const baseDeadline = parseDate(project.deadline).getTime();
      const templateTasks = tasks.map((task) => ({
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueOffsetDays: Math.round(
          (parseDate(task.dueDate).getTime() - baseDeadline) / 86400000,
        ),
      }));
      const template = {
        id: uid('tpl'),
        name: project.name,
        description: project.description,
        color: project.color,
        team: [...project.team],
        tasks: templateTasks,
        createdAt: new Date().toISOString(),
      };
      mutate((prev) => ({
        ...prev,
        templates: [template, ...prev.templates],
        activity: [
          makeActivity(actorId(), 'project', `a enregistré le modèle « ${project.name} »`),
          ...prev.activity,
        ],
      }));
      return template.id;
    }

    function createProjectFromTemplate(
      templateId: string,
      name?: string,
    ): string | null {
      if (permission === 'lecteur') return null;
      const template = dataRef.current.templates.find((item) => item.id === templateId);
      if (!template) return null;
      const projectName = (name?.trim() || template.name).trim();
      const deadlineDate = new Date();
      deadlineDate.setDate(deadlineDate.getDate() + 21);
      const deadline = `${deadlineDate.getFullYear()}-${String(
        deadlineDate.getMonth() + 1,
      ).padStart(2, '0')}-${String(deadlineDate.getDate()).padStart(2, '0')}`;
      const project = {
        id: uid('prj'),
        name: projectName,
        description: template.description,
        status: 'en-cours' as const,
        deadline,
        color: template.color,
        team: [...template.team],
        createdAt: new Date().toISOString(),
      };
      const assigneeFallback = template.team[0] ?? actorId();
      const newTasks = template.tasks.map((taskTemplate) => {
        const due = new Date(deadlineDate);
        due.setDate(due.getDate() + taskTemplate.dueOffsetDays);
        const dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(
          2,
          '0',
        )}-${String(due.getDate()).padStart(2, '0')}`;
        return {
          id: uid('tsk'),
          title: taskTemplate.title,
          description: taskTemplate.description,
          projectId: project.id,
          assigneeId: assigneeFallback,
          dueDate,
          priority: taskTemplate.priority,
          status: 'a-faire' as const,
          createdAt: new Date().toISOString(),
        };
      });
      mutate((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
        tasks: [...newTasks, ...prev.tasks],
        activity: [
          makeActivity(
            actorId(),
            'project',
            `a créé le projet « ${project.name} » depuis un modèle`,
          ),
          ...prev.activity,
        ],
      }));
      return project.id;
    }

    function deleteTemplate(id: string) {
      mutate((prev) => ({
        ...prev,
        templates: prev.templates.filter((item) => item.id !== id),
      }));
    }

    function createTask(input: TaskInput): string {
      if (permission === 'lecteur') return '';
      const task: Task = {
        id: uid('tsk'),
        title: input.title.trim(),
        description: input.description.trim(),
        projectId: input.projectId,
        assigneeId: input.assigneeId,
        dueDate: input.dueDate,
        priority: input.priority,
        status: 'a-faire',
        createdAt: new Date().toISOString(),
      };
      mutate((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
        activity: [
          makeActivity(actorId(), 'task', `a créé la tâche « ${task.title} »`),
          ...prev.activity,
        ],
      }));
      return task.id;
    }

    function createFile(input: FileInput): string {
      if (permission === 'lecteur') return '';
      const id = uid('fil');
      mutate((prev) => ({
        ...prev,
        files: [
          {
            id,
            name: input.name.trim(),
            projectId: input.projectId,
            kind: input.kind,
            size: input.size,
            ownerId: actorId(),
            updatedAt: new Date().toISOString(),
            description: input.description.trim(),
            dataUrl: input.dataUrl,
            remoteId: input.remoteId,
          },
          ...prev.files,
        ],
        activity: [
          makeActivity(actorId(), 'file', `a importé le fichier « ${input.name.trim()} »`),
          ...prev.activity,
        ],
      }));
      return id;
    }

    async function uploadFile(
      file: File,
      input: Omit<FileInput, 'size'>,
    ): Promise<string> {
      const contentType = file.type || 'application/octet-stream';
      const uploaded =
        storageRef.current === 'external'
          ? await uploadToBucket(file, input, contentType)
          : await uploadThroughWorker(file, input);
      const kind = fileKindFromName(file.name, file.type) ?? input.kind;
      return createFile({
        name: input.name,
        projectId: input.projectId,
        kind: input.kind ?? kind,
        size: uploaded.size,
        description: input.description,
        dataUrl: uploaded.contentType.startsWith('image/')
          ? `/api/files/${uploaded.id}`
          : undefined,
        remoteId: uploaded.id,
      });
    }

    function deleteTask(id: string): ActionResult {
      if (permission !== 'admin') return { ok: false, error: 'Permission insuffisante.' };
      const task = dataRef.current.tasks.find((item) => item.id === id);
      if (!task) return { ok: false, error: 'Tâche introuvable.' };
      mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((item) => item.id !== id),
        comments: prev.comments.filter(
          (item) => !(item.targetType === 'task' && item.targetId === id),
        ),
        activity: [
          makeActivity(actorId(), 'task', `a supprimé la tâche « ${task.title} »`),
          ...prev.activity,
        ],
      }));
      return { ok: true };
    }

    // A project takes its tasks, its files and their comments with it. Uploaded
    // files are erased on the server first, so no orphan copies stay behind.
    async function deleteProject(id: string): Promise<ActionResult> {
      if (permission !== 'admin') return { ok: false, error: 'Permission insuffisante.' };
      const project = dataRef.current.projects.find((item) => item.id === id);
      if (!project) return { ok: false, error: 'Projet introuvable.' };

      const remoteIds = dataRef.current.files
        .filter((item) => item.projectId === id && item.remoteId)
        .map((item) => item.remoteId as string);
      for (const remoteId of remoteIds) {
        const response = await fetch(`/api/files/${remoteId}`, { method: 'DELETE' });
        if (!response.ok) {
          return { ok: false, error: 'Suppression des fichiers du projet impossible.' };
        }
      }
      if (remoteIds.length) await reload();

      const taskIds = new Set(
        dataRef.current.tasks
          .filter((item) => item.projectId === id)
          .map((item) => item.id),
      );
      const fileIds = new Set(
        dataRef.current.files
          .filter((item) => item.projectId === id)
          .map((item) => item.id),
      );
      mutate((prev) => ({
        ...prev,
        projects: prev.projects.filter((item) => item.id !== id),
        tasks: prev.tasks.filter((item) => item.projectId !== id),
        files: prev.files.filter((item) => item.projectId !== id),
        comments: prev.comments.filter((item) => {
          if (item.targetType === 'project' && item.targetId === id) return false;
          if (item.targetType === 'task' && taskIds.has(item.targetId)) return false;
          if (item.targetType === 'file' && fileIds.has(item.targetId)) return false;
          return true;
        }),
        activity: [
          makeActivity(actorId(), 'project', `a supprimé le projet « ${project.name} »`),
          ...prev.activity,
        ],
      }));
      return { ok: true };
    }

    async function deleteFile(id: string): Promise<ActionResult> {
      if (permission !== 'admin') return { ok: false, error: 'Permission insuffisante.' };
      const record = dataRef.current.files.find((item) => item.id === id);
      if (!record) return { ok: false, error: 'Fichier introuvable.' };

      // Uploaded files: the server removes the R2 object and the record.
      if (record.remoteId) {
        const response = await fetch(`/api/files/${record.remoteId}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          return { ok: false, error: body.error ?? 'Suppression impossible.' };
        }
        await reload();
        return { ok: true };
      }

      mutate((prev) => ({
        ...prev,
        files: prev.files.filter((item) => item.id !== id),
        comments: prev.comments.filter(
          (item) => !(item.targetType === 'file' && item.targetId === id),
        ),
      }));
      return { ok: true };
    }

    function updateTaskStatus(id: string, status: TaskStatus) {
      if (permission === 'lecteur') return;
      mutate((prev) => {
        const task = prev.tasks.find((item) => item.id === id);
        if (!task || task.status === status) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((item) =>
            item.id === id ? { ...item, status } : item,
          ),
          activity: [
            makeActivity(
              actorId(),
              'task',
              `a déplacé la tâche « ${task.title} » vers « ${TASK_STATUS_LABEL[status]} »`,
            ),
            ...prev.activity,
          ],
        };
      });
    }

    function addComment(type: TargetType, targetId: string, body: string) {
      if (permission === 'lecteur') return;
      const clean = body.trim();
      if (!clean) return;
      const comment: Comment = {
        id: uid('cm'),
        targetType: type,
        targetId,
        authorId: actorId(),
        body: clean,
        createdAt: new Date().toISOString(),
      };
      mutate((prev) => ({
        ...prev,
        comments: [...prev.comments, comment],
        activity: [
          makeActivity(
            actorId(),
            'comment',
            `a commenté ${targetLabel(prev, type, targetId)}`,
          ),
          ...prev.activity,
        ],
      }));
    }

    function setRating(memberId: string, score: number, note: string) {
      if (roleDef.permission !== 'admin') return;
      const clamped = Math.max(0, Math.min(10, Math.round(score * 10) / 10));
      mutate((prev) => {
        const others = (prev.ratings ?? []).filter(
          (item) => item.memberId !== memberId,
        );
        return {
          ...prev,
          ratings: [
            ...others,
            {
              memberId,
              score: clamped,
              note: note.trim(),
              authorId: actorId(),
              updatedAt: new Date().toISOString(),
            },
          ],
        };
      });
    }

    function sendReport(input: {
      title: string;
      period: string;
      recipients: string[];
      body: string;
    }): string {
      const id = uid('rpt');
      const title = input.title.trim() || 'Rapport d’activité';
      mutate((prev) => ({
        ...prev,
        sentReports: [
          {
            id,
            title,
            period: input.period,
            recipients: input.recipients,
            body: input.body.trim(),
            authorId: actorId(),
            createdAt: new Date().toISOString(),
          },
          ...(prev.sentReports ?? []),
        ],
        activity: [
          makeActivity(actorId(), 'project', `a envoyé le rapport « ${title} »`),
          ...prev.activity,
        ],
      }));
      return id;
    }

    function addEntrepreneur(input: {
      name: string;
      company: string;
      stage: 'incubation' | 'acceleration' | 'sortie';
      contact: string;
      notes: string;
    }): string {
      const id = uid('ent');
      mutate((prev) => ({
        ...prev,
        entrepreneurs: [
          {
            id,
            name: input.name.trim(),
            company: input.company.trim(),
            stage: input.stage,
            contact: input.contact.trim(),
            notes: input.notes.trim(),
            ownerId: actorId(),
            createdAt: new Date().toISOString(),
          },
          ...(prev.entrepreneurs ?? []),
        ],
        activity: [
          makeActivity(
            actorId(),
            'project',
            `a ajouté l’entrepreneur « ${input.name.trim()} »`,
          ),
          ...prev.activity,
        ],
      }));
      return id;
    }

    function setEntrepreneurStage(
      id: string,
      stage: 'incubation' | 'acceleration' | 'sortie',
    ) {
      mutate((prev) => ({
        ...prev,
        entrepreneurs: (prev.entrepreneurs ?? []).map((item) =>
          item.id === id ? { ...item, stage } : item,
        ),
      }));
    }

    function updateProfile(patch: {
      name: string;
      role: string;
      email: string;
      color: string;
    }): ActionResult {
      const current = memberRef.current;
      if (!current) {
        return { ok: false, error: 'Session expirée, reconnectez-vous.' };
      }
      const name = patch.name.trim();
      const email = patch.email.trim();
      if (name.length < 2) {
        return { ok: false, error: 'Indiquez votre nom complet.' };
      }
      if (email && !EMAIL_RE.test(email)) {
        return { ok: false, error: 'Cette adresse e-mail n’est pas valide.' };
      }
      mutate((prev) => ({
        ...prev,
        members: prev.members.map((item) =>
          item.id === current.id
            ? { ...item, name, email, color: patch.color, role: patch.role.trim() }
            : item,
        ),
      }));
      return { ok: true };
    }

    function updatePreferences(patch: Partial<Preferences>) {
      if (permission === 'lecteur') return;
      mutate((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    }

    async function changeAccountEmail(email: string): Promise<ActionResult> {
      try {
        const response = await fetch('/api/account', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'email', email }),
        });
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!response.ok) {
          return { ok: false, error: body.error ?? 'Modification impossible.' };
        }
        await reload();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Modification impossible. Vérifiez votre réseau.' };
      }
    }

    async function changeAccountPassword(input: {
      currentPassword: string;
      newPassword: string;
    }): Promise<ActionResult> {
      try {
        const response = await fetch('/api/account', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'password', ...input }),
        });
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!response.ok) {
          return { ok: false, error: body.error ?? 'Modification impossible.' };
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Modification impossible. Vérifiez votre réseau.' };
      }
    }

    async function loadMembers() {
      const response = await fetch('/api/members', {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) return;
      const body = (await response.json()) as { members?: StudioAccount[] };
      setAccounts(body.members ?? []);
    }

    async function setMemberStatus(
      sub: string,
      action: 'approve' | 'revoke' | 'promote' | 'demote',
    ): Promise<ActionResult> {
      const response = await fetch('/api/members/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sub, action }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        return { ok: false, error: body.error ?? 'Action impossible.' };
      }
      await loadMembers();
      await reload();
      return { ok: true };
    }

    return {
      data,
      me,
      user,
      role,
      roleId: roleDef.id,
      roleDef,
      roleLabel,
      permission,
      status,
      saveState,
      signIn,
      signInDemo,
      signInWithGoogle,
      signOut,
      exportData,
      reload,
      createProject,
      saveProjectAsTemplate,
      createProjectFromTemplate,
      deleteTemplate,
      createTask,
      createFile,
      setRating,
      sendReport,
      addEntrepreneur,
      setEntrepreneurStage,
      uploadFile,
      updateTaskStatus,
      addComment,
      updateProfile,
      updatePreferences,
      changeAccountEmail,
      changeAccountPassword,
      accounts,
      loadMembers,
      setMemberStatus,
      deleteFile,
      deleteProject,
      deleteTask,
    };
  }, [data, me, user, role, roleDef, roleLabel, permission, status, saveState, accounts]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp doit être utilisé dans AppProvider.');
  }
  return context;
}
