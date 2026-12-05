import { zodResolver } from '@hookform/resolvers/zod';
import { GraduationCap, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ApiClientError } from '@/services/api/apiErrors';
import { forgotPassword } from '@/services/api/authApi';

const forgotSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: ForgotFormValues) => {
    setServerError(null);
    try {
      await forgotPassword(values.email);
      setSubmitted(true);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to send password reset instructions right now.');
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Forgot Password</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter your account email to receive password reset instructions.
          </p>
        </div>

        {submitted ? (
          <div
            role="status"
            className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center text-sm text-emerald-900"
          >
            <MailCheck className="mx-auto h-7 w-7 text-emerald-700" aria-hidden="true" />
            <p className="font-semibold">Check your inbox</p>
            <p className="text-xs leading-relaxed text-emerald-800">
              If an active account exists for that email address, password reset instructions have
              been queued. Already have a reset token?{' '}
              <Link to="/reset-password" className="font-semibold text-primary underline">
                Continue to reset password
              </Link>
              .
            </p>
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
              <label htmlFor="forgot-email" className="block text-xs font-semibold text-foreground">
                Email Address
              </label>
              <Input
                id="forgot-email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                {...register('email')}
                aria-invalid={Boolean(errors.email)}
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
              Send Reset Instructions
            </Button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Remembered your credentials?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Back to Sign In
          </Link>
        </p>
      </Card>
    </div>
  );
}
