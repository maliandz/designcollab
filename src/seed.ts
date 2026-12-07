import type {
  ActivityKind,
  AppData,
  Comment,
  FileItem,
  Member,
  Project,
  Task,
} from './types';

const now = Date.now();

function hoursAgo(hours: number): string {
  return new Date(now - hours * 3600_000).toISOString();
}

function localKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0',
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

function inDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localKey(date);
}

const members: Member[] = [
  {
    id: 'm1',
    name: 'Camille Laurent',
    role: 'Directrice artistique',
    email: 'camille@designcollab.app',
    color: '#0F1E33',
  },
  {
    id: 'm2',
    name: 'Yanis Bertrand',
    role: 'Designer UI',
    email: 'yanis@designcollab.app',
    color: '#5A7C3A',
  },
  {
    id: 'm3',
    name: 'Sofia Mendes',
    role: 'Cheffe de projet',
    email: 'sofia@designcollab.app',
    color: '#1F5EA8',
  },
  {
    id: 'm4',
    name: 'Tomas Ferreira',
    role: 'Motion designer',
    email: 'tomas@designcollab.app',
    color: '#3E6E9E',
  },
  {
    id: 'm5',
    name: 'Lina Okafor',
    role: 'Rédactrice',
    email: 'lina@designcollab.app',
    color: '#2C4A6E',
  },
];

const projects: Project[] = [
  {
    id: 'p1',
    name: 'Refonte identité — Maison Lumière',
    description:
      "Nouvelle identité visuelle pour la maison de cosmétiques : logotype, palette, typographie et déclinaisons print. Le projet couvre la refonte complète du système de marque et le guide d'utilisation.",
    status: 'en-cours',
    deadline: inDays(16),
    color: '#0F1E33',
    team: ['m1', 'm2', 'm5'],
    createdAt: hoursAgo(312),
  },
  {
    id: 'p2',
    name: 'Site vitrine — Atelier Verne',
    description:
      "Conception et direction artistique du nouveau site de l'atelier d'architecture. Une expérience éditoriale sobre, centrée sur les réalisations et la matière.",
    status: 'en-cours',
    deadline: inDays(28),
    color: '#5A7C3A',
    team: ['m1', 'm2', 'm3'],
    createdAt: hoursAgo(156),
  },
  {
    id: 'p3',
    name: 'Campagne Nordis Q1',
    description:
      "Campagne de lancement du premier trimestre pour la plateforme Nordis. Trois territoires visuels, un film court et des déclinaisons sociales.",
    status: 'en-attente',
    deadline: inDays(40),
    color: '#3E6E9E',
    team: ['m3', 'm4', 'm5'],
    createdAt: hoursAgo(220),
  },
  {
    id: 'p4',
    name: 'Packaging Café Boréal',
    description:
      "Packaging pour la gamme de cafés de spécialité : trois origines, une gamme d'étiquettes et les bons à tirer pour l'imprimeur.",
    status: 'termine',
    deadline: inDays(-6),
    color: '#1F5EA8',
    team: ['m2', 'm4'],
    createdAt: hoursAgo(520),
  },
  {
    id: 'p5',
    name: 'Charte éditoriale — Maison Lumière',
    description:
      "Guide de ton et charte éditoriale pour les équipes de Maison Lumière : principes, exemples, formats réseaux sociaux et règles de nommage.",
    status: 'en-cours',
    deadline: inDays(9),
    color: '#55701F',
    team: ['m5', 'm1'],
    createdAt: hoursAgo(34),
  },
  {
    id: 'p6',
    name: 'Motion reel — Atelier Verne',
    description:
      "Reel de présentation de l'atelier : montage, habillage graphique et bande son. Livraison d'une version longue et d'un format vertical.",
    status: 'en-attente',
    deadline: inDays(33),
    color: '#2C4A6E',
    team: ['m4', 'm3'],
    createdAt: hoursAgo(260),
  },
];

