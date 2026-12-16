import { Component } from 'react';
import { Button } from './ui';

/** Keeps a page that fails to render (or a page file replaced by a new release) from blanking the whole dashboard. */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  componentDidCatch(error) { console.error('[page]', error); }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6">
        <div className="max-w-sm text-center">
          <p className="font-semibold text-ink">This page ran into a problem</p>
          <p className="mt-1 text-sm text-ink-3">Reload to try again. If it keeps happening, raise a ticket from Support.</p>
          <div className="mt-4"><Button onClick={() => window.location.reload()}>Reload</Button></div>
        </div>
      </div>
    );
  }
}
