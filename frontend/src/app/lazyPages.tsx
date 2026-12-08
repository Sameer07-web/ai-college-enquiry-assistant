import { lazy } from 'react';

export const RegisterPage = lazy(async () => ({
  default: (await import('@/features/auth/pages/RegisterPage')).RegisterPage,
}));
export const ForgotPasswordPage = lazy(async () => ({
  default: (await import('@/features/auth/pages/ForgotPasswordPage')).ForgotPasswordPage,
}));
export const ResetPasswordPage = lazy(async () => ({
  default: (await import('@/features/auth/pages/ResetPasswordPage')).ResetPasswordPage,
}));
export const VerifyEmailPage = lazy(async () => ({
  default: (await import('@/features/auth/pages/VerifyEmailPage')).VerifyEmailPage,
}));
export const ExploreCollegesPage = lazy(async () => ({
  default: (await import('./pages/ExploreCollegesPage')).ExploreCollegesPage,
}));
export const CollegeDetailPage = lazy(async () => ({
  default: (await import('./pages/CollegeDetailPage')).CollegeDetailPage,
}));
export const CollegeComparePage = lazy(async () => ({
  default: (await import('./pages/CollegeComparePage')).CollegeComparePage,
}));
export const HealthPage = lazy(async () => ({
  default: (await import('./pages/HealthPage')).HealthPage,
}));
export const LegalPage = lazy(async () => ({
  default: (await import('./pages/LegalPage')).LegalPage,
}));
export const AboutPage = lazy(async () => ({
  default: (await import('./pages/AboutPage')).AboutPage,
}));
export const SupportPage = lazy(async () => ({
  default: (await import('./pages/SupportPage')).SupportPage,
}));

export const StudentDashboardPage = lazy(async () => ({
  default: (await import('@/features/student/pages/StudentDashboardPage')).StudentDashboardPage,
}));
export const StudentEnquiriesPage = lazy(async () => ({
  default: (await import('@/features/student/pages/StudentEnquiriesPage')).StudentEnquiriesPage,
}));
export const SavedCollegesPage = lazy(async () => ({
  default: (await import('@/features/student/pages/SavedCollegesPage')).SavedCollegesPage,
}));
export const StudentDocumentsPage = lazy(async () => ({
  default: (await import('@/features/student/pages/StudentDocumentsPage')).StudentDocumentsPage,
}));
export const StudentProfilePage = lazy(async () => ({
  default: (await import('@/features/student/pages/StudentProfilePage')).StudentProfilePage,
}));
export const AccountSettingsPage = lazy(async () => ({
  default: (await import('@/features/student/pages/AccountSettingsPage')).AccountSettingsPage,
}));
export const KnowledgeChatPage = lazy(async () => ({
  default: (await import('@/features/chat/pages/KnowledgeChatPage')).KnowledgeChatPage,
}));

export const AdminDashboardPage = lazy(async () => ({
  default: (await import('@/features/admin/pages/AdminDashboardPage')).AdminDashboardPage,
}));
export const AdminEnquiriesPage = lazy(async () => ({
  default: (await import('@/features/admin/pages/AdminEnquiriesPage')).AdminEnquiriesPage,
}));
export const AdminResponsesPage = lazy(async () => ({
  default: (await import('@/features/admin/pages/AdminResponsesPage')).AdminResponsesPage,
}));
export const DocumentUploadPage = lazy(async () => ({
  default: (await import('@/features/admin/pages/DocumentUploadPage')).DocumentUploadPage,
}));
export const AdminStaffPage = lazy(async () => ({
  default: (await import('@/features/admin/pages/AdminStaffPage')).AdminStaffPage,
}));
export const AdminAnalyticsPage = lazy(async () => ({
  default: (await import('@/features/admin/pages/AdminAnalyticsPage')).AdminAnalyticsPage,
}));
export const AdminSettingsPage = lazy(async () => ({
  default: (await import('@/features/admin/pages/AdminSettingsPage')).AdminSettingsPage,
}));
export const PlatformAdminPage = lazy(async () => ({
  default: (await import('@/features/platform/pages/PlatformAdminPage')).PlatformAdminPage,
}));
export const RagEvaluationPage = lazy(async () => ({
  default: (await import('@/features/platform/pages/RagEvaluationPage')).RagEvaluationPage,
}));
