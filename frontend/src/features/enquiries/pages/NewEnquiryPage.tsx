import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { ApiClientError } from '@/services/api/apiErrors';
import { EnquiryForm } from '../components/EnquiryForm';
import { EnquirySuccessCard } from '../components/EnquirySuccessCard';
import { useSubmitEnquiryMutation } from '../services/enquiryQueries';
import type { EnquiryRequest } from '../types/enquiry.types';

export function NewEnquiryPage() {
  const [searchParams] = useSearchParams();
  const initialCollegeId = searchParams.get('collegeSlug') ?? searchParams.get('collegeId') ?? '';
  const { mutateAsync, data, error, isPending, isSuccess, reset } = useSubmitEnquiryMutation();

  const normalizedError =
    error instanceof ApiClientError
      ? error
      : error
        ? new ApiClientError({
            status: null,
            code: 'UNEXPECTED_ERROR',
            message: 'Unable to submit your enquiry right now. Please try again.',
            validationErrors: [],
          })
        : null;

  const handleSubmit = async (values: EnquiryRequest) => {
    try {
      await mutateAsync(values);
    } catch {
      // Error state is handled via TanStack Query's error property
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Public Enquiry"
        title="Submit a College Enquiry"
        description="Send your question to a college by providing your details, the college identifier, an enquiry category, and your question."
      />

      {isSuccess ? (
        <EnquirySuccessCard enquiry={data} onSubmitAnother={reset} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Enquiry Details</CardTitle>
            <CardDescription>
              All fields below are required. After submission, you will receive an enquiry
              identifier to track your request.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EnquiryForm
              initialCollegeId={initialCollegeId}
              isSubmitting={isPending}
              serverError={normalizedError}
              onSubmit={handleSubmit}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
