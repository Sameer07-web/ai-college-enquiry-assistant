import { ArrowLeft, Building2, Compass, HelpCircle } from 'lucide-react';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card, CardContent } from '@/components/ui/Card';

export function NotFoundPage() {
  return (
    <Card className="mx-auto max-w-xl border-primary-tint-border text-center">
      <CardContent className="space-y-5 p-8 sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-tint text-primary">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">404 Error</p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Page not found
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The page you requested does not exist or may have moved. Return to the home page,
            explore participating colleges, or visit the Help Centre.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link to="/" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <Link to="/colleges" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
            <Building2 className="h-4 w-4" aria-hidden="true" />
            <span>Explore Colleges</span>
          </Link>
          <Link to="/help" className={buttonVariants({ variant: 'outline', size: 'md' })}>
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>Help Centre</span>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