const tasks: Task[] = [
  {
    id: 't1',
    title: 'Moodboard direction artistique',
    description:
      'Trois pistes de direction artistique à présenter au client, avec références print et digital.',
    projectId: 'p1',
    assigneeId: 'm2',
    dueDate: inDays(3),
    priority: 'haute',
    status: 'en-cours',
    createdAt: hoursAgo(140),
  },
  {
    id: 't2',
    title: 'Déclinaison du logotype',
    description: 'Versions positif, négatif et monochrome, tests de lisibilité en petit format.',
    projectId: 'p1',
    assigneeId: 'm1',
    dueDate: inDays(5),
    priority: 'haute',
    status: 'en-cours',
    createdAt: hoursAgo(150),
  },
  {
    id: 't3',
    title: 'Validation palette par le client',
    description: 'Envoyer la palette finale et recueillir les retours de Claire.',
    projectId: 'p1',
    assigneeId: 'm3',
    dueDate: inDays(7),
    priority: 'moyenne',
    status: 'a-faire',
    createdAt: hoursAgo(120),
  },
  {
    id: 't4',
    title: 'Maquettes pages intérieures',
    description: "Accueil validé. Décliner les pages projet et l'index des réalisations.",
    projectId: 'p2',
    assigneeId: 'm2',
    dueDate: inDays(10),
    priority: 'haute',
    status: 'en-cours',
    createdAt: hoursAgo(110),
  },
  {
    id: 't5',
    title: 'Intégration responsive',
    description: 'Préparer les gabarits mobile et tablette pour les pages clés.',
    projectId: 'p2',
    assigneeId: 'm3',
    dueDate: inDays(18),
    priority: 'moyenne',
    status: 'a-faire',
    createdAt: hoursAgo(100),
  },
  {
    id: 't6',
    title: 'Relecture des contenus',
    description: 'Relecture croisée des textes de l’atelier et des légendes de projets.',
    projectId: 'p2',
    assigneeId: 'm5',
    dueDate: inDays(-2),
    priority: 'moyenne',
    status: 'termine',
    createdAt: hoursAgo(96),
  },
  {
    id: 't7',
    title: 'Storyboard campagne',
    description: 'Découper le film 30 s et les trois formats sociaux.',
    projectId: 'p3',
    assigneeId: 'm4',
    dueDate: inDays(12),
    priority: 'haute',
    status: 'a-faire',
    createdAt: hoursAgo(90),
  },
  {
    id: 't8',
    title: 'Brief créatif Nordis',
    description: 'Positionnement, cibles et territoires visuels validés avec Emma.',
    projectId: 'p3',
    assigneeId: 'm3',
    dueDate: inDays(-5),
    priority: 'haute',
    status: 'termine',
    createdAt: hoursAgo(88),
  },
  {
    id: 't9',
    title: 'Déclinaisons packaging',
    description: 'Trois origines, étiquettes et gabarits imprimeur.',
    projectId: 'p4',
    assigneeId: 'm2',
    dueDate: inDays(-8),
    priority: 'haute',
    status: 'termine',
    createdAt: hoursAgo(400),
  },
  {
    id: 't10',
    title: 'BAT impression',
    description: 'Contrôle des fichiers et envoi à l’imprimeur.',
    projectId: 'p4',
    assigneeId: 'm4',
    dueDate: inDays(-6),
    priority: 'moyenne',
    status: 'termine',
    createdAt: hoursAgo(390),
  },
  {
    id: 't11',
    title: 'Plan éditorial janvier',
    description: 'Calendrier des publications et angles associés.',
    projectId: 'p5',
    assigneeId: 'm5',
    dueDate: inDays(4),
    priority: 'moyenne',
    status: 'en-cours',
    createdAt: hoursAgo(80),
  },
  {
    id: 't12',
    title: 'Guide de ton',
    description: 'Principes de rédaction, exemples et formulations à éviter.',
    projectId: 'p5',
    assigneeId: 'm1',
    dueDate: inDays(9),
    priority: 'basse',
    status: 'a-faire',
    createdAt: hoursAgo(70),
  },
  {
    id: 't13',
    title: 'Sélection bande son',
    description: 'Trois propositions musicales à valider avec Julien.',
    projectId: 'p6',
    assigneeId: 'm4',
    dueDate: inDays(20),
    priority: 'moyenne',
    status: 'a-faire',
    createdAt: hoursAgo(60),
  },
  {
    id: 't14',
    title: 'Montage version courte',
    description: 'Format vertical 20 s pour les réseaux sociaux.',
    projectId: 'p6',
    assigneeId: 'm4',
    dueDate: inDays(26),
    priority: 'basse',
    status: 'a-faire',
    createdAt: hoursAgo(50),
  },
  {
    id: 't15',
    title: 'Présentation client finale',
    description: 'Synthèse des livrables et démonstration du système de marque.',
    projectId: 'p1',
    assigneeId: 'm1',
    dueDate: inDays(14),
    priority: 'haute',
    status: 'a-faire',
    createdAt: hoursAgo(40),
  },
];

