import { useEffect, useRef, useState } from 'react';
import {
  Asterisk,
  Bell,
  Search,
  CalendarDays,
  ChevronDown,
  FileUp,
  FolderKanban,
  ListPlus,
  Menu,
  Plus,
} from 'lucide-react';
import { formatDateShort, relativeTime } from '../lib';
import { useApp } from '../store';
import type { CreateKind } from '../types';
import { Avatar } from './ui';

export function Header({
  onToggleSidebar,
  onCreate,
  onOpenSettings,
  onOpenDashboard,
  onOpenSearch,
}: {
  onToggleSidebar: () => void;
  onCreate: (kind: CreateKind) => void;
  onOpenSettings: () => void;
  onOpenDashboard: () => void;
  onOpenSearch: () => void;
}) {
  const { data, me } = useApp();
  const [openMenu, setOpenMenu] = useState<'notif' | 'create' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [lastSeen, setLastSeen] = useState<string>(() => {
    try {
      const stored = window.localStorage.getItem('dc:lastSeenActivity');
      if (stored) return stored;
    } catch {
      // ignore
    }
    return new Date().toISOString();
  });

  const unreadCount = data.activity.filter(
    (entry) => entry.createdAt > lastSeen,
  ).length;

  useEffect(() => {
    try {
      window.localStorage.setItem('dc:lastSeenActivity', lastSeen);
    } catch {
      // ignore
    }
  }, [lastSeen]);

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const recent = data.activity.slice(0, 4);

  function pick(kind: CreateKind) {
    setOpenMenu(null);
    onCreate(kind);
  }

  return (
    <header className="topbar">
      <button
        type="button"
        className="mobile-menu"
        onClick={onToggleSidebar}
        aria-label="Ouvrir la navigation"
      >
        <Menu size={20} />
      </button>

      <div className="brand">
        <span className="brand-mark">
          <Asterisk size={20} strokeWidth={2.4} />
        </span>
        <div className="brand-text">
          <span className="brand-name">DesignCollab</span>
          <span className="brand-sub">Édition Bureau</span>
        </div>
      </div>

      <div className="date-pill">
        <CalendarDays size={15} />
        <span className="date-pill-label">Aujourd’hui</span>
        <span className="date-pill-date">
          {formatDateShort(new Date().toISOString())}
        </span>
      </div>

      <div className="topbar-actions" ref={menuRef}>
        <button
          type="button"
          className="icon-btn"
          aria-label="Rechercher (Ctrl+K)"
          onClick={onOpenSearch}
        >
          <Search size={18} />
        </button>
        <div className="menu-wrap">
          <button
            type="button"
            className="icon-btn"
            aria-label="Activités récentes"
            aria-expanded={openMenu === 'notif'}
            onClick={() => {
              const next = openMenu === 'notif' ? null : 'notif';
              setOpenMenu(next);
              if (next === 'notif') setLastSeen(new Date().toISOString());
            }}
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="notif-badge" aria-label={`${unreadCount} non lues`}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          {openMenu === 'notif' && (
            <div className="dropdown" role="menu" aria-label="Activités récentes">
              <div className="dropdown-head">
                <span className="dropdown-title">Activité récente</span>
                <button
                  type="button"
                  className="card-link"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenDashboard();
                  }}
                >
                  Tout voir
                </button>
              </div>
              <div className="menu-sep" />
              {recent.map((entry) => {
                const member = data.members.find((item) => item.id === entry.memberId);
                return (
                  <div className="notif-item" key={entry.id}>
                    <Avatar member={member} size={30} />
                    <div>
                      <div className="notif-text">
                        <strong>{member?.name ?? 'Un membre'}</strong> {entry.text}
                      </div>
                      <div className="notif-time">{relativeTime(entry.createdAt)}</div>
                    </div>
                  </div>
                );
              })}
              {recent.length === 0 && (
                <div className="notif-time" style={{ padding: '10px' }}>
                  Aucune activité pour le moment.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="menu-wrap">
          <button
            type="button"
            className="btn btn-primary"
            aria-expanded={openMenu === 'create'}
            onClick={() => setOpenMenu(openMenu === 'create' ? null : 'create')}
          >
            <Plus size={16} />
            <span className="btn-label">Nouveau</span>
            <ChevronDown size={14} />
          </button>
          {openMenu === 'create' && (
            <div className="dropdown compact" role="menu" aria-label="Créer">
              <div className="dropdown-head">
                <span className="dropdown-title">Créer</span>
              </div>
              <div className="menu-sep" />
              <button type="button" className="menu-item" onClick={() => pick('project')}>
                <FolderKanban size={17} />
                <span className="menu-item-text">
                  <span className="menu-item-label">Projet</span>
                  <span className="menu-item-hint">Un nouvel espace de travail</span>
                </span>
              </button>
              <button type="button" className="menu-item" onClick={() => pick('task')}>
                <ListPlus size={17} />
                <span className="menu-item-text">
                  <span className="menu-item-label">Tâche</span>
                  <span className="menu-item-hint">Planifier et assigner</span>
                </span>
              </button>
              <button type="button" className="menu-item" onClick={() => pick('file')}>
                <FileUp size={17} />
                <span className="menu-item-text">
                  <span className="menu-item-label">Fichier</span>
                  <span className="menu-item-hint">Ajouter un livrable</span>
                </span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="profile-chip"
          onClick={onOpenSettings}
          aria-label="Ouvrir les paramètres du compte"
        >
          <Avatar member={me} size={38} />
          <span className="profile-chip-meta">
            <span className="profile-chip-name">{me?.name ?? 'Compte'}</span>
            <span className="profile-chip-role">{me?.role ?? 'Espace de travail'}</span>
          </span>
        </button>
      </div>
    </header>
  );
}
