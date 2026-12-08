import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatProfileDate } from '@/features/colleges/collegeDisplay';
import { normalizeApiError } from '@/services/api/apiErrors';
import { fetchStudentProfile, updateStudentProfile } from '@/services/api/studentApi';

const profileSchema = z.object({
  phone: z.string().max(30, 'Phone must not exceed 30 characters').optional().or(z.literal('')),
  city: z.string().max(100, 'City must not exceed 100 characters').optional().or(z.literal('')),
  state: z.string().max(100, 'State must not exceed 100 characters').optional().or(z.literal('')),
  academicStream: z
    .string()
    .max(100, 'Academic stream must not exceed 100 characters')
    .optional()
    .or(z.literal('')),
  targetDegree: z
    .string()
    .max(100, 'Target degree must not exceed 100 characters')
    .optional()
    .or(z.literal('')),
  gpaOrPercentage: z
    .string()
    .max(40, 'GPA or percentage must not exceed 40 characters')
    .optional()
    .or(z.literal('')),
  graduationYear: z
    .string()
    .optional()
    .or(z.literal(''))
    .refine(
      (val) => {
        if (!val || val.trim() === '') return true;
        if (!/^\d{4}$/.test(val.trim())) return false;
        const n = Number(val.trim());
        return Number.isInteger(n) && n >= 1990 && n <= 2040;
      },
      { error: 'Graduation year must be between 1990 and 2040' },
    ),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const PROFILE_FIELDS = new Set<keyof ProfileFormValues>([
  'phone',
  'city',
  'state',
  'academicStream',
  'targetDegree',
  'gpaOrPercentage',
  'graduationYear',
]);

function isProfileField(field: string): field is keyof ProfileFormValues {
  return PROFILE_FIELDS.has(field as keyof ProfileFormValues);
}

export function StudentProfilePage() {
  const queryClient = useQueryClient();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    if (data) {
      reset({
        phone: data.phone ?? '',
        city: data.city ?? '',
        state: data.state ?? '',
        academicStream: data.academicStream ?? '',
        targetDegree: data.targetDegree ?? '',
        gpaOrPercentage: data.gpaOrPercentage ?? '',
        graduationYear: data.graduationYear != null ? String(data.graduationYear) : '',
      });
    }
  }, [data, reset]);

  const mutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      updateStudentProfile({
        phone: values.phone,
        city: values.city,
        state: values.state,
        academicStream: values.academicStream,
        targetDegree: values.targetDegree,
        gpaOrPercentage: values.gpaOrPercentage,
        graduationYear: values.graduationYear?.trim() ? Number(values.graduationYear.trim()) : null,
      }),
    onSuccess: async () => {
      setErrorNotice(null);
      setSavedNotice('Academic profile updated.');
      await queryClient.invalidateQueries({ queryKey: ['student', 'profile'] });
    },
    onError: (err) => {
      setSavedNotice(null);
      const normalized = normalizeApiError(err);
      for (const detail of normalized.validationErrors) {
        if (isProfileField(detail.field)) {
          setError(detail.field, { type: 'server', message: detail.message });
        }
      }
      setErrorNotice(normalized.message);
    },
  });

  if (isLoading) {
    return <LoadingIndicator variant="panel" label="Loading profile..." />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load profile"
        message={error ? normalizeApiError(error).message : 'Unable to load your student profile.'}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1.5 border-b border-border pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs text-muted-foreground">Student Workspace</p>
          <p className="font-mono text-xs text-muted-foreground">
            Last updated {formatProfileDate(data.updatedAt)}
          </p>
        </div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
          Academic Profile
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your contact details and academic credentials for prospective college admissions.
        </p>
      </header>

      {/* Read-only Verified Identity Section */}
      <Card className="border-border p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={data.fullName} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{data.fullName}</p>
              <p className="truncate font-mono text-xs text-muted-foreground">{data.email}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>Read-only account identity</span>
          </span>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Name and verified login email are managed through your authentication record and cannot be
          changed directly in this form.
        </p>
      </Card>

      {/* Editable Academic Details Section */}
      <Card className="border-border p-5 shadow-card sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-foreground">Editable Academic Details</h2>

        <form
          noValidate
          onSubmit={(event) => {
            void handleSubmit((values) => {
              setSavedNotice(null);
              setErrorNotice(null);
              mutation.mutate(values);
            })(event);
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          {savedNotice && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 sm:col-span-2"
            >
              {savedNotice}
            </div>
          )}
          {errorNotice && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 sm:col-span-2"
            >
              {errorNotice}
            </div>
          )}

          <Input
            id="profile-phone"
            label="Phone"
            placeholder="+91 98765 43210"
            error={errors.phone?.message}
            className="min-h-10"
            {...register('phone')}
          />

          <Input
            id="profile-grad-year"
            label="Graduation Year"
            type="number"
            min={1990}
            max={2040}
            placeholder="2026"
            hint="Valid range: 1990–2040"
            error={errors.graduationYear?.message}
            className="min-h-10"
            {...register('graduationYear')}
          />

          <Input
            id="profile-city"
            label="City"
            placeholder="Pune"
            error={errors.city?.message}
            className="min-h-10"
            {...register('city')}
          />

          <Input
            id="profile-state"
            label="State"
            placeholder="Maharashtra"
            error={errors.state?.message}
            className="min-h-10"
            {...register('state')}
          />

          <Input
            id="profile-stream"
            label="Academic Stream"
            placeholder="Science (PCM)"
            error={errors.academicStream?.message}
            className="min-h-10"
            {...register('academicStream')}
          />

          <Input
            id="profile-degree"
            label="Target Degree"
            placeholder="B.Tech CSE"
            error={errors.targetDegree?.message}
            className="min-h-10"
            {...register('targetDegree')}
          />

          <div className="sm:col-span-2">
            <Input
              id="profile-gpa"
              label="GPA / Percentage"
              placeholder="92.5% or 9.2 CGPA"
              error={errors.gpaOrPercentage?.message}
              className="min-h-10"
              {...register('gpaOrPercentage')}
            />
          </div>

          <div className="pt-2 sm:col-span-2">
            <Button
              type="submit"
              isLoading={mutation.isPending}
              className="min-h-10 bg-primary bg-none shadow-none hover:bg-primary-hover"
            >
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
