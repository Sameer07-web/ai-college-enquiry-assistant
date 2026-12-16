import type { EnquiryResponse } from '@/features/enquiries/types/enquiry.types';
import type { ApiResponse } from './apiTypes';
import { ensureCsrfToken } from './authApi';
import { httpClient, unwrapApiResponse } from './httpClient';
import type {
  PublicCatalogCourse,
  PublicCatalogDetail,
  PublicCatalogSource,
  VerificationStatus,
} from '@/features/colleges/publicCatalogApi';

export interface StudentDashboardData {
  totalEnquiries: number;
  openEnquiries: number;
  savedCollegesCount: number;
  unreadNotificationsCount: number;
  recentEnquiries: EnquiryResponse[];
  respondedEnquiriesCount: number;
  aiChatsCount: number;
}

export interface StudentProfileData {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  academicStream: string | null;
  targetDegree: string | null;
  gpaOrPercentage: string | null;
  graduationYear: number | null;
  updatedAt: string;
}

export interface UpdateStudentProfilePayload {
  phone?: string;
  city?: string;
  state?: string;
  academicStream?: string;
  targetDegree?: string;
  gpaOrPercentage?: string;
  graduationYear?: number | null;
}

export interface SavedCollegeItem {
  collegeId: string;
  name: string;
  status: string;
  savedAt: string;
}

export interface PublicCollegeSummary {
  collegeId: string;
  name: string;
  status: string;
}

export interface PublicCollegeDocumentSection {
  documentId: string;
  filename: string;
  category: string;
  pageCount: number;
  chunkCount: number;
  excerpt: string | null;
  updatedAt: string;
}

export interface PublicCollegeCategoryCount {
  category: string;
  documentCount: number;
}

export interface PublicCollegeDetail {
  collegeId: string;
  name: string;
  status: string;
  assistantName: string;
  welcomeMessage: string;
  totalIndexedDocuments: number;
  categoryCounts: PublicCollegeCategoryCount[];
  coursesDocuments: PublicCollegeDocumentSection[];
  feesDocuments: PublicCollegeDocumentSection[];
  otherDocuments: PublicCollegeDocumentSection[];
  updatedAt: string;
}

export interface PublicCollegeComparisonItem {
  collegeId: string;
  slug: string;
  name: string;
  status: string;
  officialWebsite: string | null;
  state: string | null;
  district: string | null;
  city: string | null;
  address: string | null;
  institutionType: string | null;
  affiliatedUniversity: string | null;
  accreditation: string | null;
  verificationStatus: VerificationStatus | null;
  courses: PublicCatalogCourse[];
  sources: PublicCatalogSource[];
}

export interface EnquiryResponseItem {
  responseId: string;
  responseType: 'PUBLIC' | 'INTERNAL_NOTE';
  body: string;
  authorUserId: string;
  authorName: string;
  createdAt: string;
}

export interface StatusHistoryItem {
  fromStatus: string | null;
  toStatus: string;
  changedByName: string;
  note: string | null;
  createdAt: string;
}

export interface StudentEnquiryDetail {
  enquiryId: string;
  collegeId: string;
  studentName: string;
  studentEmail: string;
  category: string;
  question: string;
  status: string;
  receivedAt: string;
  publicResponses: EnquiryResponseItem[];
  statusHistory: StatusHistoryItem[];
}

export async function fetchStudentDashboard(): Promise<StudentDashboardData> {
  const response = await httpClient.get<ApiResponse<StudentDashboardData>>('/student/dashboard');
  return unwrapApiResponse(response.data);
}

export async function fetchStudentProfile(): Promise<StudentProfileData> {
  const response = await httpClient.get<ApiResponse<StudentProfileData>>('/student/profile');
  return unwrapApiResponse(response.data);
}

