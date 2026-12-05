import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, GraduationCap, Mail } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useSearchParams } from 'react-router';
import { z } from 'zod';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ApiClientError } from '@/services/api/apiErrors';
import { resendVerificationEmail, verifyEmail } from '@/services/api/authApi';

const tokenSchema = z.object({
  token: z.string().trim().min(16, 'Enter the verification token from your email').max(128),
});

const resendSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
});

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

export function VerifyEmailPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialToken = extractTokenFromUrl(location.hash, searchParams);
  const autoTriggeredRef = useRef(false);

  const [verified, setVerified] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const verifyMutation = useMutation({
    mutationFn: verifyEmail,
    onSuccess: () => {
      setVerifyError(null);
      setVerified(true);
    },
    onError: (err) => {
      setVerifyError(
        err instanceof ApiClientError ? err.message : 'Invalid or expired verification token.',
      );
    },
  });

  useEffect(() => {
    if (location.hash && location.hash.includes('token=')) {
      window.history.replaceState(null, '', location.pathname);
    }
  }, [location.hash, location.pathname]);

  useEffect(() => {
    if (initialToken.length >= 16 && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      verifyMutation.mutate(initialToken);
    }
  }, [initialToken, verifyMutation]);

  const tokenForm = useForm<z.infer<typeof tokenSchema>>({
    resolver: zodResolver(tokenSchema),
    defaultValues: { token: initialToken },
  });

  const resendForm = useForm<z.infer<typeof resendSchema>>({
    resolver: zodResolver(resendSchema),
  });

  return (
    <div className="mx-auto max-w-md space-y-5 py-4 sm:py-8">
      <Card className="p-6 sm:p-8">
        <div className="mb-5 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary bg-linear-to-br from-accent to-primary text-primary-foreground shadow-primary">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Verify Your Email</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Confirm your email address using the link or token sent after registration.
          </p>
        </div>

        {verifyMutation.isPending ? (
          <LoadingIndicator label="Verifying your email address..." />
        ) : verified ? (
          <div
            role="status"
            className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center text-sm text-emerald-900"
          >
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-700" aria-hidden="true" />
            <p className="font-semibold">Email verified</p>
            <p className="text-xs text-emerald-800">
              Your email address is confirmed. You can sign in to access your portal.
            </p>
            <Link to="/login" className={buttonVariants({ variant: 'primary', size: 'md' })}>
              Continue to Sign In
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              void tokenForm.handleSubmit((values) => {
                setVerifyError(null);
                verifyMutation.mutate(values.token);
              })(event);
            }}
            className="space-y-4"
            noValidate
          >
            {verifyError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {verifyError}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="verify-token" className="block text-xs font-semibold text-foreground">
                Verification Token
              </label>
              <Input
                id="verify-token"
                type="text"
                placeholder="Paste your verification token"
                {...tokenForm.register('token')}
                aria-invalid={Boolean(tokenForm.formState.errors.token)}
              />
              {tokenForm.formState.errors.token && (
                <p className="text-xs text-destructive">
                  {tokenForm.formState.errors.token.message}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" isLoading={verifyMutation.isPending}>
              Verify Email
            </Button>
          </form>
        )}
      </Card>

      {!verified && (
        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">
              Need a fresh verification link?
            </h2>
          </div>

          {resendSuccess && (
            <div
              role="status"
              className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
            >
              {resendSuccess}
            </div>
          )}
          {resendError && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {resendError}
            </div>
          )}

          <form
            onSubmit={(event) => {
              void resendForm.handleSubmit(async (values) => {
                setResendError(null);
                setResendSuccess(null);
                try {
                  await resendVerificationEmail(values.email);
                  setResendSuccess(
                    'If an unverified account exists for that address, a fresh verification email has been sent.',
                  );
                  resendForm.reset();
                } catch (err) {
                  setResendError(
                    err instanceof ApiClientError
                      ? err.message
                      : 'Unable to resend verification email right now.',
                  );
                }
              })(event);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
            noValidate
          >
            <Input
              aria-label="Account email for verification resend"
              type="email"
              placeholder="you@example.com"
              {...resendForm.register('email')}
            />
            <Button
              type="submit"
              variant="outline"
              isLoading={resendForm.formState.isSubmitting}
              className="shrink-0"
            >
              Resend Email
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
