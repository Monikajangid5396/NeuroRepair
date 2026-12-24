import { Link } from 'react-router-dom';
import { ShieldAlert, Clock, ServerCrash, Compass, Home, LogIn } from 'lucide-react';
import { BrandMark } from '../layout/BrandMark';
import { Button } from '../ui/Primitives';

function StatusFrame({
  icon: Icon,
  code,
  title,
  description,
  primaryAction,
  secondaryAction,
}: {
  icon: React.ElementType;
  code: string;
  title: string;
  description: string;
  primaryAction: React.ReactNode;
  secondaryAction?: React.ReactNode;
}) {
  return (
    <div className="min-h-[75vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full rounded-2xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-8 space-y-4">
        <div className="flex items-center justify-center gap-2 text-[var(--nr-fg-muted)]">
          <BrandMark className="w-6 h-6" />
          <span className="font-display text-sm font-semibold text-[var(--nr-fg)]">NeuroRepair</span>
        </div>
        <div className="w-12 h-12 rounded-xl bg-[var(--nr-bg-subtle)] text-[var(--nr-fg-secondary)] flex items-center justify-center mx-auto">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <div className="text-xs font-mono text-[var(--nr-fg-muted)]">{code}</div>
          <h1 className="text-lg font-semibold text-[var(--nr-fg)]">{title}</h1>
          <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">{description}</p>
        </div>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
          {primaryAction}
          {secondaryAction}
        </div>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <StatusFrame
      icon={Compass}
      code="404"
      title="Page not found"
      description="The link you opened does not exist or may have moved."
      primaryAction={
        <Link to="/">
          <Button variant="primary" size="sm">
            <Home className="w-3.5 h-3.5" />
            Back to home
          </Button>
        </Link>
      }
    />
  );
}

export function UnauthorizedPage() {
  return (
    <StatusFrame
      icon={ShieldAlert}
      code="403"
      title="Access restricted"
      description="You do not have permission to view this resource. Final access control is enforced by the backend service."
      primaryAction={
        <Link to="/">
          <Button variant="primary" size="sm">
            <Home className="w-3.5 h-3.5" />
            Go home
          </Button>
        </Link>
      }
      secondaryAction={
        <Link to="/login">
          <Button variant="secondary" size="sm">
            <LogIn className="w-3.5 h-3.5" />
            Sign in
          </Button>
        </Link>
      }
    />
  );
}

export function SessionExpiredPage() {
  return (
    <StatusFrame
      icon={Clock}
      code="401"
      title="Session expired"
      description="Your session has expired for security. Please sign in again to continue."
      primaryAction={
        <Link to="/login">
          <Button variant="primary" size="sm">
            <LogIn className="w-3.5 h-3.5" />
            Sign in again
          </Button>
        </Link>
      }
      secondaryAction={
        <Link to="/">
          <Button variant="secondary" size="sm">
            Home
          </Button>
        </Link>
      }
    />
  );
}

export function ServiceUnavailablePage() {
  return (
    <StatusFrame
      icon={ServerCrash}
      code="503"
      title="Service temporarily unavailable"
      description="The AI or backend service is temporarily unavailable. Your unsent drafts stay safe in your browser."
      primaryAction={
        <Link to="/">
          <Button variant="primary" size="sm">
            Try again
          </Button>
        </Link>
      }
    />
  );
}
