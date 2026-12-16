import { httpClient } from '@/services/api/httpClient';

export type VerificationStatus = 'VERIFIED' | 'NEEDS_REVIEW' | 'NOT_VERIFIED' | 'OUTDATED';

export interface PublicCatalogSummary {
    slug: string;
    name: string;
    state: string | null;
    city: string | null;
    institutionType: string | null;
    accreditation: string | null;
    verificationStatus: VerificationStatus | null;
    degrees: string[];
}

export interface PublicCatalogFee {
    feeCategory: string;
    tuitionFee: number | null;
    hostelFee: number | null;
    currency: string;
    academicYear: string;
    verificationStatus: VerificationStatus;
    sourceUrl: string;
}

export interface PublicCatalogCourse {
    courseName: string;
    degree: string;
    branch: string | null;
    duration: string | null;
    eligibility: string | null;
    intake: number | null;
    verificationStatus: VerificationStatus;
    fees: PublicCatalogFee[];
}

export interface PublicCatalogSource {
    sourceUrl: string;
    sourceType: string;
    dateCollected: string;
    lastVerifiedAt: string | null;
    verificationStatus: VerificationStatus;
}

export interface PublicCatalogDetail {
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

export interface PendingPublicCollege {
    slug: string;
    name: string;
    status: string;
    createdAt: string;
}

export interface AdminPublicCollegeDetail {
    slug: string;
    name: string;
    status: string;
    state: string | null;
    city: string | null;
    verificationStatus: VerificationStatus | null;
    sourceUrls: string[];
}

interface ApiEnvelope<T> {
    data: T;
    success: boolean;
    message?: string;
}

export async function listPublicCatalog(params?: {
    q?: string;
    state?: string;
    city?: string;
    degree?: string;
    page?: number;
    size?: number;
}): Promise<PublicCatalogSummary[]> {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.state) search.set('state', params.state);
    if (params?.city) search.set('city', params.city);
    if (params?.degree) search.set('degree', params.degree);
    if (params?.page !== undefined) search.set('page', String(params.page));
    if (params?.size !== undefined) search.set('size', String(params.size));
    const qs = search.toString();
    const res = await httpClient.get<ApiEnvelope<PublicCatalogSummary[]>>(
        `/public/colleges${qs ? `?${qs}` : ''}`
    );
    return res.data.data;
}

export async function getPublicCatalogDetail(slug: string): Promise<PublicCatalogDetail> {
    const res = await httpClient.get<ApiEnvelope<PublicCatalogDetail>>(
        `/public/colleges/${encodeURIComponent(slug)}`
    );
    return res.data.data;
}

export async function comparePublicCatalog(slugs: string[]): Promise<PublicCatalogDetail[]> {
    const search = new URLSearchParams();
    slugs.forEach((s) => {
        search.append('slugs', s);
    });
    const res = await httpClient.get<ApiEnvelope<PublicCatalogDetail[]>>(
        `/public/colleges/compare?${search.toString()}`
    );
    return res.data.data;
}

export async function listPendingPublicColleges(): Promise<PendingPublicCollege[]> {
    const res = await httpClient.get<ApiEnvelope<PendingPublicCollege[]>>(
        '/platform/public-colleges/pending'
    );
    return res.data.data;
}

export async function getAdminPublicCollegeDetail(slug: string): Promise<AdminPublicCollegeDetail> {
    const res = await httpClient.get<ApiEnvelope<AdminPublicCollegeDetail>>(
        `/platform/public-colleges/${encodeURIComponent(slug)}`
    );
    return res.data.data;
}

export async function approvePublicCollege(slug: string): Promise<PendingPublicCollege> {
    const res = await httpClient.post<ApiEnvelope<PendingPublicCollege>>(
        `/platform/public-colleges/${encodeURIComponent(slug)}/approve`
    );
    return res.data.data;
}

export async function deactivatePublicCollege(slug: string): Promise<PendingPublicCollege> {
    const res = await httpClient.post<ApiEnvelope<PendingPublicCollege>>(
        `/platform/public-colleges/${encodeURIComponent(slug)}/deactivate`
    );
    return res.data.data;
}

export async function updatePublicCollegeVerification(
    slug: string,
    verificationStatus: VerificationStatus
): Promise<string> {
    const res = await httpClient.patch<ApiEnvelope<string>>(
        `/platform/public-colleges/${encodeURIComponent(slug)}/verification`,
        { verificationStatus }
    );
    return res.data.data;
}
