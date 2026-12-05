import { GraduationCap, HelpCircle } from 'lucide-react';
import { NavLink } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/utils/cn';
import {
  adminNavItems,
  platformNavItems,
  primaryNavItems,
  studentNavItems,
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
            'group flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            isActive
              ? 'bg-primary bg-linear-to-r from-accent to-primary text-primary-foreground shadow-primary'
              : 'text-muted-foreground hover:bg-primary-tint/70 hover:text-primary-strong',
          )
        }
      >
        {({ isActive }) => (
          <>
            <Icon
              className={cn(
                'h-4 w-4 shrink-0 transition-colors',
                isActive
                  ? 'text-primary-foreground'
                  : 'text-muted-foreground group-hover:text-primary',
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
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn('flex shrink-0 items-center gap-3 px-4', compactHeader ? 'h-13' : 'h-16')}>
        <NavLink
          to="/"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 text-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary bg-linear-to-br from-accent to-primary text-primary-foreground shadow-primary">
            <GraduationCap className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-foreground">
              College Enquiry
            </p>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              Assistant Platform
            </p>
          </div>
        </NavLink>
      </div>

      <Separator />

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-2.5">
        <div>
          <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Workspace
          </p>
          <nav aria-label={navAriaLabel} className="space-y-0.5">
            {renderNavList(primaryNavItems, onNavigate)}
          </nav>
        </div>

        {isAuthenticated && (
          <div>
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Student Portal
            </p>
            <nav aria-label="Student portal navigation" className="space-y-0.5">
              {renderNavList(studentNavItems.slice(0, 6), onNavigate)}
              <div className="my-1.5 border-t border-border/70 pt-1.5">
                <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  Profile &amp; Vault
                </p>
                <div className="space-y-0.5">
                  {renderNavList(studentNavItems.slice(6), onNavigate)}
                </div>
              </div>
            </nav>
          </div>
        )}

        {isAuthenticated && hasCollegeStaffOrAdmin && (
          <div>
            <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              College Admin
            </p>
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
            <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Platform Governance
            </p>
            <nav aria-label="Platform governance navigation" className="space-y-1">
              {renderNavList(platformNavItems, onNavigate)}
            </nav>
          </div>
        )}
      </div>

      <Separator />

      {isAuthenticated && !hasCollegeStaffOrAdmin && !isPlatformAdmin && (
        <div className="px-3 pt-3">
          <NavLink
            to="/enquiries/track"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                isActive
                  ? 'bg-primary-tint text-primary-strong'
                  : 'text-muted-foreground hover:bg-primary-tint/70 hover:text-primary-strong',
              )
            }
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Help &amp; Support</span>
          </NavLink>
        </div>
      )}

      <div className="p-3">
        <div className="space-y-1 rounded-xl border border-primary-tint-border bg-primary-tint/55 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-primary-strong">Multi-College SaaS</span>
            <Badge variant="primary" size="sm">
              Verified
            </Badge>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Tenant-isolated AI enquiry and institutional knowledge portal.
          </p>
        </div>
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
