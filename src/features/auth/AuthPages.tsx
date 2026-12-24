import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ArrowLeft, Info, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from '../../components/layout/BrandMark';
import { Button } from '../../components/ui/Primitives';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  type ForgotPasswordFormValues,
  type LoginFormValues,
  type RegisterFormValues,
} from '../../schemas/forms';
import { useWorkspaceStore } from '../../stores/workspaceStore';

function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--nr-bg)] text-[var(--nr-fg)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-7 sm:p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <BrandMark className="w-7 h-7" />
          <span className="font-display font-semibold text-lg tracking-tight">NeuroRepair</span>
        </div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-sm text-[var(--nr-fg-muted)]">{subtitle}</p>
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] px-3 py-2.5 text-xs text-[var(--nr-fg-muted)]">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--nr-accent)]" aria-hidden="true" />
          <span>
            Mock development mode. Personal accounts are the default — no company or team is required. No real password store is connected.
          </span>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const setDemoSignedIn = useWorkspaceStore((s) => s.setDemoSignedIn);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'user@example.com', password: '', rememberMe: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    await new Promise((r) => setTimeout(r, 300));
    setDemoSignedIn(values.email);
    toast.success('Signed in to mock preview session.');
    navigate('/');
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Continue your conversations, documents, and projects."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
          />
          {errors.email && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.email.message}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-xs font-medium text-[var(--nr-fg-secondary)]">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs text-[var(--nr-accent)] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              placeholder="Enter at least 6 characters"
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 pr-10 text-sm text-[var(--nr-fg)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.password.message}</p>}
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--nr-fg-secondary)] cursor-pointer">
          <input type="checkbox" {...register('rememberMe')} className="rounded border-[var(--nr-border-strong)]" />
          <span>Keep me signed in on this device</span>
        </label>

        <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </Button>

        <div className="pt-3 border-t border-[var(--nr-border)] grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => toast.info('OAuth sign-in requires backend configuration.')}
          >
            Continue with Google
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => toast.info('GitHub OAuth requires backend configuration.')}
          >
            Continue with GitHub
          </Button>
        </div>

        <p className="text-center text-xs text-[var(--nr-fg-muted)] pt-2">
          New to NeuroRepair?{' '}
          <Link to="/register" className="text-[var(--nr-accent)] hover:underline font-medium">
            Create a personal account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setDemoSignedIn = useWorkspaceStore((s) => s.setDemoSignedIn);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { acceptTerms: false },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    await new Promise((r) => setTimeout(r, 300));
    setDemoSignedIn(values.email, values.fullName);
    toast.success('Personal profile created (mock preview).');
    navigate('/verify-email');
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start with a simple personal account. You can create a team workspace later if needed."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reg-name" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
            Name
          </label>
          <input
            id="reg-name"
            type="text"
            {...register('fullName')}
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
          />
          {errors.fullName && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.fullName.message}</p>}
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            {...register('email')}
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
          />
          {errors.email && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.email.message}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-pass" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
              Password
            </label>
            <input
              id="reg-pass"
              type="password"
              {...register('password')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
            {errors.password && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.password.message}</p>}
          </div>
          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              {...register('confirmPassword')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.confirmPassword.message}</p>
            )}
          </div>
        </div>

        <div>
          <label className="flex items-start gap-2 text-xs text-[var(--nr-fg-secondary)] cursor-pointer">
            <input
              type="checkbox"
              {...register('acceptTerms')}
              className="mt-0.5 rounded border-[var(--nr-border-strong)]"
            />
            <span>I accept the terms and privacy notice. (Never preselected.)</span>
          </label>
          {errors.acceptTerms && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.acceptTerms.message}</p>}
        </div>

        <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>

        <p className="text-center text-xs text-[var(--nr-fg-muted)] pt-2">
          Already have an account?{' '}
          <Link to="/login" className="text-[var(--nr-accent)] hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const navigate = useNavigate();
  return (
    <AuthLayout
      title="Check your email"
      subtitle="Email verification is required in production. You can continue immediately in mock preview mode."
    >
      <div className="space-y-4 text-center py-2">
        <div className="w-11 h-11 rounded-full bg-[var(--nr-accent-subtle)] text-[var(--nr-accent)] flex items-center justify-center mx-auto">
          <MailCheck className="w-5 h-5" />
        </div>
        <p className="text-xs text-[var(--nr-fg-secondary)] leading-relaxed">
          Connect an email delivery service on the backend to send real verification links.
        </p>
        <Button variant="primary" className="w-full" onClick={() => navigate('/')}>
          Continue to NeuroRepair
        </Button>
      </div>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = (values: ForgotPasswordFormValues) => {
    setSubmittedEmail(values.email);
    toast.info('Reset request validated locally. Email delivery requires a backend service.');
  };

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Enter your email address to request a password reset link."
    >
      {submittedEmail ? (
        <div className="space-y-4">
          <p className="text-sm text-[var(--nr-fg-secondary)] leading-relaxed">
            Validated reset request for <strong className="text-[var(--nr-fg)]">{submittedEmail}</strong>. Connect an email provider on the backend to deliver verification links.
          </p>
          <div className="flex items-center justify-between text-sm">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-[var(--nr-accent)] hover:underline">
              <ArrowLeft className="w-4 h-4" />
              Return to sign in
            </Link>
            <Link to="/reset-password" className="text-xs text-[var(--nr-fg-muted)] hover:underline">
              Preview reset page
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="fp-email" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
              Email address
            </label>
            <input
              id="fp-email"
              type="email"
              {...register('email')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
            {errors.email && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.email.message}</p>}
          </div>
          <Button type="submit" variant="primary" className="w-full">
            Send reset link
          </Button>
          <div className="text-center pt-1">
            <Link to="/login" className="inline-flex items-center gap-1 text-xs text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to sign in
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      toast.error('Passwords do not match.');
      return;
    }
    toast.success('Password reset form validated (mock preview only).');
    navigate('/login');
  };

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter a strong password of at least 8 characters."
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="new-pass" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
            New password
          </label>
          <input
            id="new-pass"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
          />
        </div>
        <div>
          <label htmlFor="confirm-new-pass" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
            Confirm new password
          </label>
          <input
            id="confirm-new-pass"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
          />
        </div>
        <Button type="submit" variant="primary" className="w-full">
          Update password
        </Button>
      </form>
    </AuthLayout>
  );
}
