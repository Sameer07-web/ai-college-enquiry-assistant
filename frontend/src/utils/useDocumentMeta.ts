import { useEffect } from 'react';

interface PageMeta {
  title: string;
  description: string;
}

const DEFAULT_META: PageMeta = {
  title: 'AI College Enquiry Assistant — Multi-College Admissions & AI Guidance',
  description:
    'Explore verified colleges, compare programs and fees, ask the cited AI assistant, and submit admissions enquiries securely.',
};

const ROUTE_META_MAP: Array<{ match: (pathname: string) => boolean; meta: PageMeta }> = [
  {
    match: (p) => p === '/',
    meta: DEFAULT_META,
  },
  {
    match: (p) => p === '/about',
    meta: {
      title: 'About Us — AI College Enquiry Assistant',
      description:
        'Learn how AI College Enquiry Assistant delivers tenant-isolated, cited AI admissions answers and enquiry triage for colleges.',
    },
  },
  {
    match: (p) => p === '/colleges',
    meta: {
      title: 'Explore Colleges — AI College Enquiry Assistant',
      description:
        'Browse active participating colleges, review campus profiles, and launch enquiries or AI chats.',
    },
  },
  {
    match: (p) => p === '/colleges/compare',
    meta: {
      title: 'Compare Colleges Side by Side — AI College Enquiry Assistant',
      description:
        'Compare tuition, courses, accreditation, and published admissions details across participating colleges.',
    },
  },
  {
    match: (p) => p.startsWith('/colleges/'),
    meta: {
      title: 'College Profile, Courses & Fees — AI College Enquiry Assistant',
      description:
        'View official college overview, courses, fee schedules, and published admissions resources.',
    },
  },
  {
    match: (p) => p === '/login',
    meta: {
      title: 'Sign In — AI College Enquiry Assistant',
      description:
        'Sign in to your Student, College Admin, or Platform Admin workspace on AI College Enquiry Assistant.',
    },
  },
  {
    match: (p) => p === '/register',
    meta: {
      title: 'Create Student Account — AI College Enquiry Assistant',
      description:
        'Register for a student account to track college enquiries, save colleges, and chat with verified AI assistants.',
    },
  },
  {
    match: (p) => p === '/forgot-password' || p === '/reset-password' || p === '/verify-email',
    meta: {
      title: 'Account Verification & Recovery — AI College Enquiry Assistant',
      description: 'Verify your email address or securely reset your account password.',
    },
  },
  {
    match: (p) => p === '/help',
    meta: {
      title: 'Help Centre — AI College Enquiry Assistant',
      description:
        'Guidance for submitting college enquiries, tracking responses, using the AI assistant, and managing account security.',
    },
  },
  {
    match: (p) => p === '/contact',
    meta: {
      title: 'Contact Us — AI College Enquiry Assistant',
      description:
        'Reach participating college admissions teams through structured enquiries or check platform service health.',
    },
  },
  {
    match: (p) => p === '/privacy',
    meta: {
      title: 'Privacy Policy — AI College Enquiry Assistant',
      description:
        'Review multi-tenant data isolation, tracking token privacy, and DPDP data portability protections.',
    },
  },
  {
    match: (p) => p === '/terms',
    meta: {
      title: 'Terms of Service — AI College Enquiry Assistant',
      description:
        'Read the institutional and student terms governing AI College Enquiry Assistant usage.',
    },
  },
  {
    match: (p) => p === '/student/dashboard',
    meta: {
      title: 'Student Dashboard — AI College Enquiry Assistant',
      description:
        'View your admissions enquiries, official replies, saved colleges, and AI conversation activity.',
    },
  },
  {
    match: (p) => p === '/student/enquiries',
    meta: {
      title: 'My Enquiries — AI College Enquiry Assistant',
      description:
        'Track submitted college enquiries, filter statuses, and read official admissions replies.',
    },
  },
  {
    match: (p) => p === '/student/saved-colleges',
    meta: {
      title: 'Saved Colleges — AI College Enquiry Assistant',
      description:
        'Manage bookmarked colleges, review institutional profiles, and launch side-by-side comparisons.',
    },
  },
  {
    match: (p) => p === '/student/documents',
    meta: {
      title: 'Personal Vault — AI College Enquiry Assistant',
      description:
        'Store personal admissions PDFs securely in your private account-only document vault.',
    },
  },
  {
    match: (p) => p === '/student/profile',
    meta: {
      title: 'Academic Profile — AI College Enquiry Assistant',
      description:
        'Manage your contact details and academic credentials for prospective college admissions.',
    },
  },
  {
    match: (p) => p === '/student/settings',
    meta: {
      title: 'Account Settings — AI College Enquiry Assistant',
      description:
        'Manage password, two-factor authentication, active sessions, notifications, and data export.',
    },
  },
  {
    match: (p) => p === '/chat',
    meta: {
      title: 'AI Assistant — AI College Enquiry Assistant',
      description:
        'Ask document-cited questions across verified college admissions and prospectus knowledge bases.',
    },
  },
  {
    match: (p) => p === '/student/chat-history',
    meta: {
      title: 'AI Chat History — AI College Enquiry Assistant',
      description:
        'Review previous AI assistant conversations, inspect citations, or continue a session.',
    },
  },
  {
    match: (p) => p === '/enquiries/new',
    meta: {
      title: 'New Enquiry — AI College Enquiry Assistant',
      description: 'Submit a structured enquiry directly to an approved college admissions team.',
    },
  },
  {
    match: (p) => p === '/enquiries/track',
    meta: {
      title: 'Enquiry Tracking — AI College Enquiry Assistant',
      description:
        'Look up the current status of a previously submitted college admissions enquiry.',
    },
  },
  {
    match: (p) => p === '/health',
    meta: {
      title: 'Backend Health — AI College Enquiry Assistant',
      description: 'Inspect platform connectivity and backend health status.',
    },
  },
  {
    match: (p) => p.startsWith('/admin/'),
    meta: {
      title: 'College Admin Workspace — AI College Enquiry Assistant',
      description:
        'Manage college enquiries, indexed documents, staff memberships, and AI settings.',
    },
  },
  {
    match: (p) => p === '/platform' || p.startsWith('/platform/'),
    meta: {
      title: 'Platform Console — AI College Enquiry Assistant',
      description:
        'Govern participating institutions, subscriptions, and RAG evaluation benchmarks.',
    },
  },
];

export function useDocumentMeta(pathname: string) {
  useEffect(() => {
    const matched = ROUTE_META_MAP.find((entry) => entry.match(pathname))?.meta ?? {
      title: 'Page Not Found — AI College Enquiry Assistant',
      description: DEFAULT_META.description,
    };

    document.title = matched.title;

    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = matched.description;
  }, [pathname]);
}
