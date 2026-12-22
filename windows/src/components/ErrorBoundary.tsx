import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ResaleAI UI ErrorBoundary caught:', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="ambient-canvas flex h-full w-full items-center justify-center p-6">
          <div className="glass-modal max-w-[440px] p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
              <AlertTriangle size={22} />
            </div>
            <h1 className="text-[18px] font-semibold text-slate-900 dark:text-slate-100">
              Unexpected UI Error
            </h1>
            <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-300">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[#0d85a3] px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90"
            >
              <RotateCcw size={14} />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
