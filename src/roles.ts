import type { Permission, ToolId, RoleId } from './types';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  tagline: string;
  tools: ToolId[];
  permission: Permission;
  /** Com team: excluded from the director's team rating. */
  isCom: boolean;
}

const BASE_TOOLS: ToolId[] = ['dashboard', 'projects', 'tasks', 'files'];

export const ROLES: Record<RoleId, RoleDefinition> = {
  directeur: {
    id: 'directeur',
    label: 'Directeur',
    tagline:
      'Interface complète, rapports et notation de toute l’équipe sauf le pôle com.',
    tools: [...BASE_TOOLS, 'reports', 'rating'],
    permission: 'admin',
    isCom: false,
  },
  responsable_hub: {
    id: 'responsable_hub',
    label: 'Responsable Hub',
    tagline: 'Envoi de rapports, gestion de projet et activités, assistant IA.',
    tools: [...BASE_TOOLS, 'reports', 'report-send'],
    permission: 'editeur',
    isCom: false,
  },
  chef_projet: {
    id: 'chef_projet',
    label: 'Chef de projet',
    tagline: 'Rapports, timeline de projet et assistant IA.',
    tools: [...BASE_TOOLS, 'reports', 'timeline'],
    permission: 'editeur',
    isCom: false,
  },
  charge_accompagnement: {
    id: 'charge_accompagnement',
    label: 'Chargé d’accompagnement',
    tagline: 'Rapports, gestion de projet, activités et suivi des entrepreneurs.',
    tools: [...BASE_TOOLS, 'reports', 'entrepreneurs'],
    permission: 'editeur',
    isCom: false,
  },
  graphiste: {
    id: 'graphiste',
    label: 'Graphiste',
    tagline: 'Projets, tâches et fichiers du studio.',
    tools: [...BASE_TOOLS],
    permission: 'editeur',
    isCom: true,
  },
  charge_com: {
    id: 'charge_com',
    label: 'Chargé de com',
    tagline: 'Projets, tâches et fichiers du studio.',
    tools: [...BASE_TOOLS],
    permission: 'editeur',
    isCom: true,
  },
  videaste: {
    id: 'videaste',
    label: 'Vidéaste',
    tagline: 'Projets, tâches et fichiers du studio.',
    tools: [...BASE_TOOLS],
    permission: 'editeur',
    isCom: true,
  },
  membre: {
    id: 'membre',
    label: 'Membre de l’équipe',
    tagline: 'Projets, tâches et fichiers du studio.',
    tools: [...BASE_TOOLS],
    permission: 'editeur',
    isCom: false,
  },
};

export const ROLE_OPTIONS: RoleId[] = [
  'directeur',
  'responsable_hub',
  'chef_projet',
  'charge_accompagnement',
  'graphiste',
  'charge_com',
  'videaste',
];

/** Server role values ('owner', 'member') map onto the studio roles. */
export function resolveRole(value: string | null | undefined): RoleDefinition {
  if (!value) return ROLES.membre;
  if (value === 'owner') return ROLES.directeur;
  if (value === 'member') return ROLES.membre;
  return ROLES[value as RoleId] ?? ROLES.membre;
}

/**
 * Role of a roster member. Workspaces saved before roles existed only carry a
 * free-text job title, so the title is read to place them in a studio role.
 */
export function memberRole(member: {
  roleId?: RoleId;
  role?: string;
}): RoleDefinition {
  if (member.roleId && ROLES[member.roleId]) return ROLES[member.roleId];
  const text = (member.role ?? '').toLowerCase();
  if (text.includes('vidé') || text.includes('video') || text.includes('motion')) {
    return ROLES.videaste;
  }
  if (text.includes('graphist') || text.includes('designer') || text.includes('maquett')) {
    return ROLES.graphiste;
  }
  if (text.includes('accompagn')) return ROLES.charge_accompagnement;
  if (text.includes('chef') || text.includes('projet')) return ROLES.chef_projet;
  if (text.includes('hub')) return ROLES.responsable_hub;
  if (text.includes('com') || text.includes('rédact') || text.includes('redact')) {
    return ROLES.charge_com;
  }
  if (text.includes('direct') || text.includes('direction')) return ROLES.directeur;
  return ROLES.membre;
}

export function canUseTool(role: RoleDefinition, tool: ToolId): boolean {
  return role.tools.includes(tool);
}

export function toolLabel(tool: ToolId): string {
  switch (tool) {
    case 'dashboard':
      return 'Tableau de bord';
    case 'projects':
      return 'Projets';
    case 'tasks':
      return 'Tâches';
    case 'files':
      return 'Fichiers';
    case 'reports':
      return 'Rapports';
    case 'rating':
      return 'Notation équipe';
    case 'report-send':
      return 'Envoi de rapports';
    case 'timeline':
      return 'Timeline';
    case 'entrepreneurs':
      return 'Entrepreneurs';
    default:
      return 'Paramètres';
  }
}
