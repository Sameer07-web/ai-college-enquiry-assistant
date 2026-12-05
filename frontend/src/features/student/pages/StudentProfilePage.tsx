import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { fetchStudentProfile, updateStudentProfile } from '@/services/api/studentApi';

const profileSchema = z.object({
  phone: z.string().max(30).optional().or(z.literal('')),
  city: z.string().max(100).optional().or(z.literal('')),
  state: z.string().max(100).optional().or(z.literal('')),
  academicStream: z.string().max(100).optional().or(z.literal('')),
  targetDegree: z.string().max(100).optional().or(z.literal('')),
  gpaOrPercentage: z.string().max(40).optional().or(z.literal('')),
  graduationYear: z.string().optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function StudentProfilePage() {
  const queryClient = useQueryClient();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
  });

  const { register, handleSubmit, reset } = useForm<ProfileFormValues>({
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
        graduationYear: values.graduationYear ? Number(values.graduationYear) : null,
      }),
    onSuccess: async () => {
      setSavedNotice('Academic profile updated.');
      await queryClient.invalidateQueries({ queryKey: ['student', 'profile'] });
    },
  });

  if (isLoading) {
    return <LoadingIndicator variant="panel" label="Loading profile..." />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load profile"
        message="Unable to load your student profile."
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Student Portal"
        title="Academic Profile"
        description="Manage your contact and academic details for college admissions."
      />

      <Card className="p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-tint-border bg-primary-tint/45 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={data.fullName} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{data.fullName}</p>
              <p className="truncate text-xs text-muted-foreground">{data.email}</p>
            </div>
          </div>
          <Badge variant="primary" size="sm">
            Student Record
          </Badge>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit((values) => {
              setSavedNotice(null);
              mutation.mutate(values);
            })(event);
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          {savedNotice && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 sm:col-span-2"
            >
              {savedNotice}
            </div>
          )}
          {mutation.isError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 sm:col-span-2"
            >
              {mutation.error instanceof Error
                ? mutation.error.message
                : 'Unable to update academic profile.'}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="profile-phone" className="block text-xs font-semibold text-foreground">
              Phone
            </label>
            <Input id="profile-phone" placeholder="+91 98765 43210" {...register('phone')} />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-grad-year"
              className="block text-xs font-semibold text-foreground"
            >
              Graduation Year
            </label>
            <Input
              id="profile-grad-year"
              type="number"
              min={1990}
              max={2040}
              placeholder="2026"
              {...register('graduationYear')}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-city" className="block text-xs font-semibold text-foreground">
              City
            </label>
            <Input id="profile-city" placeholder="Pune" {...register('city')} />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-state" className="block text-xs font-semibold text-foreground">
              State
            </label>
            <Input id="profile-state" placeholder="Maharashtra" {...register('state')} />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-stream" className="block text-xs font-semibold text-foreground">
              Academic Stream
            </label>
            <Input
              id="profile-stream"
              placeholder="Science (PCM)"
              {...register('academicStream')}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-degree" className="block text-xs font-semibold text-foreground">
              Target Degree
            </label>
            <Input id="profile-degree" placeholder="B.Tech CSE" {...register('targetDegree')} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="profile-gpa" className="block text-xs font-semibold text-foreground">
              GPA / Percentage
            </label>
            <Input
              id="profile-gpa"
              placeholder="92.5% or 9.2 CGPA"
              {...register('gpaOrPercentage')}
            />
          </div>

          <div className="pt-2 sm:col-span-2">
            <Button type="submit" isLoading={mutation.isPending}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
