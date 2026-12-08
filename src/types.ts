export type ProjectStatus = 'en-cours' | 'termine' | 'en-attente';
export type TaskStatus = 'a-faire' | 'en-cours' | 'termine';
export type Priority = 'haute' | 'moyenne' | 'basse';
export type FileKind = 'image' | 'document' | 'presentation' | 'archive' | 'autre';
export type TargetType = 'project' | 'task' | 'file';
export type ActivityKind = 'project' | 'task' | 'file' | 'comment';
export type Density = 'confort' | 'compact';
export type Permission = 'admin' | 'editeur' | 'lecteur';
export type CreateKind = 'project' | 'task' | 'file';

export type RoleId =
  | 'directeur'
  | 'responsable_hub'
  | 'chef_projet'
  | 'charge_accompagnement'
  | 'graphiste'
  | 'charge_com'
  | 'videaste'
  | 'membre';

export type ToolId =
  | 'dashboard'
  | 'projects'
  | 'tasks'
  | 'files'
  | 'reports'
  | 'rating'
  | 'report-send'
  | 'timeline'
  | 'entrepreneurs'
  | 'settings';

/** A rating one studio lead gives a member (0–10). */
export interface TeamRating {
  memberId: string;
  score: number;
  note: string;
  updatedAt: string;
  authorId: string;
}

export interface SentReport {
  id: string;
  title: string;
  period: string;
  recipients: string[];
  body: string;
  authorId: string;
  createdAt: string;
}

export interface Entrepreneur {
  id: string;
  name: string;
  company: string;
  stage: 'incubation' | 'acceleration' | 'sortie';
  contact: string;
  notes: string;
  ownerId: string;
  createdAt: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  roleId?: RoleId;
  permission: Permission;
  email: string;
  color: string;
}

export interface Account {
  id: string;
  memberId: string;
  email: string;
  password: string;
}

export interface ProjectTemplateTask {
  title: string;
  description: string;
  priority: Priority;
  dueOffsetDays: number;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  color: string;
  team: string[];
  tasks: ProjectTemplateTask[];
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  deadline: string;
  color: string;
  team: string[];
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  projectId: string;
  assigneeId: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
  createdAt: string;
}

export interface FileItem {
  id: string;
  name: string;
  projectId: string;
  kind: FileKind;
  size: number;
  ownerId: string;
  updatedAt: string;
  description: string;
  dataUrl?: string;
  remoteId?: string;
}

export interface Comment {
  id: string;
  targetType: TargetType;
  targetId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface Activity {
  id: string;
  memberId: string;
  kind: ActivityKind;
  text: string;
  createdAt: string;
}

export interface Preferences {
  density: Density;
  notifications: boolean;
}

export interface AppData {
  accounts: Account[];
  members: Member[];
  projects: Project[];
  tasks: Task[];
  files: FileItem[];
  comments: Comment[];
  activity: Activity[];
  preferences: Preferences;
  templates: ProjectTemplate[];
  ratings?: TeamRating[];
  sentReports?: SentReport[];
  entrepreneurs?: Entrepreneur[];
}

export type View =
  | { name: 'dashboard' }
  | { name: 'projects' }
  | { name: 'project'; id: string }
  | { name: 'tasks' }
  | { name: 'files' }
  | { name: 'file'; id: string }
  | { name: 'reports' }
  | { name: 'rating' }
  | { name: 'report-send' }
  | { name: 'timeline' }
  | { name: 'entrepreneurs' }
  | { name: 'settings' };

export interface ProjectInput {
  name: string;
  description: string;
  deadline: string;
  color: string;
  team: string[];
}

export interface TaskInput {
  title: string;
  description: string;
  projectId: string;
  assigneeId: string;
  dueDate: string;
  priority: Priority;
}

export interface FileInput {
  name: string;
  projectId: string;
  kind: FileKind;
  size: number;
  description: string;
  dataUrl?: string;
  remoteId?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