export async function updateStudentProfile(
  payload: UpdateStudentProfilePayload,
): Promise<StudentProfileData> {
  await ensureCsrfToken();
  const response = await httpClient.put<ApiResponse<StudentProfileData>>(
    '/student/profile',
    payload,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchStudentEnquiries(): Promise<EnquiryResponse[]> {
  const response = await httpClient.get<ApiResponse<EnquiryResponse[]>>('/student/enquiries');
  return unwrapApiResponse(response.data);
}

export async function fetchStudentEnquiryDetail(enquiryId: string): Promise<StudentEnquiryDetail> {
  const response = await httpClient.get<ApiResponse<StudentEnquiryDetail>>(
    `/student/enquiries/${encodeURIComponent(enquiryId)}/detail`,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchSavedColleges(): Promise<SavedCollegeItem[]> {
  const response = await httpClient.get<ApiResponse<SavedCollegeItem[]>>('/student/saved-colleges');
  return unwrapApiResponse(response.data);
}

export async function saveCollege(collegeSlug: string): Promise<SavedCollegeItem> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<SavedCollegeItem>>(
    `/student/saved-colleges/${encodeURIComponent(collegeSlug)}`,
  );
  return unwrapApiResponse(response.data);
}

export async function removeSavedCollege(collegeSlug: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.delete<ApiResponse<null>>(
    `/student/saved-colleges/${encodeURIComponent(collegeSlug)}`,
  );
  unwrapApiResponse(response.data);
}

export interface StudentDocumentItem {
  documentId: string;
  title: string;
  filename: string;
  notes: string | null;
  fileSizeBytes: number;
  contentHash: string;
  createdAt: string;
}

export async function fetchActiveColleges(): Promise<PublicCollegeSummary[]> {
  const response = await httpClient.get<ApiResponse<PublicCollegeSummary[]>>('/colleges/active');
  return unwrapApiResponse(response.data);
}

export async function fetchPublicCollegeDetail(collegeSlug: string): Promise<PublicCollegeDetail> {
  const response = await httpClient.get<ApiResponse<PublicCollegeDetail>>(
    `/colleges/${encodeURIComponent(collegeSlug)}`,
  );
  return unwrapApiResponse(response.data);
}

export async function comparePublicColleges(
  collegeIds: string[],
): Promise<PublicCollegeComparisonItem[]> {
  if (collegeIds.length === 0) {
    return [];
  }
  return Promise.all(
    collegeIds.map(async (slug) => {
      const response = await httpClient.get<ApiResponse<PublicCatalogDetail>>(
        `/public/colleges/${encodeURIComponent(slug)}`,
      );
      const d = unwrapApiResponse(response.data);
      return {
        collegeId: d.slug,
        slug: d.slug,
        name: d.name,
        status: d.status,
        officialWebsite: d.officialWebsite ?? null,
        state: d.state ?? null,
        district: d.district ?? null,
        city: d.city ?? null,
        address: d.address ?? null,
        institutionType: d.institutionType ?? null,
        affiliatedUniversity: d.affiliatedUniversity ?? null,
        accreditation: d.accreditation ?? null,
        verificationStatus: d.verificationStatus ?? null,
        courses: Array.isArray(d.courses) ? d.courses : [],
        sources: Array.isArray(d.sources) ? d.sources : [],
      } satisfies PublicCollegeComparisonItem;
    }),
  );
}

export async function fetchStudentDocuments(): Promise<StudentDocumentItem[]> {
  const response = await httpClient.get<ApiResponse<StudentDocumentItem[]>>('/student/documents');
  return unwrapApiResponse(response.data);
}

export async function uploadStudentDocument(
  file: File,
  title?: string,
  notes?: string,
  onProgress?: (percent: number) => void,
): Promise<StudentDocumentItem> {
  await ensureCsrfToken();
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  if (notes) formData.append('notes', notes);
  const response = await httpClient.post<ApiResponse<StudentDocumentItem>>(
    '/student/documents',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress
        ? (event) => {
            if (event.total && event.total > 0) {
              onProgress(Math.min(100, Math.round((event.loaded * 100) / event.total)));
            }
          }
        : undefined,
    },
  );
  return unwrapApiResponse(response.data);
}

export async function downloadStudentDocumentBlob(documentId: string): Promise<Blob> {
  const response = await httpClient.get<Blob>(
    `/student/documents/${encodeURIComponent(documentId)}/download`,
    { responseType: 'blob' },
  );
  return response.data;
}

export async function deleteStudentDocument(documentId: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.delete<ApiResponse<null>>(
    `/student/documents/${encodeURIComponent(documentId)}`,
  );
  unwrapApiResponse(response.data);
}

export async function fetchStudentDataExport(): Promise<Record<string, unknown>> {
  const response =
    await httpClient.get<ApiResponse<Record<string, unknown>>>('/student/data-export');
  return unwrapApiResponse(response.data);
}
