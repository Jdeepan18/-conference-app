import React from 'react';

interface State {
  failed: boolean;
}

/** Last line of defence: a friendly screen instead of a blank page, with a way to clear saved data. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('App error', error);
  }

  private reset = () => {
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith('ph26_'))
        .forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // storage unavailable: a plain reload is the best we can do
    }
    window.location.reload();
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center', fontFamily: 'var(--font-sans)' }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>Something went wrong</h1>
        <p style={{ margin: 0, maxWidth: 360, color: 'var(--color-text-secondary)' }}>
          Reloading usually fixes it. If it keeps happening, reset the saved data on this device. Your contacts on this device will be cleared.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="tactile-btn btn-primary" style={{ borderRadius: 999 }} onClick={() => window.location.reload()}>Reload</button>
          <button type="button" className="tactile-btn btn-outline" style={{ borderRadius: 999 }} onClick={this.reset}>Reset saved data</button>
        </div>
      </div>
    );
  }
}
