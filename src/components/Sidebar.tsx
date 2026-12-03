import type { LucideIcon } from 'lucide-react';
import {
  Asterisk,
  BarChart3,
  FolderKanban,
  FolderOpen,
  LayoutGrid,
  ListChecks,
  Settings,
  Users,
} from 'lucide-react';
import { useApp } from '../store';
import type { View } from '../types';

interface NavItem {
  view: View;
  label: string;
  icon: LucideIcon;
}

const MAIN_ITEMS: NavItem[] = [
  { view: { name: 'dashboard' }, label: 'Tableau de bord', icon: LayoutGrid },
  { view: { name: 'projects' }, label: 'Projets', icon: FolderKanban },
  { view: { name: 'tasks' }, label: 'Tâches', icon: ListChecks },
  { view: { name: 'files' }, label: 'Fichiers', icon: FolderOpen },
  { view: { name: 'clients' }, label: 'Clients', icon: Users },
  { view: { name: 'reports' }, label: 'Rapports', icon: BarChart3 },
];

const SETTINGS_ITEM: NavItem = {
  view: { name: 'settings' },
  label: 'Paramètres',
  icon: Settings,
};

export function Sidebar({
  active,
  navigate,
  open,
}: {
  active: string;
  navigate: (view: View) => void;
  open: boolean;
}) {
  const { data, saveState, roleLabel } = useApp();
  const openTasks = data.tasks.filter((task) => task.status !== 'termine').length;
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
          <Asterisk size={18} strokeWidth={2.4} />
        </span>
        <div className="brand-text">
          <span className="brand-name">DesignCollab</span>
          <span className="brand-sub">Édition Bureau</span>
        </div>
      </div>

      <div className="sidebar-scroll">
        <div className="nav-label">Espace de travail</div>
        <nav className="nav-group" aria-label="Espace de travail">
          {MAIN_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.view.name;
            return (
              <button
                key={item.view.name}
                type="button"
                className={`nav-item${isActive ? ' active' : ''}`}
                data-label={item.label}
                title={item.label}
                aria-label={item.label}
                onClick={() => navigate(item.view)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="nav-icon">
                  <Icon size={19} strokeWidth={1.8} />
                </span>
                <span className="nav-text">{item.label}</span>
                {item.view.name === 'tasks' && openTasks > 0 && (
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
          data-label={SETTINGS_ITEM.label}
          title={SETTINGS_ITEM.label}
          aria-label={SETTINGS_ITEM.label}
          onClick={() => navigate(SETTINGS_ITEM.view)}
          aria-current={active === 'settings' ? 'page' : undefined}
        >
          <span className="nav-icon">
            <Settings size={19} strokeWidth={1.8} />
          </span>
          <span className="nav-text">{SETTINGS_ITEM.label}</span>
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
