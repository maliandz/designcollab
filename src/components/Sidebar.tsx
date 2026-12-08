import type { LucideIcon } from 'lucide-react';
import {
  Asterisk,
  BarChart3,
  CalendarRange,
  FolderKanban,
  FolderOpen,
  LayoutGrid,
  ListChecks,
  Rocket,
  Send,
  Settings,
  Star,
} from 'lucide-react';
import { useApp } from '../store';
import type { ToolId, View } from '../types';

interface NavItem {
  tool: ToolId;
  view: View;
  label: string;
  icon: LucideIcon;
}

const ITEMS: NavItem[] = [
  { tool: 'dashboard', view: { name: 'dashboard' }, label: 'Tableau de bord', icon: LayoutGrid },
  { tool: 'projects', view: { name: 'projects' }, label: 'Projets', icon: FolderKanban },
  { tool: 'tasks', view: { name: 'tasks' }, label: 'Tâches', icon: ListChecks },
  { tool: 'files', view: { name: 'files' }, label: 'Fichiers', icon: FolderOpen },
  { tool: 'reports', view: { name: 'reports' }, label: 'Rapports', icon: BarChart3 },
  { tool: 'timeline', view: { name: 'timeline' }, label: 'Timeline', icon: CalendarRange },
  { tool: 'report-send', view: { name: 'report-send' }, label: 'Envoi de rapports', icon: Send },
  { tool: 'rating', view: { name: 'rating' }, label: 'Notation équipe', icon: Star },
  { tool: 'entrepreneurs', view: { name: 'entrepreneurs' }, label: 'Entrepreneurs', icon: Rocket },
];

export function Sidebar({
  active,
  navigate,
  open,
}: {
  active: string;
  navigate: (view: View) => void;
  open: boolean;
}) {
  const { data, saveState, roleLabel, roleDef } = useApp();
  const openTasks = data.tasks.filter((task) => task.status !== 'termine').length;
  const items = ITEMS.filter((item) => roleDef.tools.includes(item.tool));
  const syncLabel =
    saveState === 'saving'
      ? 'Synchronisation…'
      : saveState === 'error'
        ? 'Synchronisation interrompue'
        : 'Données synchronisées';

  return (
    <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Navigation principale">
      <div className="sidebar-head">
        <span className="brand-mark">
          <Asterisk size={17} strokeWidth={2.2} />
        </span>
        <div className="brand-text">
          <span className="brand-name">DesignCollab</span>
          <span className="brand-sub">Espace d’entreprise</span>
        </div>
      </div>

      <div className="sidebar-role">
        <span className="sidebar-role-label">Connecté comme</span>
        <span className="sidebar-role-value">{roleLabel}</span>
      </div>

      <div className="sidebar-scroll">
        <div className="nav-label">Espace de travail</div>
        <nav className="nav-group" aria-label="Espace de travail">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.view.name;
            return (
              <button
                key={item.tool}
                type="button"
                className={`nav-item${isActive ? ' active' : ''}`}
                data-label={item.label}
                title={item.label}
                aria-label={item.label}
                onClick={() => navigate(item.view)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="nav-icon">
                  <Icon size={17} strokeWidth={1.7} />
                </span>
                <span className="nav-text">{item.label}</span>
                {item.tool === 'tasks' && openTasks > 0 && (
                  <span className="nav-badge">{openTasks}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-foot">
        <button
          type="button"
          className={`nav-item${active === 'settings' ? ' active' : ''}`}
          data-label="Paramètres"
          title="Paramètres"
          aria-label="Paramètres"
          onClick={() => navigate({ name: 'settings' })}
          aria-current={active === 'settings' ? 'page' : undefined}
        >
          <span className="nav-icon">
            <Settings size={17} strokeWidth={1.7} />
          </span>
          <span className="nav-text">Paramètres</span>
        </button>
        <span
          className={`local-dot sync-${saveState}`}
          role="status"
          aria-label={`${syncLabel} · ${roleLabel}`}
          title={`${syncLabel} · ${roleLabel}`}
        />
      </div>
    </aside>
  );
}