const files: FileItem[] = [
  {
    id: 'f1',
    name: 'identite-maison-lumiere-v3.pdf',
    projectId: 'p1',
    kind: 'document',
    size: 4_400_000,
    ownerId: 'm1',
    updatedAt: hoursAgo(73),
    description:
      "Présentation de la direction artistique retenue : logotype, palette, typographies et premières applications.",
  },
  {
    id: 'f2',
    name: 'moodboard-couleurs.png',
    projectId: 'p1',
    kind: 'image',
    size: 8_600_000,
    ownerId: 'm2',
    updatedAt: hoursAgo(0.4),
    description: 'Planche de références couleur et matières pour la refonte.',
  },
  {
    id: 'f3',
    name: 'logo-declinaisons.ai',
    projectId: 'p1',
    kind: 'autre',
    size: 12_400_000,
    ownerId: 'm1',
    updatedAt: hoursAgo(26),
    description: 'Fichiers sources des déclinaisons du logotype.',
  },
  {
    id: 'f4',
    name: 'maquette-accueil-verne.fig',
    projectId: 'p2',
    kind: 'autre',
    size: 22_800_000,
    ownerId: 'm2',
    updatedAt: hoursAgo(52),
    description: "Maquettes de la page d'accueil et de l'index des réalisations.",
  },
  {
    id: 'f5',
    name: 'presentation-nordis-q1.pptx',
    projectId: 'p3',
    kind: 'presentation',
    size: 15_200_000,
    ownerId: 'm3',
    updatedAt: hoursAgo(30),
    description: 'Présentation des territoires visuels de la campagne.',
  },
  {
    id: 'f6',
    name: 'packaging-final-bat.pdf',
    projectId: 'p4',
    kind: 'document',
    size: 6_800_000,
    ownerId: 'm2',
    updatedAt: hoursAgo(120),
    description: 'Bons à tirer validés par l’imprimeur.',
  },
  {
    id: 'f7',
    name: 'charte-editoriale-v1.pdf',
    projectId: 'p5',
    kind: 'document',
    size: 2_300_000,
    ownerId: 'm5',
    updatedAt: hoursAgo(50),
    description: 'Première version de la charte éditoriale, en attente de relecture.',
  },
  {
    id: 'f8',
    name: 'reel-verne-preview.mp4',
    projectId: 'p6',
    kind: 'autre',
    size: 48_500_000,
    ownerId: 'm4',
    updatedAt: hoursAgo(26),
    description: 'Prévisualisation du montage, version 48 secondes.',
  },
  {
    id: 'f9',
    name: 'assets-photos-lumiere.zip',
    projectId: 'p1',
    kind: 'archive',
    size: 124_000_000,
    ownerId: 'm2',
    updatedAt: hoursAgo(90),
    description: 'Sélection de photographies retouchées pour les supports print.',
  },
  {
    id: 'f10',
    name: 'brief-client-verne.docx',
    projectId: 'p2',
    kind: 'document',
    size: 1_100_000,
    ownerId: 'm3',
    updatedAt: hoursAgo(100),
    description: 'Compte rendu de la réunion de cadrage avec l’atelier.',
  },
];

const comments: Comment[] = [
  {
    id: 'cm1',
    targetType: 'project',
    targetId: 'p1',
    authorId: 'm3',
    body:
      'La piste 2 du logotype est la plus lisible en petit format. Je valide pour les déclinaisons.',
    createdAt: hoursAgo(1.4),
  },
  {
    id: 'cm2',
    targetType: 'project',
    targetId: 'p1',
    authorId: 'm1',
    body:
      'Merci Sofia. Je pousse les trois variantes (positif, négatif, monochrome) avant vendredi.',
    createdAt: hoursAgo(0.8),
  },
  {
    id: 'cm3',
    targetType: 'file',
    targetId: 'f1',
    authorId: 'm3',
    body: 'Validé côté client, on peut enchaîner sur les maquettes.',
    createdAt: hoursAgo(20),
  },
  {
    id: 'cm4',
    targetType: 'project',
    targetId: 'p3',
    authorId: 'm3',
    body:
      'Le brief est prêt : positionnement « clarté opérationnelle », trois territoires visuels à explorer.',
    createdAt: hoursAgo(48),
  },
  {
    id: 'cm5',
    targetType: 'file',
    targetId: 'f5',
    authorId: 'm4',
    body: 'J’ajoute les planches motion dans la version 2 de la présentation.',
    createdAt: hoursAgo(30),
  },
  {
    id: 'cm6',
    targetType: 'project',
    targetId: 'p6',
    authorId: 'm4',
    body: 'Repère musical : tempo 92 BPM, ambiance feutrée. À valider avec Julien.',
    createdAt: hoursAgo(26),
  },
  {
    id: 'cm7',
    targetType: 'file',
    targetId: 'f7',
    authorId: 'm5',
    body: 'Première version du guide de ton, il manque la partie réseaux sociaux.',
    createdAt: hoursAgo(50),
  },
  {
    id: 'cm8',
    targetType: 'project',
    targetId: 'p2',
    authorId: 'm2',
    body:
      'Les maquettes accueil et projet sont prêtes, je passe aux pages intérieures.',
    createdAt: hoursAgo(28),
  },
];

