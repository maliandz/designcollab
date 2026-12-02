import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { TASK_STATUS_LABEL, uid } from './lib';
import { createSeedData } from './seed';
import type {
  Account,
  ActionResult,
  Activity,
  ActivityKind,
  AppData,
  Comment,
  FileInput,
  Member,
  Preferences,
  Project,
  ProjectInput,
  TargetType,
  Task,
  TaskInput,
  TaskStatus,
} from './types';

const DATA_KEY = 'designcollab.data.v2';
const LEGACY_DATA_KEYS = ['designcollab.data.v1'];
const SESSION_KEY = 'designcollab.session.v1';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface AppContextValue {
  data: AppData;
  account: Account | null;
  me: Member | null;
  login: (email: string, password: string) => ActionResult;
  signup: (name: string, email: string, password: string) => ActionResult;
  logout: () => void;
  createProject: (input: ProjectInput) => string;
  createTask: (input: TaskInput) => string;
  createFile: (input: FileInput) => string;
  updateTaskStatus: (id: string, status: TaskStatus) => void;
  addComment: (targetType: TargetType, targetId: string, body: string) => void;
  updateProfile: (patch: {
    name: string;
    role: string;
    email: string;
    color: string;
  }) => ActionResult;
  updatePreferences: (patch: Partial<Preferences>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readStoredData(key: string): AppData | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppData;
    if (
      parsed &&
      Array.isArray(parsed.projects) &&
      Array.isArray(parsed.tasks) &&
      Array.isArray(parsed.files) &&
      Array.isArray(parsed.accounts) &&
      parsed.preferences
    ) {
      return parsed;
    }
  } catch (error) {
    console.warn(`DesignCollab : données locales illisibles (${key}).`, error);
  }
  return null;
}

