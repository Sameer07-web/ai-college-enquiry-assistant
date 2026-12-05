import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, GraduationCap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ApiClientError } from '@/services/api/apiErrors';
import { useAuth } from '../useAuth';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
    email: z.string().trim().pipe(z.email('Enter a valid email address')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
        'Must include uppercase, lowercase, digit, and special character',
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    error: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      });
      setSuccessMessage('Account created! Check your email to verify your address, or sign in.');
      redirectTimerRef.current = window.setTimeout(() => {
        void navigate('/login');
      }, 1500);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to create account right now.');
      }
    }
  };

  return (
    <div className="relative mx-auto max-w-2xl overflow-hidden rounded-3xl border border-primary-tint-border/80 bg-linear-to-br from-primary-tint/70 via-surface-subtle to-primary/10 p-4 shadow-card sm:p-8">
      <div className="mx-auto max-w-md">
        <Card className="p-6 shadow-card sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary bg-linear-to-br from-accent to-primary text-primary-foreground shadow-primary">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Create Your Account
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Register to track enquiries, save colleges, and receive official replies.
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
            {successMessage && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
              >
                {successMessage}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="register-name"
                className="block text-xs font-semibold text-foreground"
              >
                Full Name
              </label>
              <Input
                id="register-name"
                type="text"
                placeholder="Arjun Kumar"
                {...register('fullName')}
              />
              {errors.fullName && (
                <p className="text-xs text-destructive">{errors.fullName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="register-email"
                className="block text-xs font-semibold text-foreground"
              >
                Email Address
              </label>
              <Input
                id="register-email"
                type="email"
                placeholder="student@example.com"
                {...register('email')}
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="register-password"
                className="block text-xs font-semibold text-foreground"
              >
                Password
              </label>
              <div className="relative">
                <Input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  className="pr-10"
                  {...register('password')}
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
              <p className="text-[11px] text-muted-foreground">
                Must include uppercase, lowercase, digit, and special character.
              </p>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="register-confirm-password"
                className="block text-xs font-semibold text-foreground"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Input
                  id="register-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  className="pr-10"
                  {...register('confirmPassword')}
                />
                <button
                  type="button"
                  aria-label="Reveal confirmation secret"
                  aria-pressed={showConfirmPassword}
                  onClick={() => {
                    setShowConfirmPassword((prev) => !prev);
                  }}
                  className="absolute inset-y-0 right-2.5 flex items-center text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
              Create Account
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Need to verify an existing account?{' '}
            <Link to="/verify-email" className="font-semibold text-primary hover:underline">
              Verify email
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