const activitySeed: Array<[number, string, ActivityKind, string]> = [
  [0.4, 'm2', 'file', 'a déposé « moodboard-couleurs.png » sur la refonte Maison Lumière'],
  [1.4, 'm3', 'comment', 'a commenté la fiche « Refonte identité — Maison Lumière »'],
  [3, 'm5', 'task', 'a terminé la tâche « Relecture des contenus »'],
  [5.5, 'm1', 'task', 'a démarré la tâche « Déclinaison du logotype »'],
  [26, 'm4', 'file', 'a importé « reel-verne-preview.mp4 » dans Motion reel'],
  [28, 'm2', 'task', 'a mis à jour la tâche « Maquettes pages intérieures »'],
  [31, 'm3', 'project', 'a clôturé le projet Café Boréal'],
  [34, 'm1', 'project', 'a créé le projet « Charte éditoriale — Maison Lumière »'],
  [49, 'm5', 'comment', 'a commenté la charte éditoriale'],
  [52, 'm2', 'file', 'a importé « maquette-accueil-verne.fig »'],
  [55, 'm4', 'task', 'a été assigné à la tâche « Storyboard campagne »'],
  [58, 'm3', 'project', 'a préparé le brief du projet « Campagne Nordis Q1 »'],
  [73, 'm1', 'file', 'a partagé « identite-maison-lumiere-v3.pdf »'],
  [76, 'm3', 'task', 'a terminé la tâche « Brief créatif Nordis »'],
  [80, 'm2', 'comment', 'a laissé un retour sur le packaging Café Boréal'],
  [84, 'm5', 'task', 'a démarré la tâche « Plan éditorial janvier »'],
  [97, 'm4', 'task', 'a préparé le montage de la version courte'],
  [101, 'm1', 'project', 'a validé la direction artistique de Maison Lumière'],
  [104, 'm2', 'file', 'a déposé une nouvelle version du moodboard couleur'],
  [121, 'm4', 'task', 'a terminé la tâche « BAT impression »'],
  [125, 'm3', 'project', 'a clôturé le projet « Packaging Café Boréal »'],
  [128, 'm2', 'task', 'a terminé la tâche « Déclinaisons packaging »'],
  [132, 'm5', 'comment', 'a commenté le guide de ton'],
  [145, 'm1', 'task', 'a créé la tâche « Présentation client finale »'],
  [148, 'm2', 'task', 'a démarré la tâche « Moodboard direction artistique »'],
  [152, 'm3', 'task', 'a planifié la revue client de vendredi'],
  [156, 'm1', 'project', 'a créé le projet « Site vitrine — Atelier Verne »'],
];

const activity = activitySeed
  .map(([hours, memberId, kind, text]) => ({
    id: `act_${hours}_${memberId}`,
    memberId,
    kind,
    text,
    createdAt: hoursAgo(hours),
  }))
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export function createSeedData(): AppData {
  return {
    accounts: [
      {
        id: 'acc_camille',
        memberId: 'm1',
        email: 'camille@designcollab.app',
        password: 'designcollab',
      },
    ],
    members,
    projects,
    tasks,
    files,
    comments,
    activity,
    preferences: {
      density: 'confort',
      notifications: true,
    },
    templates: [],
  };
}

export const DEMO_CREDENTIALS = {
  email: 'camille@designcollab.app',
  password: 'designcollab',
};
