import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { normalizeApiError } from '@/services/api/apiErrors';
import { fetchStudentDataExport } from '@/services/api/studentApi';

export interface DataExportSectionProps {
  onStatus: (message: string) => void;
  onError: (message: string) => void;
}

export function DataExportSection({ onStatus, onError }: DataExportSectionProps) {
  const [isExporting, setIsExporting] = useState(false);

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const payload = await fetchStudentDataExport();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'personal-data-export.json';
        anchor.click();
      } finally {
        URL.revokeObjectURL(url);
      }
      onStatus('Personal data export downloaded.');
    } catch (err) {
      onError(normalizeApiError(err).message);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Card className="flex flex-col justify-between space-y-4 border-border p-5 shadow-card sm:p-6">
      <div className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">Data Portability (DPDP / GDPR)</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Download a JSON archive containing your profile, saved colleges, enquiries, AI chat
          history metadata, and personal vault metadata.
        </p>
      </div>
      <div>
        <Button
          type="button"
          variant="secondary"
          isLoading={isExporting}
          disabled={isExporting}
          onClick={() => {
            void handleExportData();
          }}
          className="min-h-10"
        >
          <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          {isExporting ? 'Exporting...' : 'Export My Data (JSON)'}
        </Button>
      </div>
    </Card>
  );
}
