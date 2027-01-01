import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
  declare state: State;
  declare props: Readonly<Props>;
  declare setState: (state: Partial<State>) => void;

  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Canvas Studio] Unhandled error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleDismiss = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white dark:bg-black flex items-center justify-center p-6 font-sans">
          <div className="max-w-lg w-full bg-white dark:bg-[#070709] border border-black/[0.1] dark:border-white/[0.12] rounded-2xl p-8 shadow-2xl">
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-rose-600 dark:text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-zinc-950 dark:text-white tracking-tight">Something went wrong</h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">Canvas Studio encountered an unexpected error</p>
              </div>
            </div>

            <div className="bg-zinc-50 dark:bg-black border border-black/[0.08] dark:border-white/[0.1] rounded-xl p-4 mb-6">
              <p className="text-xs text-rose-600 dark:text-rose-400 font-mono break-all">
                {this.state.error?.message || 'Unknown error'}
              </p>
              {this.state.error?.stack && (
                <details className="mt-3">
                  <summary className="text-[11px] text-zinc-500 cursor-pointer hover:text-zinc-900 dark:hover:text-zinc-200 font-medium">
                    Stack Trace
                  </summary>
                  <pre className="mt-2 text-[10px] text-zinc-600 dark:text-zinc-500 font-mono overflow-auto max-h-40 whitespace-pre-wrap">
                    {this.state.error.stack}
                  </pre>
                </details>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={this.handleReload}
                className="flex-1 h-11 bg-zinc-950 text-white dark:bg-white dark:text-black text-sm font-semibold rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
              >
                Reload App
              </button>
              <button
                onClick={this.handleDismiss}
                className="flex-1 h-11 bg-zinc-100 dark:bg-[#121216] border border-black/[0.1] dark:border-white/[0.1] text-zinc-800 dark:text-zinc-200 text-sm font-semibold rounded-xl hover:bg-zinc-200 dark:hover:bg-[#1b1b21] transition-colors"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
