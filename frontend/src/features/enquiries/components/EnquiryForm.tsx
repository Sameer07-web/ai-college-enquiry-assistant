import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/services/api/apiErrors';
import { fetchActiveColleges } from '@/services/api/studentApi';
import { enquiryRequestSchema, type EnquiryFormValues } from '../schemas/enquiry.schema';
import {
  ENQUIRY_CATEGORIES,
  type EnquiryCategory,
  type EnquiryRequest,
} from '../types/enquiry.types';

const CATEGORY_LABELS: Record<EnquiryCategory, string> = {
  ADMISSIONS: 'Admissions',
  COURSES: 'Courses',
  FEES: 'Fees',
  SCHOLARSHIPS: 'Scholarships',
  HOSTEL: 'Hostel',
  GENERAL: 'General',
};

const CATEGORY_OPTIONS: readonly SelectOption[] = ENQUIRY_CATEGORIES.map((category) => ({
  value: category,
  label: CATEGORY_LABELS[category],
}));

const FORM_FIELD_NAMES = new Set<keyof EnquiryFormValues>([
  'collegeId',
  'studentName',
  'studentEmail',
  'category',
  'question',
]);

function isEnquiryFormField(field: string): field is keyof EnquiryFormValues {
  return FORM_FIELD_NAMES.has(field as keyof EnquiryFormValues);
}

function getSafeErrorMessage(error: ApiClientError): string {
  if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') {
    return error.message;
  }
  if (error.code === 'VALIDATION_ERROR') {
    return 'Please review the highlighted fields and correct the validation errors.';
  }
  if (error.status === 409) {
    return 'This enquiry could not be submitted due to a data conflict. Please review your details and try again.';
  }
  if (error.status !== null && error.status >= 500) {
    return 'The server encountered an error while submitting your enquiry. Please try again later.';
  }
  return 'Unable to submit your enquiry right now. Please verify your details and try again.';
}

export interface EnquiryFormProps {
  initialCollegeId?: string;
  isSubmitting: boolean;
  serverError: ApiClientError | null;
  onSubmit: (values: EnquiryRequest) => void | Promise<void>;
}

export function EnquiryForm({
  initialCollegeId = '',
  isSubmitting,
  serverError,
  onSubmit,
}: EnquiryFormProps) {
  const { user } = useAuth();
  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
    retry: false,
  });
  const activeColleges = activeCollegesQuery.data ?? [];

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, dirtyFields },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquiryRequestSchema),
    defaultValues: {
      collegeId: initialCollegeId,
      studentName: user?.fullName ?? '',
      studentEmail: user?.email ?? '',
      category: '' as EnquiryCategory,
      question: '',
    },
  });

  const prefilledUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user || prefilledUserIdRef.current === user.userId) {
      return;
    }
    prefilledUserIdRef.current = user.userId;
    if (!dirtyFields.studentName && !getValues('studentName').trim() && user.fullName) {
      setValue('studentName', user.fullName);
    }
    if (!dirtyFields.studentEmail && !getValues('studentEmail').trim() && user.email) {
      setValue('studentEmail', user.email);
    }
  }, [dirtyFields.studentEmail, dirtyFields.studentName, getValues, setValue, user]);

  useEffect(() => {
    if (!serverError || serverError.validationErrors.length === 0) {
      return;
    }

    for (const detail of serverError.validationErrors) {
      if (isEnquiryFormField(detail.field)) {
        setError(detail.field, {
          type: 'server',
          message: detail.message,
        });
      }
    }
  }, [serverError, setError]);

  const handleValidSubmit = async (values: EnquiryFormValues) => {
    if (isSubmitting) {
      return;
    }
    await onSubmit(values);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void handleSubmit(handleValidSubmit)(event);
      }}
      className="space-y-6"
    >
      {serverError && (
        <ErrorState title="Enquiry Submission Failed" message={getSafeErrorMessage(serverError)} />
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          label="Student Name"
          placeholder="Enter your full name"
          required
          autoComplete="name"
          disabled={isSubmitting}
          error={errors.studentName?.message}
          {...register('studentName')}
        />

        <Input
          label="Student Email"
          type="email"
          placeholder="student@example.com"
          required
          autoComplete="email"
          disabled={isSubmitting}
          error={errors.studentEmail?.message}
          {...register('studentEmail')}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Input
            label="College Identifier"
            placeholder="e.g. mit-coe"
            hint="2–50 lowercase letters, numbers, or hyphens"
            list="active-college-slug-list"
            required
            disabled={isSubmitting}
            error={errors.collegeId?.message}
            {...register('collegeId')}
          />
          {activeColleges.length > 0 && (
            <datalist id="active-college-slug-list">
              {activeColleges.map((c) => (
                <option key={c.collegeId} value={c.collegeId}>
                  {c.name}
                </option>
              ))}
            </datalist>
          )}
          {activeColleges.length > 0 && (
            <Select
              aria-label="Quick-select active college"
              size="sm"
              defaultValue={initialCollegeId.toLowerCase()}
              disabled={isSubmitting}
              onChange={(e) => {
                if (e.target.value) {
                  setValue('collegeId', e.target.value, { shouldValidate: true });
                }
              }}
            >
              <option value="">Or choose from active colleges...</option>
              {activeColleges.map((c) => (
                <option key={c.collegeId} value={c.collegeId}>
                  {c.name} ({c.collegeId})
                </option>
              ))}
            </Select>
          )}
        </div>

        <Select
          label="Enquiry Category"
          placeholder="Select an enquiry category"
          options={CATEGORY_OPTIONS}
          required
          disabled={isSubmitting}
          error={errors.category?.message}
          {...register('category')}
        />
      </div>

      <Textarea
        label="Enquiry Question"
        placeholder="Ask about admissions, courses, fee structures, scholarships, hostel facilities, or general information..."
        hint="Minimum 10 characters, maximum 1000 characters"
        rows={5}
        required
        disabled={isSubmitting}
        error={errors.question?.message}
        {...register('question')}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {isSubmitting
            ? 'Submitting your enquiry to the college service...'
            : 'Fields marked with * are required.'}
        </p>

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          leftIcon={<Send className="h-4 w-4" aria-hidden="true" />}
        >
          {isSubmitting ? 'Submitting...' : 'Submit Enquiry'}
        </Button>
      </div>
    </form>
  );
}
