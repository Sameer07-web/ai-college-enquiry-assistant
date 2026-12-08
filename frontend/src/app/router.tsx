import { createBrowserRouter, type RouteObject } from 'react-router';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { ChatHistoryPage } from '@/features/chat/pages/ChatHistoryPage';
import { NewEnquiryPage } from '@/features/enquiries/pages/NewEnquiryPage';
import { TrackEnquiryPage } from '@/features/enquiries/pages/TrackEnquiryPage';
import { PublicLayout } from '@/layouts/PublicLayout';
import { RootLayout } from '@/layouts/RootLayout';
import {
  AboutPage,
  AccountSettingsPage,
  AdminAnalyticsPage,
  AdminDashboardPage,
  AdminEnquiriesPage,
  AdminResponsesPage,
  AdminSettingsPage,
  AdminStaffPage,
  CollegeComparePage,
  CollegeDetailPage,
  DocumentUploadPage,
  ExploreCollegesPage,
  ForgotPasswordPage,
  HealthPage,
  KnowledgeChatPage,
  LegalPage,
  PlatformAdminPage,
  RagEvaluationPage,
  RegisterPage,
  ResetPasswordPage,
  SavedCollegesPage,
  StudentDashboardPage,
  StudentDocumentsPage,
  StudentEnquiriesPage,
  StudentProfilePage,
  SupportPage,
  VerifyEmailPage,
} from './lazyPages';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'about',
        element: <AboutPage />,
      },
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        path: 'register',
        element: <RegisterPage />,
      },
      {
        path: 'forgot-password',
        element: <ForgotPasswordPage />,
      },
      {
        path: 'reset-password',
        element: <ResetPasswordPage />,
      },
      {
        path: 'verify-email',
        element: <VerifyEmailPage />,
      },
      {
        path: 'colleges',
        element: <ExploreCollegesPage />,
      },
      {
        path: 'colleges/compare',
        element: <CollegeComparePage />,
      },
      {
        path: 'colleges/:collegeSlug',
        element: <CollegeDetailPage />,
      },
      {
        path: 'help',
        element: <SupportPage variant="help" />,
      },
      {
        path: 'contact',
        element: <SupportPage variant="contact" />,
      },
      {
        path: 'privacy',
        element: <LegalPage variant="privacy" />,
      },
      {
        path: 'terms',
        element: <LegalPage variant="terms" />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
  {
    path: '/',
    element: <RootLayout />,
    children: [
      {
        path: 'enquiries/new',
        element: <NewEnquiryPage />,
      },
      {
        path: 'enquiries/track',
        element: <TrackEnquiryPage />,
      },
      {
        path: 'health',
        element: <HealthPage />,
      },
      {
        path: 'student/dashboard',
        element: (
          <ProtectedRoute>
            <StudentDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'student/enquiries',
        element: (
          <ProtectedRoute>
            <StudentEnquiriesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'student/saved-colleges',
        element: (
          <ProtectedRoute>
            <SavedCollegesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'student/documents',
        element: (
          <ProtectedRoute>
            <StudentDocumentsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'student/profile',
        element: (
          <ProtectedRoute>
            <StudentProfilePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'student/settings',
        element: (
          <ProtectedRoute>
            <AccountSettingsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'chat',
        element: (
          <ProtectedRoute>
            <KnowledgeChatPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'student/chat-history',
        element: (
          <ProtectedRoute>
            <ChatHistoryPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/dashboard',
        element: (
          <ProtectedRoute requiredCollegeMembership>
            <AdminDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/enquiries',
        element: (
          <ProtectedRoute requiredCollegeMembership>
            <AdminEnquiriesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/responses',
        element: (
          <ProtectedRoute requiredCollegeMembership>
            <AdminResponsesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/documents',
        element: (
          <ProtectedRoute requiredCollegeAdmin>
            <DocumentUploadPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/staff',
        element: (
          <ProtectedRoute requiredCollegeAdmin>
            <AdminStaffPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/chat',
        element: (
          <ProtectedRoute requiredCollegeMembership>
            <KnowledgeChatPage adminScoped />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/analytics',
        element: (
          <ProtectedRoute requiredCollegeMembership>
            <AdminAnalyticsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/settings',
        element: (
          <ProtectedRoute requiredCollegeAdmin>
            <AdminSettingsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'platform',
        element: (
          <ProtectedRoute requiredPlatformAdmin>
            <PlatformAdminPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'platform/rag-evaluation',
        element: (
          <ProtectedRoute requiredPlatformAdmin>
            <RagEvaluationPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
