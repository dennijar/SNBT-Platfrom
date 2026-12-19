import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { captureException } from '../lib/monitoring';

interface State { hasError: boolean }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    captureException({ error, info });
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-50 p-6 text-center dark:bg-slate-950">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Halaman tidak dapat ditampilkan</h1>
          <p className="max-w-md text-slate-600 dark:text-slate-400">Terjadi kesalahan render. Muat ulang halaman atau coba lagi nanti.</p>
          <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-primary px-6 py-3 font-bold text-white">Muat Ulang</button>
        </main>
      );
    }
    return this.props.children;
  }
}
