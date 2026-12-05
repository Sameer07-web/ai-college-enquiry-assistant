import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/Card';

export function LegalPage({ variant }: { variant: 'privacy' | 'terms' }) {
  const isPrivacy = variant === 'privacy';
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Compliance"
        title={isPrivacy ? 'Privacy & DPDP Notice' : 'Terms of Service'}
        description={
          isPrivacy
            ? 'How student enquiries, AI assistant transcripts, and personal vault documents are protected.'
            : 'Institutional and student terms governing AI College Enquiry Assistant usage.'
        }
      />

      <Card className="space-y-4 p-6 text-sm leading-relaxed text-foreground">
        {isPrivacy ? (
          <>
            <p>
              <strong>1. Multi-Tenant Isolation:</strong> Student enquiries and institutional PDF
              knowledge bases are strictly partitioned by verified college tenant identifiers.
              Personal student vault files uploaded under your account are stored privately and
              never indexed into college AI retrieval collections.
            </p>
            <p>
              <strong>2. Tracking Token Privacy:</strong> Public enquiry tracking tokens are hashed
              with SHA-256 at rest and return redacted status updates without exposing personally
              identifiable information.
            </p>
            <p>
              <strong>3. Data Portability & Control:</strong> Signed-in users may review active
              sessions, configure notification delivery preferences, enable TOTP two-factor
              authentication, and export their personal records in JSON format at any time.
            </p>
          </>
        ) : (
          <>
            <p>
              <strong>1. Institutional Scope:</strong> College administrators manage authorized
              knowledge-base documents and enquiry responses for their approved institution only.
            </p>
            <p>
              <strong>2. Grounded AI Guidance:</strong> AI answers summarize verified college
              documents uploaded by the institution and abstain when supporting evidence is absent.
            </p>
            <p>
              <strong>3. Security & Abuse Prevention:</strong> Rate limits, session revocation, and
              role-based access controls protect accounts and tenant boundaries across the platform.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
