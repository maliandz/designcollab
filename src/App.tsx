import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AiImportModal } from './components/AiImportModal';
import { SearchModal } from './components/SearchModal';
import { FileModal, ProjectModal, TaskModal } from './components/CreateModals';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { TaskDetailModal } from './components/TaskDetailModal';
import { WorkspaceSkeleton } from './components/WorkspaceSkeleton';
import { useApp } from './store';
import type { CreateKind, ToolId, View } from './types';
import { AuthView } from './views/AuthView';
import { Dashboard } from './views/Dashboard';
import { EntrepreneursView } from './views/EntrepreneursView';
import { FileDetail } from './views/FileDetail';
import { FilesView } from './views/FilesView';
import { ProjectDetail } from './views/ProjectDetail';
import { PendingView } from './views/PendingView';
import { ProjectsView } from './views/ProjectsView';
import { ReportSendView } from './views/ReportSendView';
import { Reports } from './views/Reports';
import { SettingsView } from './views/SettingsView';
import { TasksView } from './views/TasksView';
import { TeamRatingView } from './views/TeamRatingView';
import { TimelineView } from './views/TimelineView';

function activeSectionFor(view: View): string {
  if (view.name === 'project') return 'projects';
  if (view.name === 'file') return 'files';
  return view.name;
}

export default function App() {
  const { data, me, status, reload, roleDef } = useApp();
  const [view, setView] = useState<View>({ name: 'dashboard' });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [createKind, setCreateKind] = useState<CreateKind | null>(null);
  const [createProjectId, setCreateProjectId] = useState<string | undefined>(undefined);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [view]);

  // A role can only open the tools it owns; a stale view falls back home.
  // Settings belongs to every role, so it is never redirected.
  useEffect(() => {
    const section = activeSectionFor(view) as ToolId;
    if (section === 'settings') return;
    if (!roleDef.tools.includes(section)) setView({ name: 'dashboard' });
  }, [view, roleDef]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (status === 'loading') {
    return <WorkspaceSkeleton />;
  }

  if (status === 'error') {
    return (
      <div className="app-loading" role="alert">
        Impossible de joindre l’espace de travail.
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void reload()}>
          Réessayer
        </button>
      </div>
    );
  }

  if (status === 'pending') {
    return <PendingView />;
  }

  if (status === 'signed-out' || !me) {
    return <AuthView />;
  }


  function navigate(next: View) {
    setView(next);
    setDrawerOpen(false);
  }

  function closeCreate() {
    setCreateKind(null);
    setCreateProjectId(undefined);
  }

  function startCreate(kind: CreateKind) {
    setCreateProjectId(view.name === 'project' ? view.id : undefined);
    setCreateKind(kind);
  }

  return (
    <div className={`app density-${data.preferences.density}`}>
      <Header
        onToggleSidebar={() => setDrawerOpen((open) => !open)}
        onCreate={startCreate}
        onOpenSettings={() => navigate({ name: 'settings' })}
        onOpenDashboard={() => navigate({ name: 'dashboard' })}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <div className="app-body">
        <Sidebar
          active={activeSectionFor(view)}
          navigate={navigate}
          open={drawerOpen}
        />
        {drawerOpen && (
          <div
            className="drawer-backdrop"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
        )}

        <div className="main">
          <div className="content" ref={scrollRef}>
            <div className="content-inner">
            {view.name === 'dashboard' && (
              <Dashboard
                navigate={navigate}
                onCreate={startCreate}
                onOpenTask={setOpenTaskId}
              />
            )}
            {view.name === 'projects' && (
              <ProjectsView navigate={navigate} onCreate={() => startCreate('project')} />
            )}
            {view.name === 'project' && (
              <ProjectDetail
                projectId={view.id}
                navigate={navigate}
                onCreate={startCreate}
                onOpenTask={setOpenTaskId}
              />
            )}
            {view.name === 'tasks' && (
              <TasksView
                onCreate={() => startCreate('task')}
                onOpenTask={setOpenTaskId}
              />
            )}
            {view.name === 'files' && (
              <FilesView navigate={navigate} onCreate={() => startCreate('file')} />
            )}
            {view.name === 'file' && (
              <FileDetail fileId={view.id} navigate={navigate} />
            )}
            {view.name === 'reports' && <Reports />}
            {view.name === 'rating' && <TeamRatingView />}
            {view.name === 'report-send' && <ReportSendView />}
            {view.name === 'timeline' && <TimelineView navigate={navigate} />}
            {view.name === 'entrepreneurs' && <EntrepreneursView />}
              {view.name === 'settings' && <SettingsView />}
            </div>
          </div>
        </div>
      </div>

      {createKind === 'project' && (
        <ProjectModal
          onClose={closeCreate}
          onCreated={(id) => {
            closeCreate();
            navigate({ name: 'project', id });
          }}
        />
      )}
      {createKind === 'task' && (
        <TaskModal defaultProjectId={createProjectId} onClose={closeCreate} />
      )}
      {createKind === 'file' && (
        <FileModal
          defaultProjectId={createProjectId}
          onClose={closeCreate}
          onCreated={(id) => {
            closeCreate();
            navigate({ name: 'file', id });
          }}
        />
      )}
      {['directeur', 'responsable_hub', 'chef_projet'].includes(roleDef.id) && (
      <button
        type="button"
        className="ai-fab"
        data-label="Assistant IA"
        aria-label="Assistant IA : créer des tâches depuis des documents"
        aria-haspopup="dialog"
        onClick={() => setAiOpen(true)}
      >
        <Sparkles size={23} strokeWidth={1.9} />
      </button>
      )}

      {searchOpen && (
        <SearchModal
          onClose={() => setSearchOpen(false)}
          navigate={navigate}
          onOpenTask={setOpenTaskId}
        />
      )}
      {aiOpen && (
        <AiImportModal
          onClose={() => setAiOpen(false)}
          onCreated={() => {
            setAiOpen(false);
            navigate({ name: 'tasks' });
          }}
        />
      )}
      {openTaskId && (
        <TaskDetailModal
          taskId={openTaskId}
          onClose={() => setOpenTaskId(null)}
          onOpenProject={(projectId) => {
            setOpenTaskId(null);
            navigate({ name: 'project', id: projectId });
          }}
        />
      )}
    </div>
  );
}
