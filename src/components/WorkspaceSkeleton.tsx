// Shown while the workspace bootstrap is in flight: the shell's own layout,
// drawn with shimmering placeholders instead of a centred spinner.
export function WorkspaceSkeleton() {
  return (
    <div className="app app-skeleton" role="status" aria-busy="true" aria-live="polite">
      <div className="sk-topbar" aria-hidden="true">
        <span className="sk sk-mark" />
        <span className="sk sk-line sk-w-brand" />
        <span className="sk-spacer" />
        <span className="sk sk-pill" />
        <span className="sk sk-pill sk-pill-wide" />
        <span className="sk sk-avatar" />
      </div>

      <div className="app-body">
        <div className="sk-sidebar" aria-hidden="true">
          <span className="sk sk-mark sk-mark-side" />
          <div className="sk-nav-group">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <span key={index} className="sk sk-nav" />
            ))}
          </div>
          <span className="sk sk-nav sk-nav-foot" />
        </div>

        <div className="main">
          <div className="content">
            <div className="content-inner sk-content" aria-hidden="true">
              <div className="sk-head">
                <span className="sk sk-title" />
                <span className="sk sk-sub" />
              </div>

              <div className="sk-metrics">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="sk-metric">
                    <span className="sk sk-icon" />
                    <div className="sk-metric-lines">
                      <span className="sk sk-number" />
                      <span className="sk sk-label" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="card sk-card">
                <div className="sk-card-head">
                  <span className="sk sk-line sk-w-card" />
                  <span className="sk sk-pill" />
                </div>
                {[0, 1, 2, 3, 4].map((index) => (
                  <div key={index} className="sk-row">
                    <span className="sk sk-line" style={{ width: '38%' }} />
                    <span className="sk sk-chip" />
                    <span className="sk sk-line" style={{ width: '16%' }} />
                    <span className="sk sk-line" style={{ width: '10%' }} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <span className="sk-status">Chargement de l’espace de travail…</span>
    </div>
  );
}
