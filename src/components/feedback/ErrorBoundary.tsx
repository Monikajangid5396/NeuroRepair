import React, { useEffect, useState } from 'react';
import { AlertTriangle, WifiOff, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Primitives';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode; scope?: string },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Never expose raw stack traces to end users
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    // In production, route sanitized error metadata to Sentry/OpenTelemetry
    console.error(`[NeuroRepair ErrorBoundary:${this.props.scope ?? 'global'}]`, error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[320px] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[12px] nr-panel p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--nr-danger-subtle)] text-[var(--nr-danger)] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[var(--nr-fg)]">
              Something went wrong{this.props.scope ? ` in ${this.props.scope}` : ''}
            </h2>
            <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">{this.state.message}</p>
            <div className="pt-2 flex justify-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => this.setState({ hasError: false, message: '' })}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry view
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export function OfflineBanner({ message }: { message: string }) {
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="alert"
      className="flex items-center justify-center gap-2 bg-[var(--nr-warning-subtle)] border-b border-amber-500/30 px-4 py-1.5 text-xs font-medium text-[var(--nr-warning)]"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
