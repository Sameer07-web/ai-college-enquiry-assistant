import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Lock, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState, type SubmitEvent } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ApiClientError } from '@/services/api/apiErrors';
import {
  deleteStudentDocument,
  downloadStudentDocumentBlob,
  fetchStudentDocuments,
  uploadStudentDocument,
} from '@/services/api/studentApi';

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function StudentDocumentsPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const docsQuery = useQuery({
    queryKey: ['student', 'personal-documents'],
    queryFn: fetchStudentDocuments,
  });

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!selectedFile) {
        throw new Error('Please choose a PDF file to upload.');
      }
      return uploadStudentDocument(
        selectedFile,
        title.trim() || undefined,
        notes.trim() || undefined,
      );
    },
    onSuccess: async (saved) => {
      setErrorMsg(null);
      setStatusMsg(`Stored personal document "${saved.title}". Private to your account only.`);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setTitle('');
      setNotes('');
      await queryClient.invalidateQueries({ queryKey: ['student', 'personal-documents'] });
    },
    onError: (error) => {
      setStatusMsg(null);
      setErrorMsg(
        error instanceof ApiClientError ? error.message : 'Unable to upload personal document.',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (documentId: string) => deleteStudentDocument(documentId),
    onSuccess: async () => {
      setErrorMsg(null);
      setStatusMsg('Personal document removed.');
      await queryClient.invalidateQueries({ queryKey: ['student', 'personal-documents'] });
    },
    onError: (error) => {
      setErrorMsg(error instanceof ApiClientError ? error.message : 'Unable to delete document.');
    },
  });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!selectedFile) {
      setErrorMsg('Please select a PDF document.');
      return;
    }
    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Only PDF documents (.pdf) are supported in your personal vault.');
      return;
    }
    if (selectedFile.size <= 0 || selectedFile.size > MAX_PDF_BYTES) {
      setErrorMsg('File size must be non-empty and under 10 MB.');
      return;
    }
    uploadMutation.mutate();
  };

  const handleDownload = async (documentId: string, filename: string) => {
    setErrorMsg(null);
    try {
      const blob = await downloadStudentDocumentBlob(documentId);
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.click();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      setErrorMsg(error instanceof ApiClientError ? error.message : 'Unable to download document.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Portal"
        title="Personal Document Vault"
        badge={
          <Badge variant="primary" size="sm">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>Private Account Only</span>
          </Badge>
        }
        description="Store personal transcripts, IDs, or application PDFs privately. Never shared with college AI knowledge bases."
      />

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {statusMsg && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
            >
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="personal-doc-title"
                className="block text-xs font-semibold text-foreground"
              >
                Document Title
              </label>
              <Input
                id="personal-doc-title"
                placeholder="e.g. High School Marksheet"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="personal-doc-file"
                className="block text-xs font-semibold text-foreground"
              >
                PDF File
              </label>
              <Input
                ref={fileInputRef}
                id="personal-doc-file"
                type="file"
                accept=".pdf,application/pdf"
                className="py-1.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-primary-tint file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary-strong"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setErrorMsg(null);
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="personal-doc-notes"
              className="block text-xs font-semibold text-foreground"
            >
              Private Notes (Optional)
            </label>
            <Input
              id="personal-doc-notes"
              placeholder="Notes visible only to your account"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
            />
          </div>

          <Button type="submit" isLoading={uploadMutation.isPending}>
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            Save to Private Vault
          </Button>
        </form>
      </Card>

      {docsQuery.isLoading ? (
        <LoadingIndicator variant="panel" label="Loading personal documents..." />
      ) : docsQuery.isError ? (
        <ErrorState
          title="Unable to load personal vault"
          message="Could not retrieve your saved PDF files."
          onRetry={() => {
            void docsQuery.refetch();
          }}
        />
      ) : !docsQuery.data || docsQuery.data.length === 0 ? (
        <EmptyState
          title="No personal documents saved"
          description="Upload private PDF files above for your personal admissions checklist."
        />
      ) : (
        <div className="space-y-3">
          {docsQuery.data.map((doc) => (
            <Card
              key={doc.documentId}
              className="flex flex-wrap items-center justify-between gap-4 p-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <p className="truncate font-semibold text-foreground">{doc.title}</p>
                  <Badge variant="primary" size="sm">
                    Private
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {doc.filename} · {(doc.fileSizeBytes / 1024).toFixed(1)} KB
                </p>
                {doc.notes && <p className="text-xs text-muted-foreground">{doc.notes}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void handleDownload(doc.documentId, doc.filename);
                  }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    deleteMutation.mutate(doc.documentId);
                  }}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
