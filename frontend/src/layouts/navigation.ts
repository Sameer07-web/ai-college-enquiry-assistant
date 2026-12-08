import {
  Activity,
  BarChart3,
  Bookmark,
  Bot,
  Building2,
  FileText,
  FolderLock,
  HelpCircle,
  History,
  Home,
  Inbox,
  LayoutDashboard,
  MessageSquarePlus,
  MessageSquareText,
  Search,
  Settings,
  ShieldCheck,
  UserCircle,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { matchPath } from 'react-router';

export const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About', end: true },
  { to: '/colleges', label: 'Colleges', end: false },
  { to: '/colleges/compare', label: 'Compare', end: true },
  { to: '/chat', label: 'AI Assistant', end: true },
  { to: '/contact', label: 'Contact', end: true },
] as const;

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export interface RouteContext {
  section: string;
  pageTitle: string;
}

export const primaryNavItems: readonly NavItem[] = [
  {
    to: '/',
    label: 'Home',
    icon: Home,
    end: true,
  },
  {
    to: '/enquiries/new',
    label: 'Submit Enquiry',
    icon: MessageSquarePlus,
  },
  {
    to: '/enquiries/track',
    label: 'Track Enquiry',
    icon: Search,
  },
  {
    to: '/health',
    label: 'Backend Health',
    icon: Activity,
  },
];

export const studentPortalNavItems: readonly NavItem[] = [
  { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/student/enquiries', label: 'My Enquiries', icon: MessageSquareText },
  { to: '/student/saved-colleges', label: 'Saved Colleges', icon: Bookmark },
  { to: '/colleges', label: 'Explore Colleges', icon: Building2 },
  { to: '/chat', label: 'AI Assistant', icon: Bot },
  { to: '/student/chat-history', label: 'AI Chat History', icon: History },
];

export const studentAccountNavItems: readonly NavItem[] = [
  { to: '/student/documents', label: 'Personal Vault', icon: FolderLock },
  { to: '/student/profile', label: 'Academic Profile', icon: UserCircle },
  { to: '/student/settings', label: 'Account Settings', icon: Settings },
  { to: '/enquiries/new', label: 'Submit Enquiry', icon: MessageSquarePlus },
  { to: '/help', label: 'Help Centre', icon: HelpCircle },
];

export const studentNavItems: readonly NavItem[] = [
  ...studentPortalNavItems,
  ...studentAccountNavItems,
];

export const adminNavItems: readonly NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/enquiries', label: 'Enquiries', icon: Inbox, end: true },
  { to: '/admin/responses', label: 'Responses', icon: MessageSquareText },
  { to: '/admin/documents', label: 'Documents', icon: FileText },
  { to: '/admin/staff', label: 'Staff Management', icon: Users },
  { to: '/admin/chat', label: 'AI Chat', icon: Bot },
  { to: '/admin/analytics', label: 'Analytics & Audit', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export const platformNavItems: readonly NavItem[] = [
  { to: '/platform', label: 'Platform Console', icon: ShieldCheck, end: true },
  { to: '/platform/rag-evaluation', label: 'RAG Evaluation', icon: Activity },
];

const routeContextEntries: ReadonlyArray<{ path: string; context: RouteContext }> = [
  { path: '/', context: { section: 'Platform', pageTitle: 'Overview' } },
  { path: '/about', context: { section: 'Platform', pageTitle: 'About Us' } },
  { path: '/colleges', context: { section: 'Platform', pageTitle: 'Explore Colleges' } },
  { path: '/colleges/compare', context: { section: 'Platform', pageTitle: 'Compare Colleges' } },
  {
    path: '/colleges/:collegeSlug',
    context: { section: 'Platform', pageTitle: 'College Profile' },
  },
  { path: '/help', context: { section: 'Support', pageTitle: 'Help Centre' } },
  { path: '/contact', context: { section: 'Support', pageTitle: 'Contact Us' } },
  { path: '/login', context: { section: 'Account', pageTitle: 'Sign In' } },
  { path: '/register', context: { section: 'Account', pageTitle: 'Register' } },
  { path: '/forgot-password', context: { section: 'Account', pageTitle: 'Forgot Password' } },
  { path: '/reset-password', context: { section: 'Account', pageTitle: 'Reset Password' } },
  { path: '/verify-email', context: { section: 'Account', pageTitle: 'Verify Email' } },
  { path: '/health', context: { section: 'Diagnostics', pageTitle: 'Backend Health' } },
  { path: '/privacy', context: { section: 'Compliance', pageTitle: 'Privacy Notice' } },
  { path: '/terms', context: { section: 'Compliance', pageTitle: 'Terms of Service' } },
  { path: '/enquiries/new', context: { section: 'Enquiries', pageTitle: 'Submit Enquiry' } },
  { path: '/enquiries/track', context: { section: 'Enquiries', pageTitle: 'Track Enquiry' } },
  { path: '/chat', context: { section: 'AI Assistant', pageTitle: 'Knowledge Chat' } },
  { path: '/student/dashboard', context: { section: 'Student Portal', pageTitle: 'Dashboard' } },
  {
    path: '/student/chat-history',
    context: { section: 'Student Portal', pageTitle: 'AI Chat History' },
  },
  { path: '/student/enquiries', context: { section: 'Student Portal', pageTitle: 'My Enquiries' } },
  {
    path: '/student/saved-colleges',
    context: { section: 'Student Portal', pageTitle: 'Saved Colleges' },
  },
  {
    path: '/student/documents',
    context: { section: 'Student Portal', pageTitle: 'Personal Vault' },
  },
  {
    path: '/student/profile',
    context: { section: 'Student Portal', pageTitle: 'Academic Profile' },
  },
  {
    path: '/student/settings',
    context: { section: 'Student Portal', pageTitle: 'Account Settings' },
  },
  { path: '/admin/dashboard', context: { section: 'College Admin', pageTitle: 'Dashboard' } },
  { path: '/admin/enquiries', context: { section: 'College Admin', pageTitle: 'Enquiries' } },
  { path: '/admin/responses', context: { section: 'College Admin', pageTitle: 'Responses' } },
  { path: '/admin/documents', context: { section: 'College Admin', pageTitle: 'Documents' } },
  { path: '/admin/staff', context: { section: 'College Admin', pageTitle: 'Staff Management' } },
  { path: '/admin/chat', context: { section: 'College Admin', pageTitle: 'AI Chat' } },
  {
    path: '/admin/analytics',
    context: { section: 'College Admin', pageTitle: 'Analytics & Audit' },
  },
  { path: '/admin/settings', context: { section: 'College Admin', pageTitle: 'AI Settings' } },
  { path: '/platform', context: { section: 'Super Admin', pageTitle: 'Platform Console' } },
  {
    path: '/platform/rag-evaluation',
    context: { section: 'Super Admin', pageTitle: 'RAG Evaluation & Reliability' },
  },
];

const NOT_FOUND_ROUTE_CONTEXT: RouteContext = {
  section: 'Platform',
  pageTitle: 'Page Not Found',
};

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (trimmed.length <= 1) {
    return '/';
  }
  return trimmed.replace(/\/+$/, '') || '/';
}

export function resolveRouteContext(pathname: string): RouteContext {
  const normalizedPathname = normalizePathname(pathname);
  const matched = routeContextEntries.find((entry) =>
    matchPath({ path: entry.path, end: true }, normalizedPathname),
  );
  return matched?.context ?? NOT_FOUND_ROUTE_CONTEXT;
}
