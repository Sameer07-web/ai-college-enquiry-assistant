import { useMutation } from '@tanstack/react-query';
import { submitEnquiry, trackEnquiryWithToken } from '@/services/api/enquiriesApi';
import { normalizeCollegeId } from '../schemas/enquiry.schema';
import type { EnquiryRequest, SecureEnquiryTrackingRequest } from '../types/enquiry.types';

export const enquiryKeys = {
  all: ['enquiries'] as const,
  detail: (enquiryId: string, collegeId: string) =>
    [...enquiryKeys.all, 'detail', normalizeCollegeId(collegeId), enquiryId.trim()] as const,
};

export function useSubmitEnquiryMutation() {
  return useMutation({
    mutationFn: (payload: EnquiryRequest) => submitEnquiry(payload),
  });
}

export function useSecureTrackEnquiryMutation() {
  return useMutation({
    mutationFn: (payload: SecureEnquiryTrackingRequest) => trackEnquiryWithToken(payload),
  });
}
