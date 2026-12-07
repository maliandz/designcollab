// Shared between the deployed Worker and the desktop build, so both turn
// documents into the same projects and tasks with one prompt.

const AI_MAX_CHARS = 24000;
const AI_DEFAULT_BASE = 'https://api.z.ai/api/paas/v4';
const AI_DEFAULT_MODEL = 'glm-4.5-flash';

const AI_SYSTEM_PROMPT = `Tu es l'assistant de planification d'un studio de création.
À partir de documents (présentation, document Word, classeur Excel) et d'une consigne, tu proposes des projets et des tâches.
Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, de cette forme :
{"projects":[{"name":"...","description":"...","deadline":"AAAA-MM-JJ ou null"}],"tasks":[{"title":"...","description":"...","project":"nom du projet","assignee":"nom du membre ou null","dueDate":"AAAA-MM-JJ ou null","priority":"haute|moyenne|basse"}]}
Règles :
- Chaque demande d'un collaborateur ou d'un client décrite dans les documents devient un projet, avec les tâches nécessaires pour la traiter.
- Rattaché chaque tâche à un projet existant ou à un projet que tu proposes.
- N'assigne une tâche qu'à un membre figurant dans l'équipe fournie ; sinon mets null.
- Les dates sont au format AAAA-MM-JJ, jamais dans le passé et jamais à plus de 180 jours.
- Un intitulé de tâche est une action concrète, courte (moins de 90 caractères).
- Pas de doublons, 12 projets et 40 tâches au maximum.`;

function clipText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function isoDate(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

/**
 * Calls the planning model and normalises its answer.
 * Returns { status, payload } so the caller can answer with JSON either way.
 */
export async function planDocuments(env, body) {
  const key = String(env.ZAI_API_KEY ?? '').trim();
  if (!key) {
    return {
      status: 503,
      payload: {
        error: env.DESKTOP
          ? 'Assistant IA non configuré : définissez la variable ZAI_API_KEY pour l’application.'
          : 'Assistant IA non configuré : ajoutez ZAI_API_KEY dans les secrets du site.',
      },
    };
  }

  const documents = Array.isArray(body?.documents) ? body.documents.slice(0, 6) : [];
  const instruction = clipText(body?.instruction, 1000);
  const today = isoDate(body?.today) ?? new Date().toISOString().slice(0, 10);
  const members = Array.isArray(body?.members) ? body.members.slice(0, 40) : [];
  const existingProjects = Array.isArray(body?.projects) ? body.projects.slice(0, 60) : [];

  let budget = AI_MAX_CHARS;
  const blocks = [];
  for (const document of documents) {
    if (budget <= 0) break;
    const text = clipText(document?.text, budget);
    if (!text) continue;
    budget -= text.length;
    blocks.push(`### ${clipText(document?.name, 120) || 'Document'}\n${text}`);
  }
  if (blocks.length === 0) {
    return { status: 400, payload: { error: 'Les documents ne contiennent pas de texte exploitable.' } };
  }

  const roster =
    members
      .map((member) => {
        const name = clipText(member?.name, 80);
        if (!name) return null;
        const role = clipText(member?.role, 60);
        return `- ${name}${role ? ` (${role})` : ''}`;
      })
      .filter(Boolean)
      .join('\n') || '- (aucun membre pour le moment)';

  const projectList =
    existingProjects
      .map((name) => clipText(name, 120))
      .filter(Boolean)
      .map((name) => `- ${name}`)
      .join('\n') || '- (aucun projet existant)';

  const userPrompt = [
    `Date du jour : ${today}.`,
    `Équipe :\n${roster}`,
    `Projets existants :\n${projectList}`,
    instruction ? `Consigne du studio : ${instruction}` : 'Aucune consigne supplémentaire.',
    'Documents :',
    blocks.join('\n\n'),
  ].join('\n\n');

  const base = (String(env.ZAI_API_BASE ?? '').trim() || AI_DEFAULT_BASE).replace(/\/+$/, '');
  const model = String(env.ZAI_MODEL ?? AI_DEFAULT_MODEL).trim() || AI_DEFAULT_MODEL;

  let response;
  try {
    response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 2048,
        response_format: { type: 'json_object' },
        thinking: { type: 'disabled' },
        messages: [
          { role: 'system', content: AI_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch (error) {
    console.error('AI request failed', error);
    return { status: 502, payload: { error: 'L’assistant est injoignable pour le moment.' } };
  }

  if (!response.ok) {
    console.error('AI provider error', response.status, await response.text().catch(() => ''));
    return { status: 502, payload: { error: 'Le fournisseur IA a refusé la demande.' } };
  }

  const payload = await response.json().catch(() => null);
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    return { status: 502, payload: { error: 'Réponse IA illisible.' } };
  }

  const stripped = content.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  let plan;
  try {
    plan = JSON.parse(stripped);
  } catch {
    return { status: 502, payload: { error: 'Réponse IA illisible.' } };
  }

  const priorities = new Set(['haute', 'moyenne', 'basse']);
  const projects = (Array.isArray(plan?.projects) ? plan.projects : [])
    .slice(0, 12)
    .map((project) => ({
      name: clipText(project?.name, 120),
      description: clipText(project?.description, 600),
      deadline: isoDate(project?.deadline),
    }))
    .filter((project) => project.name);

  const tasks = (Array.isArray(plan?.tasks) ? plan.tasks : [])
    .slice(0, 40)
    .map((task) => ({
      title: clipText(task?.title, 160),
      description: clipText(task?.description, 600),
      project: clipText(task?.project, 120) || null,
      assignee: clipText(task?.assignee, 120) || null,
      dueDate: isoDate(task?.dueDate),
      priority: priorities.has(task?.priority) ? task.priority : 'moyenne',
    }))
    .filter((task) => task.title);

  return { status: 200, payload: { model, projects, tasks } };
}
