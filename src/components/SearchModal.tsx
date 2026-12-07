import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, FolderKanban, ListChecks, MessageSquare, Search, X } from 'lucide-react';
import { useApp } from '../store';
import type { View } from '../types';
import { Modal } from './Modal';

interface SearchModalProps {
  onClose: () => void;
  navigate: (view: View) => void;
  onOpenTask: (taskId: string) => void;
}

type ResultKind = 'project' | 'task' | 'file' | 'comment';

interface Result {
  kind: ResultKind;
  id: string;
  title: string;
  subtitle: string;
}

const KIND_LABEL: Record<ResultKind, string> = {
  project: 'Projets',
  task: 'Tâches',
  file: 'Fichiers',
  comment: 'Commentaires',
};

const KIND_ICON: Record<ResultKind, typeof Search> = {
  project: FolderKanban,
  task: ListChecks,
  file: FileText,
  comment: MessageSquare,
};

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function SearchModal({ onClose, navigate, onOpenTask }: SearchModalProps) {
  const { data } = useApp();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo<Result[]>(() => {
    const needle = normalize(query);
    if (needle.length < 2) return [];
    const out: Result[] = [];

    for (const project of data.projects) {
      const haystack = normalize(`${project.name} ${project.description}`);
      if (haystack.includes(needle)) {
        out.push({
          kind: 'project',
          id: project.id,
          title: project.name,
          subtitle: project.description || 'Projet',
        });
      }
    }

    for (const task of data.tasks) {
      const project = data.projects.find((item) => item.id === task.projectId);
      const haystack = normalize(`${task.title} ${task.description}`);
      if (haystack.includes(needle)) {
        out.push({
          kind: 'task',
          id: task.id,
          title: task.title,
          subtitle: `${project?.name ?? 'Projet'} · ${task.status}`,
        });
      }
    }

    for (const file of data.files) {
      const haystack = normalize(`${file.name} ${file.description}`);
      if (haystack.includes(needle)) {
        const project = data.projects.find((item) => item.id === file.projectId);
        out.push({
          kind: 'file',
          id: file.id,
          title: file.name,
          subtitle: project?.name ?? 'Fichier',
        });
      }
    }

    for (const comment of data.comments) {
      if (!normalize(comment.body).includes(needle)) continue;
      const target =
        comment.targetType === 'project'
          ? data.projects.find((item) => item.id === comment.targetId)
          : comment.targetType === 'task'
            ? data.tasks.find((item) => item.id === comment.targetId)
            : data.files.find((item) => item.id === comment.targetId);
      const targetName =
        (target as { name?: string; title?: string } | undefined)?.name ??
        (target as { name?: string; title?: string } | undefined)?.title ??
        'un élément';
      out.push({
        kind: 'comment',
        id: comment.id,
        title: comment.body.slice(0, 80),
        subtitle: target ? `Sur ${targetName}` : 'Commentaire',
      });
    }

    return out.slice(0, 40);
  }, [query, data]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function open(result: Result) {
    switch (result.kind) {
      case 'project':
        navigate({ name: 'project', id: result.id });
        break;
      case 'task':
        navigate({ name: 'tasks' });
        onOpenTask(result.id);
        break;
      case 'file':
        navigate({ name: 'file', id: result.id });
        break;
      case 'comment': {
        const comment = data.comments.find((item) => item.id === result.id);
        if (!comment) break;
        if (comment.targetType === 'project') navigate({ name: 'project', id: comment.targetId });
        else if (comment.targetType === 'file') navigate({ name: 'file', id: comment.targetId });
        else {
          navigate({ name: 'tasks' });
          onOpenTask(comment.targetId);
        }
        break;
      }
    }
    onClose();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(results.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault();
      open(results[activeIndex]);
    }
  }

  // Group results by kind, preserving overall order.
  const grouped = useMemo(() => {
    const groups: { kind: ResultKind; items: Result[] }[] = [];
    const seen = new Set<ResultKind>();
    for (const result of results) {
      if (!seen.has(result.kind)) {
        seen.add(result.kind);
        groups.push({ kind: result.kind, items: [] });
      }
      groups[groups.length - 1].items.push(result);
    }
    return groups;
  }, [results]);

  let flatIndex = -1;

  return (
    <Modal title="Recherche" subtitle="Projets, tâches, fichiers et commentaires." onClose={onClose} wide>
      <div className="field" style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} />
          <input
            ref={inputRef}
            className="input"
            style={{ paddingLeft: 34 }}
            placeholder="Tapez au moins 2 caractères…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Recherche"
          />
          {query && (
            <button
              type="button"
              className="icon-btn small"
              style={{ position: 'absolute', right: 6, top: 6 }}
              aria-label="Effacer"
              onClick={() => setQuery('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {query.trim().length < 2 && (
        <p className="ai-empty">Saisissez au moins 2 caractères pour lancer la recherche.</p>
      )}

      {query.trim().length >= 2 && results.length === 0 && (
        <p className="ai-empty">Aucun résultat pour « {query} ».</p>
      )}

      {grouped.map((group) => {
        const Icon = KIND_ICON[group.kind];
        return (
          <div className="ai-group" key={group.kind}>
            <div className="ai-group-head">
              <span className="ai-group-title">
                <Icon size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {KIND_LABEL[group.kind]} ({group.items.length})
              </span>
            </div>
            {group.items.map((result) => {
              flatIndex += 1;
              const index = flatIndex;
              const isActive = index === activeIndex;
              return (
                <button
                  type="button"
                  key={`${result.kind}-${result.id}`}
                  className={`ai-row${isActive ? ' active' : ''}`}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    background: isActive ? 'var(--surface-2, #f2f2ee)' : 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  onClick={() => open(result)}
                  onMouseEnter={() => setActiveIndex(index)}
                >
                  <div className="ai-row-main">
                    <span className="ai-row-title">{result.title}</span>
                    <span className="ai-row-meta">{result.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        );
      })}

      {results.length > 0 && (
        <p className="ai-empty" style={{ marginTop: 8 }}>
          ↑↓ naviguer · Entrée ouvrir · Échap fermer
        </p>
      )}
    </Modal>
  );
}
