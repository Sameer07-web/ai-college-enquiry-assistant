import { GraduationCap } from 'lucide-react';
import { NavLink } from 'react-router';
import { Separator } from '@/components/ui/Separator';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/utils/cn';
import {
  adminNavItems,
  platformNavItems,
  primaryNavItems,
  studentAccountNavItems,
  studentPortalNavItems,
  type NavItem,
} from './navigation';

export interface SidebarNavProps {
  navAriaLabel?: string;
  compactHeader?: boolean;
  onNavigate?: () => void;
}

function renderNavList(items: readonly NavItem[], onNavigate?: () => void) {
  return items.map((item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'group flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            isActive
              ? 'border border-[var(--color-violet)]/25 bg-gradient-to-r from-[var(--color-violet)]/12 to-[var(--color-indigo)]/10 font-semibold text-[var(--color-royal-purple)] shadow-2xs'
              : 'border border-transparent text-muted-foreground hover:bg-[var(--color-pale-lavender)]/60 hover:text-[var(--color-midnight-navy)]',
          )
        }
      >
        {({ isActive }) => (
          <>
            <Icon
              strokeWidth={1.5}
              className={cn(
                'h-4 w-4 shrink-0 transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-primary',
              )}
              aria-hidden="true"
            />
            <span className="truncate">{item.label}</span>
          </>
        )}
      </NavLink>
    );
  });
}

export function SidebarContent({
  navAriaLabel = 'Main navigation',
  compactHeader = false,
  onNavigate,
}: SidebarNavProps) {
  const { user, isAuthenticated } = useAuth();
  const activeMemberships = user?.memberships.filter((m) => m.status === 'ACTIVE') ?? [];
  const hasCollegeStaffOrAdmin = activeMemberships.length > 0;
  const isCollegeAdmin = activeMemberships.some((m) => m.role === 'COLLEGE_ADMIN');
  const isPlatformAdmin = user?.platformRole === 'PLATFORM_ADMIN';

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className={cn('flex shrink-0 items-center gap-3 px-4', compactHeader ? 'h-14' : 'h-16')}>
        <NavLink
          to="/"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 text-foreground transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
            <GraduationCap className="h-4.5 w-4.5" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-foreground">
              College Enquiry
            </p>
            <p className="truncate text-xs text-muted-foreground">Admissions Platform</p>
          </div>
        </NavLink>
      </div>

      <Separator />

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
        {!isAuthenticated && (
          <div>
            <p className="mb-1.5 px-3 text-xs font-medium text-muted-foreground">Workspace</p>
            <nav aria-label={navAriaLabel} className="space-y-1">
              {renderNavList(primaryNavItems, onNavigate)}
            </nav>
          </div>
        )}

        {isAuthenticated && (
          <>
            <div>
              <p className="mb-1.5 px-3 text-xs font-medium text-muted-foreground">
                Student Portal
              </p>
              <nav aria-label="Student portal navigation" className="space-y-1">
                {renderNavList(studentPortalNavItems, onNavigate)}
              </nav>
            </div>

            <div>
              <p className="mb-1.5 px-3 text-xs font-medium text-muted-foreground">
                Account &amp; Documents
              </p>
              <nav aria-label="Account and documents navigation" className="space-y-1">
                {renderNavList(studentAccountNavItems, onNavigate)}
              </nav>
            </div>
          </>
        )}

        {isAuthenticated && hasCollegeStaffOrAdmin && (
          <div>
            <p className="mb-1.5 px-3 text-xs font-medium text-muted-foreground">College Admin</p>
            <nav aria-label="College admin navigation" className="space-y-1">
              {renderNavList(
                isCollegeAdmin
                  ? adminNavItems
                  : adminNavItems.filter(
                      (item) =>
                        item.to !== '/admin/staff' &&
                        item.to !== '/admin/documents' &&
                        item.to !== '/admin/settings',
                    ),
                onNavigate,
              )}
            </nav>
          </div>
        )}

        {isAuthenticated && isPlatformAdmin && (
          <div>
            <p className="mb-1.5 px-3 text-xs font-medium text-muted-foreground">
              Platform Governance
            </p>
            <nav aria-label="Platform governance navigation" className="space-y-1">
              {renderNavList(platformNavItems, onNavigate)}
            </nav>
          </div>
        )}
      </div>
    </div>
  );
}

export function AppSidebar() {
  return (
    <aside
      aria-label="Sidebar"
      className="hidden w-64 shrink-0 border-r border-border bg-surface lg:flex lg:flex-col"
    >
      <SidebarContent />
    </aside>
  );
}