function loadData(): AppData {
  for (const key of [DATA_KEY, ...LEGACY_DATA_KEYS]) {
    const stored = readStoredData(key);
    if (stored) return stored;
  }
  return createSeedData();
}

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

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadData);
  const [sessionId, setSessionId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn('DesignCollab : stockage local indisponible.', error);
    }
  }, [data]);

  const account = data.accounts.find((item) => item.id === sessionId) ?? null;
  const me =
    (account && data.members.find((item) => item.id === account.memberId)) || null;

  const value = useMemo<AppContextValue>(() => {
    const actorId = me?.id ?? 'm1';

    function startSession(accountId: string) {
      setSessionId(accountId);
      try {
        localStorage.setItem(SESSION_KEY, accountId);
      } catch {
        /* session courante uniquement */
      }
    }

    function login(email: string, password: string): ActionResult {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !password) {
        return {
          ok: false,
          error: 'Renseignez votre e-mail et votre mot de passe.',
        };
      }
      const found = data.accounts.find(
        (item) => item.email.toLowerCase() === normalized,
      );
      if (!found || found.password !== password) {
        return { ok: false, error: 'E-mail ou mot de passe incorrect.' };
      }
      startSession(found.id);
      return { ok: true };
    }

    function signup(name: string, email: string, password: string): ActionResult {
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (cleanName.length < 2) {
        return { ok: false, error: 'Indiquez votre nom complet.' };
      }
      if (!EMAIL_RE.test(cleanEmail)) {
        return { ok: false, error: 'Cette adresse e-mail n’est pas valide.' };
      }
      if (password.length < 6) {
        return {
          ok: false,
          error: 'Le mot de passe doit contenir au moins 6 caractères.',
        };
      }
      if (
        data.accounts.some(
          (item) => item.email.toLowerCase() === cleanEmail,
        )
      ) {
        return {
          ok: false,
          error: 'Un compte existe déjà avec cette adresse e-mail.',
        };
      }

      const memberId = uid('m');
      const newMember: Member = {
        id: memberId,
        name: cleanName,
        role: "Membre de l'équipe",
        email: cleanEmail,
        color: '#191716',
      };
      const newAccount: Account = {
        id: uid('acc'),
        memberId,
        email: cleanEmail,
        password,
      };

      setData((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
        accounts: [...prev.accounts, newAccount],
        activity: [
          makeActivity(memberId, 'client', "a rejoint l'espace de travail"),
          ...prev.activity,
        ],
      }));
      startSession(newAccount.id);
      return { ok: true };
    }

    function logout() {
      setSessionId(null);
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {
        /* ignore */
      }
    }

    function createProject(input: ProjectInput): string {
      const project: Project = {
        id: uid('prj'),
        name: input.name.trim(),
        description: input.description.trim(),
        status: 'en-cours',
        clientId: input.clientId,
        deadline: input.deadline,
        color: input.color,
        team: input.team,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
        activity: [
          makeActivity(actorId, 'project', `a créé le projet « ${project.name} »`),
          ...prev.activity,
        ],
      }));
      return project.id;
    }

    function createTask(input: TaskInput): string {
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
      setData((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
        activity: [
          makeActivity(actorId, 'task', `a créé la tâche « ${task.title} »`),
          ...prev.activity,
        ],
      }));
      return task.id;
    }

    function createFile(input: FileInput): string {
      const id = uid('fil');
      setData((prev) => ({
        ...prev,
        files: [
          {
            id,
            name: input.name.trim(),
            projectId: input.projectId,
            kind: input.kind,
            size: input.size,
            ownerId: actorId,
            updatedAt: new Date().toISOString(),
            description: input.description.trim(),
            dataUrl: input.dataUrl,
          },
          ...prev.files,
        ],
        activity: [
          makeActivity(actorId, 'file', `a importé le fichier « ${input.name.trim()} »`),
          ...prev.activity,
        ],
      }));
      return id;
    }

    function updateTaskStatus(id: string, status: TaskStatus) {
      setData((prev) => {
        const task = prev.tasks.find((item) => item.id === id);
        if (!task || task.status === status) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((item) =>
            item.id === id ? { ...item, status } : item,
          ),
          activity: me
            ? [
                makeActivity(
                  me.id,
                  'task',
                  `a déplacé la tâche « ${task.title} » vers « ${TASK_STATUS_LABEL[status]} »`,
                ),
                ...prev.activity,
              ]
            : prev.activity,
        };
      });
    }

    function addComment(type: TargetType, targetId: string, body: string) {
      const clean = body.trim();
      if (!clean || !me) return;
      const comment: Comment = {
        id: uid('cm'),
        targetType: type,
        targetId,
        authorId: me.id,
        body: clean,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        comments: [...prev.comments, comment],
        activity: [
          makeActivity(me.id, 'comment', `a commenté ${targetLabel(prev, type, targetId)}`),
          ...prev.activity,
        ],
      }));
    }

    function updateProfile(patch: {
      name: string;
      role: string;
      email: string;
      color: string;
    }): ActionResult {
      if (!me || !account) {
        return { ok: false, error: 'Session expirée, reconnectez-vous.' };
      }
      const name = patch.name.trim();
      const email = patch.email.trim().toLowerCase();
      if (name.length < 2) {
        return { ok: false, error: 'Indiquez votre nom complet.' };
      }
      if (!EMAIL_RE.test(email)) {
        return { ok: false, error: 'Cette adresse e-mail n’est pas valide.' };
      }
      if (
        data.accounts.some(
          (item) =>
            item.id !== account.id && item.email.toLowerCase() === email,
        )
      ) {
        return { ok: false, error: 'Cette adresse e-mail est déjà utilisée.' };
      }
      setData((prev) => ({
        ...prev,
        members: prev.members.map((item) =>
          item.id === me.id
            ? { ...item, name, email, color: patch.color, role: patch.role.trim() }
            : item,
        ),
        accounts: prev.accounts.map((item) =>
          item.id === account.id ? { ...item, email } : item,
        ),
      }));
      return { ok: true };
    }

    function updatePreferences(patch: Partial<Preferences>) {
      setData((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    }

    return {
      data,
      account,
      me,
      login,
      signup,
      logout,
      createProject,
      createTask,
      createFile,
      updateTaskStatus,
      addComment,
      updateProfile,
      updatePreferences,
    };
  }, [data, account, me]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp doit être utilisé dans AppProvider.');
  }
  return context;
}
