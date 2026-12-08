import { http, HttpResponse } from 'msw';
import type { EnquiryRequest, EnquiryResponse } from '@/features/enquiries/types/enquiry.types';
import type { ApiResponse, HealthResponse } from '@/services/api/apiTypes';

export const mockHealthResponse: HealthResponse = {
  status: 'UP',
  service: 'AI College Enquiry Assistant',
  version: '1.0.0',
};

export const mockEnquiryResponse: EnquiryResponse = {
  enquiryId: '6c3a697e-884f-4a9a-96a0-562c2216216e',
  collegeId: 'mit-coe',
  studentName: 'Aditi Sharma',
  studentEmail: 'aditi.sharma@example.com',
  category: 'ADMISSIONS',
  question: 'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
  status: 'RECEIVED',
  receivedAt: '2026-12-01T10:00:00Z',
};

export const defaultHandlers = [
  http.get('/api/v1/auth/csrf', () => {
    return HttpResponse.json({
      success: true,
      message: 'CSRF token initialized',
      data: null,
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/notifications/unread-count', () => {
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: { unreadCount: 0 },
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/auth/me', () => {
    return HttpResponse.json(
      {
        success: false,
        message: 'Authentication is required',
        data: null,
        timestamp: '2026-12-01T10:00:00Z',
      },
      { status: 401 },
    );
  }),

  http.get('/api/v1/health', () => {
    return HttpResponse.json(mockHealthResponse, { status: 200 });
  }),

  http.get('/api/v1/colleges/active', () => {
    return HttpResponse.json(
      {
        success: true,
        message: 'OK',
        data: [
          {
            collegeId: 'mit-coe',
            name: 'MIT College of Engineering',
            status: 'ACTIVE',
          },
          {
            collegeId: 'college-alpha',
            name: 'College Alpha',
            status: 'ACTIVE',
          },
        ],
        timestamp: '2026-12-01T10:00:00Z',
      },
      { status: 200 },
    );
  }),

  http.get('/api/v1/chat/colleges/:collegeSlug/profile', ({ params }) => {
    const slug = String(params.collegeSlug ?? 'mit-coe');
    return HttpResponse.json(
      {
        success: true,
        message: 'OK',
        data: {
          collegeId: slug,
          collegeName: slug,
          assistantName: 'AI Enquiry Assistant',
          welcomeMessage:
            'Ask me anything about admissions, courses, fees, scholarships, or campus facilities.',
          abstentionFallbackNotice:
            'Want an official admissions response instead? Escalate your question to a formal enquiry.',
        },
        timestamp: '2026-12-01T10:00:00Z',
      },
      { status: 200 },
    );
  }),

  http.get('/api/v1/student/saved-colleges', () => {
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: [],
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/chat/history', () => {
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: [],
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/admin/colleges/:collegeSlug/dashboard', ({ params }) => {
    const slug = String(params.collegeSlug ?? 'mit-coe');
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: {
        collegeId: slug,
        collegeName: slug,
        totalEnquiries: 0,
        openEnquiries: 0,
        unassignedEnquiries: 0,
        respondedEnquiries: 0,
        resolvedOrClosedEnquiries: 0,
        activeStaffCount: 1,
        indexedDocumentsCount: 0,
        aiQueriesCount: 0,
        inReviewEnquiries: 0,
        receivedEnquiries: 0,
      },
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/admin/colleges/:collegeSlug/enquiries/search', () => {
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: {
        items: [],
        page: 0,
        size: 5,
        totalElements: 0,
        totalPages: 0,
      },
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/colleges/:collegeSlug/documents', () => {
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: [],
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/admin/colleges/:collegeSlug/analytics', ({ params }) => {
    const slug = String(params.collegeSlug ?? 'mit-coe');
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: {
        collegeId: slug,
        collegeName: slug,
        totalEnquiries: 0,
        openEnquiries: 0,
        resolvedEnquiries: 0,
        totalDocuments: 0,
        indexedDocuments: 0,
        totalAiQueries: 0,
        abstainedAiQueries: 0,
        abstentionRatePercent: 0,
        helpfulFeedbackCount: 0,
        unhelpfulFeedbackCount: 0,
        enquiriesByStatus: [],
        enquiriesByCategory: [],
        enquiryTrend: [],
        frequentQuestions: [],
      },
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/admin/colleges/:collegeSlug/subscription', ({ params }) => {
    const slug = String(params.collegeSlug ?? 'mit-coe');
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: {
        subscriptionId: 'sub-default',
        collegeId: slug,
        collegeName: slug,
        planCode: 'PRO',
        planName: 'Pro Plan',
        status: 'ACTIVE',
        startsAt: '2026-01-01T00:00:00Z',
        endsAt: null,
        currentDocuments: 1,
        maxDocuments: 50,
        currentMonthAiMessages: 5,
        maxAiMessagesPerMonth: 2500,
        currentStaffMembers: 2,
        maxStaffMembers: 15,
        currentStorageBytes: 102400,
        maxStorageMb: 250,
      },
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/admin/colleges/:collegeSlug/ai-settings', ({ params }) => {
    const slug = String(params.collegeSlug ?? 'mit-coe');
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: {
        collegeId: slug,
        collegeName: slug,
        assistantName: 'AI Enquiry Assistant',
        welcomeMessage:
          'Ask me anything about admissions, courses, fees, scholarships, or campus facilities.',
        abstentionFallbackNotice:
          'Want an official admissions response instead? Escalate your question to a formal enquiry.',
        topK: 5,
        similarityThreshold: 0.25,
        updatedAt: '2026-12-01T10:00:00Z',
      },
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.get('/api/v1/admin/colleges/:collegeSlug/memberships', () => {
    return HttpResponse.json({
      success: true,
      message: 'OK',
      data: [],
      timestamp: '2026-12-01T10:00:00Z',
    });
  }),

  http.post('/api/v1/enquiries', async ({ request }) => {
    const payload = (await request.json()) as Partial<EnquiryRequest>;
    const body: ApiResponse<EnquiryResponse> = {
      success: true,
      message: 'Enquiry submitted successfully',
      data: {
        ...mockEnquiryResponse,
        collegeId: payload.collegeId ?? mockEnquiryResponse.collegeId,
        studentName: payload.studentName ?? mockEnquiryResponse.studentName,
        studentEmail: payload.studentEmail ?? mockEnquiryResponse.studentEmail,
        category: payload.category ?? mockEnquiryResponse.category,
        question: payload.question ?? mockEnquiryResponse.question,
      },
      timestamp: '2026-12-01T10:00:00Z',
    };
    return HttpResponse.json(body, { status: 201 });
  }),
];
