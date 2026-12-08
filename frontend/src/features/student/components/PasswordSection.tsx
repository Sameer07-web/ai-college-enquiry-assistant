import { zodResolver } from '@hookform/resolvers/zod';
import { Lock } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { normalizeApiError } from '@/services/api/apiErrors';
import { changeUserPassword } from '@/services/api/authApi';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
      'Must include uppercase, lowercase, digit, and special character',
    ),
});

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export interface PasswordSectionProps {
  onStatus: (message: string) => void;
  onError: (message: string) => void;
}

export function PasswordSection({ onStatus, onError }: PasswordSectionProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    try {
      await changeUserPassword(values);
      onStatus('Your password has been updated.');
      reset();
    } catch (error) {
      onError(normalizeApiError(error).message);
    }
  };

  return (
    <Card className="border-border p-5 shadow-card sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Lock className="h-4 w-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-base font-semibold text-foreground">Password Management</h2>
      </div>

      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="current-password"
            label="Current Password"
            type="password"
            autoComplete="current-password"
            error={errors.currentPassword?.message}
            className="min-h-10"
            {...register('currentPassword')}
          />
          <Input
            id="new-password"
            label="New Password"
            type="password"
            autoComplete="new-password"
            hint="Min. 8 chars with uppercase, lowercase, digit, and symbol"
            error={errors.newPassword?.message}
            className="min-h-10"
            {...register('newPassword')}
          />
        </div>

        <Button
          type="submit"
          isLoading={isSubmitting}
          className="min-h-10 bg-primary bg-none shadow-none hover:bg-primary-hover"
        >
          Update Password
        </Button>
      </form>
    </Card>
  );
}
