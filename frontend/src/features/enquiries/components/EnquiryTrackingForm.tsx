import { zodResolver } from '@hookform/resolvers/zod';
import { Search } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SECURE_TRACKING_BACKEND_READY } from '@/services/api/enquiriesApi';
import {
  secureEnquiryLookupSchema,
  type SecureEnquiryLookupValues,
} from '../schemas/enquiry.schema';

export interface EnquiryTrackingFormProps {
  initialValues: SecureEnquiryLookupValues;
  isSearching: boolean;
  isBackendReady?: boolean;
  onSearch: (values: SecureEnquiryLookupValues) => void;
}

export function EnquiryTrackingForm({
  initialValues,
  isSearching,
  isBackendReady = SECURE_TRACKING_BACKEND_READY,
  onSearch,
}: EnquiryTrackingFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SecureEnquiryLookupValues>({
    resolver: zodResolver(secureEnquiryLookupSchema),
    defaultValues: initialValues,
  });

  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  const handleValidSubmit = (values: SecureEnquiryLookupValues) => {
    if (!isBackendReady || isSearching) {
      return;
    }
    onSearch(values);
  };

  const isDisabled = !isBackendReady || isSearching;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void handleSubmit(handleValidSubmit)(event);
      }}
      className="space-y-5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          label="Enquiry Identifier"
          placeholder="e.g. 6c3a697e-884f-4a9a-96a0-562c2216216e"
          hint="UUID provided when your enquiry was submitted"
          required
          disabled={isSearching}
          error={errors.enquiryId?.message}
          {...register('enquiryId')}
        />

        <Input
          label="College Identifier"
          placeholder="e.g. mit-coe"
          hint="2–50 lowercase letters, numbers, or hyphens"
          required
          disabled={isSearching}
          error={errors.collegeId?.message}
          {...register('collegeId')}
        />

        <div className="sm:col-span-2">
          <Input
            type="password"
            autoComplete="off"
            label="Tracking Token"
            placeholder="Enter the private tracking token issued at submission"
            hint="Submitted securely in the POST request body (never stored in URLs or localStorage)"
            required
            disabled={isSearching}
            error={errors.trackingToken?.message}
            {...register('trackingToken')}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {!isBackendReady
            ? 'Lookup is disabled until the backend implements token-verified POST /api/v1/enquiries/track.'
            : isSearching
              ? 'Verifying tracking token and retrieving status...'
              : 'Enter your enquiry UUID, college identifier, and private tracking token.'}
        </p>

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={isSearching}
          disabled={isDisabled}
          leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
        >
          {isSearching ? 'Searching...' : 'Track Enquiry'}
        </Button>
      </div>
    </form>
  );
}
