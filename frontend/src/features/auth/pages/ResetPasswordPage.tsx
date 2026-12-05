import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useSearchParams } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ApiClientError } from '@/services/api/apiErrors';
import { resetPassword } from '@/services/api/authApi';

const resetSchema = z
  .object({
    token: z.string().trim().min(16, 'Enter the valid token from your email').max(128),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
        'Must include uppercase, lowercase, digit, and special character',
      ),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    error: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

function extractTokenFromUrl(hash: string, searchParams: URLSearchParams): string {
  if (hash && hash.includes('token=')) {
    const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
    const hashToken = hashParams.get('token');
    if (hashToken) {
      return hashToken.trim();
    }
  }
  return (searchParams.get('token') ?? '').trim();
}

export function ResetPasswordPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialToken = extractTokenFromUrl(location.hash, searchParams);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  useEffect(() => {
    if (location.hash && location.hash.includes('token=')) {
      window.history.replaceState(null, '', location.pathname);
    }
  }, [location.hash, location.pathname]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: initialToken,
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetFormValues) => {
    setServerError(null);
    try {
      await resetPassword(values.token, values.newPassword);
      setSucceeded(true);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to reset password right now. Request a fresh reset link.');
      }
    }
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <Card className="p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary bg-linear-to-br from-accent to-primary text-primary-foreground shadow-primary">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Set New Password</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a strong password for your account or complete your staff invitation.
          </p>
        </div>

        {succeeded ? (
          <div
            role="status"
            className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center text-sm text-emerald-900"
          >
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-700" aria-hidden="true" />
            <p className="font-semibold">Password updated successfully</p>
            <p className="text-xs text-emerald-800">
              All prior sessions have been signed out cleanly. Sign in with your new password.
            </p>
            <Link to="/login" className={buttonVariants({ variant: 'primary', size: 'md' })}>
              Sign In
            </Link>
          </div>
        ) : (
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
              <label htmlFor="reset-token" className="block text-xs font-semibold text-foreground">
                Reset / Invitation Token
              </label>
              <Input
                id="reset-token"
                type="text"
                placeholder="Paste token from email"
                {...register('token')}
                aria-invalid={Boolean(errors.token)}
              />
              {errors.token && <p className="text-xs text-destructive">{errors.token.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reset-password"
                className="block text-xs font-semibold text-foreground"
              >
                New Password
              </label>
              <div className="relative">
                <Input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  className="pr-10"
                  {...register('newPassword')}
                  aria-invalid={Boolean(errors.newPassword)}
                />
                <button
                  type="button"
                  aria-label="Reveal new secret"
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
              {errors.newPassword && (
                <p className="text-xs text-destructive">{errors.newPassword.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reset-confirm-password"
                className="block text-xs font-semibold text-foreground"
              >
                Confirm New Password
              </label>
              <Input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                {...register('confirmPassword')}
                aria-invalid={Boolean(errors.confirmPassword)}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
              Reset Password
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
