import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ApiClientError } from '@/services/api/apiErrors';
import { useAuth } from '../useAuth';

const loginSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required'),
  totpCode: z.string().trim().max(12, 'Invalid authenticator code').optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface RedirectDestination {
  pathname: string;
  search: string;
  hash: string;
}

function getSafeRedirectDestination(state: unknown): RedirectDestination | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return null;
  }

  const from = state.from;
  let search = '';
  let hash = '';

  if (typeof from === 'string') {
    if (!from.startsWith('/') || from.startsWith('//') || from.includes('\\')) {
      return null;
    }
    try {
      const destination = new URL(from, window.location.origin);
      if (destination.origin !== window.location.origin) {
        return null;
      }
      return {
        pathname: destination.pathname,
        search: destination.search,
        hash: destination.hash,
      };
    } catch {
      return null;
    }
  }

  if (typeof from !== 'object' || from === null || !('pathname' in from)) {
    return null;
  }
  if (typeof from.pathname !== 'string') {
    return null;
  }
  const pathname = from.pathname;
  if ('search' in from) {
    if (typeof from.search !== 'string') {
      return null;
    }
    search = from.search;
  }
  if ('hash' in from) {
    if (typeof from.hash !== 'string') {
      return null;
    }
    hash = from.hash;
  }

  const destinationText = `${pathname}${search}${hash}`;
  const includesControlCharacter = Array.from(destinationText).some((character) => {
    const code = character.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
  });

  if (
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname.includes('\\') ||
    (search !== '' && !search.startsWith('?')) ||
    (hash !== '' && !hash.startsWith('#')) ||
    includesControlCharacter
  ) {
    return null;
  }

  try {
    const destination = new URL(`${pathname}${search}${hash}`, window.location.origin);
    if (destination.origin !== window.location.origin) {
      return null;
    }
    return {
      pathname: destination.pathname,
      search: destination.search,
      hash: destination.hash,
    };
  } catch {
    return null;
  }
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const from = getSafeRedirectDestination(location.state);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login({
        email: values.email,
        password: values.password,
        totpCode: values.totpCode?.trim() || undefined,
      });
      if (from) {
        await navigate(from, { replace: true });
        return;
      }
      if (user.platformRole === 'PLATFORM_ADMIN') {
        await navigate('/platform', { replace: true });
        return;
      }
      const hasCollegeRole = user.memberships.some((m) => m.status === 'ACTIVE');
      await navigate(hasCollegeRole ? '/admin/dashboard' : '/student/dashboard', { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-8">
      <div className="mx-auto max-w-md">
        <Card className="p-6 shadow-card sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Welcome back</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to access your student portal or college workspace.
            </p>
          </div>

          <form
            onSubmit={(event) => {
              void handleSubmit(onSubmit)(event);
            }}
            className="space-y-4"
            noValidate
          >
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-semibold text-foreground">
                Email Address
              </label>
              <Input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                {...register('email')}
                aria-invalid={Boolean(errors.email)}
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-foreground"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="pr-10"
                  {...register('password')}
                  aria-invalid={Boolean(errors.password)}
                />
                <button
                  type="button"
                  aria-label="Reveal secret"
                  aria-pressed={showPassword}
                  onClick={() => {
                    setShowPassword((prev) => !prev);
                  }}
                  className="absolute inset-y-0 right-2.5 flex items-center text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-totp" className="block text-xs font-semibold text-foreground">
                Authenticator MFA Code (If Enabled)
              </label>
              <Input
                id="login-totp"
                type="text"
                inputMode="text"
                placeholder="6-digit OTP or recovery code"
                autoComplete="one-time-code"
                {...register('totpCode')}
              />
            </div>

            <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
              Sign In
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-1.5 rounded-xl border border-primary-tint-border bg-primary-tint/45 px-3 py-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>Protected by HttpOnly sessions &amp; CSRF verification</span>
          </div>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            New prospective student?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
