import { GraduationCap } from 'lucide-react';
import { Link } from 'react-router';

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-screen-2xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1 — Brand */}
          <div className="space-y-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-[10px] py-1 text-foreground transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-white">
                <GraduationCap className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold tracking-tight text-foreground">
                  College Enquiry Assistant
                </p>
              </div>
            </Link>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              Verified multi-college admissions portal for source-cited document answers,
              institutional comparisons, and trackable enquiries.
            </p>
          </div>

          {/* Column 2 — Explore */}
          <div className="space-y-3">
            <h2 className="text-[13px] font-semibold text-foreground">Explore</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link
                  to="/"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/colleges"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Explore Colleges
                </Link>
              </li>
              <li>
                <Link
                  to="/colleges/compare"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Compare Colleges
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3 — Platform */}
          <div className="space-y-3">
            <h2 className="text-[13px] font-semibold text-foreground">Platform</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link
                  to="/chat"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  AI Assistant
                </Link>
              </li>
              <li>
                <Link
                  to="/student/dashboard"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Student Portal
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/dashboard"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  College Admin Portal
                </Link>
              </li>
              <li>
                <Link
                  to="/#about"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Platform Features
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4 — Support */}
          <div className="space-y-3">
            <h2 className="text-[13px] font-semibold text-foreground">Support</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link
                  to="/help"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Help Centre
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  to="/health"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Check Backend Health
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <p>Copyright &copy; 2026 College Enquiry Assistant. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link
              to="/privacy"
              className="rounded-sm transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="rounded-sm transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
