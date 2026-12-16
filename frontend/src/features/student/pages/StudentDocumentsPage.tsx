import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Lock, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState, type SubmitEvent } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatProfileDate } from '@/features/colleges/collegeDisplay';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  deleteStudentDocument,
  downloadStudentDocumentBlob,
  fetchStudentDocuments,
  uploadStudentDocument,
} from '@/services/api/studentApi';

const MAX_PDF_BYTES = 10 * 1024 * 1024;

function formatReadableFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${String(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StudentDocumentsPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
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
      setUploadProgress(0);
      return uploadStudentDocument(
        selectedFile,
        title.trim() || undefined,
        notes.trim() || undefined,
        (percent) => {
          setUploadProgress(percent);
        },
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
      setErrorMsg(normalizeApiError(error).message);
    },
    onSettled: () => {
      setUploadProgress(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (documentId: string) => deleteStudentDocument(documentId),
    onMutate: (documentId) => {
      setErrorMsg(null);
      setStatusMsg(null);
      setPendingDeleteId(documentId);
    },
    onSuccess: async () => {
      setConfirmDeleteId(null);
      setErrorMsg(null);
      setStatusMsg('Personal document removed.');
      await queryClient.invalidateQueries({ queryKey: ['student', 'personal-documents'] });
    },
    onError: (error) => {
      setErrorMsg(normalizeApiError(error).message);
    },
    onSettled: () => {
      setPendingDeleteId(null);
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
    setDownloadingId(documentId);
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
      setErrorMsg(normalizeApiError(error).message);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--color-violet)]/15 bg-hero-mesh p-6 shadow-sm sm:flex-row sm:items-end sm:p-8">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs font-semibold text-[var(--color-royal-purple)]">Student Workspace</p>
            <Badge variant="primary" size="sm">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Private Account Only</span>
            </Badge>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl">
            Personal Document Vault
          </h1>
          <p className="text-sm text-muted-foreground">
            Store personal transcripts, IDs, or application PDFs privately. Never shared with
            college AI knowledge bases.
          </p>
        </div>
      </header>

      <Card className="border-border p-5 shadow-card sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {statusMsg && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
            >
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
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
                className="min-h-10"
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
                aria-describedby="personal-doc-file-hint"
                className="min-h-10 py-1.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-primary-tint file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary-strong"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setErrorMsg(null);
                }}
              />
              <p id="personal-doc-file-hint" className="text-xs text-muted-foreground">
                Accepted format: PDF (.pdf). Maximum file size: 10 MB.
                {selectedFile ? ` Selected: ${formatReadableFileSize(selectedFile.size)}` : ''}
              </p>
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
              className="min-h-10"
            />
          </div>

          {uploadMutation.isPending && uploadProgress !== null && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Uploading to Private Vault...</span>
                <span className="font-mono tabular-nums">{uploadProgress}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Document upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={uploadProgress}
                className="h-2 w-full overflow-hidden rounded-full bg-primary-tint"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${String(uploadProgress)}%` }}
                />
              </div>
            </div>
          )}

          <Button
            type="submit"
            isLoading={uploadMutation.isPending}
            className="min-h-10 bg-primary bg-none shadow-none hover:bg-primary-hover"
          >
            <UploadCloud className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Save to Private Vault
          </Button>
        </form>
      </Card>

      {docsQuery.isLoading ? (
        <LoadingIndicator variant="panel" label="Loading personal documents..." />
      ) : docsQuery.isError ? (
        <ErrorState
          title="Unable to load personal vault"
          message={normalizeApiError(docsQuery.error).message}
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
        <ul aria-label="Personal vault documents" className="space-y-3">
          {docsQuery.data.map((doc) => {
            const isConfirming = confirmDeleteId === doc.documentId;
            const isDeleting = pendingDeleteId === doc.documentId;
            const isDownloading = downloadingId === doc.documentId;

            return (
              <li key={doc.documentId}>
                <Card className="space-y-3 border-border p-4 shadow-card sm:p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText
                          className="h-4 w-4 shrink-0 text-primary"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <p className="wrap-break-word font-semibold text-foreground">{doc.title}</p>
                        <Badge variant="primary" size="sm">
                          Private
                        </Badge>
                      </div>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {doc.filename} · {formatReadableFileSize(doc.fileSizeBytes)} · Added{' '}
                        {formatProfileDate(doc.createdAt)}
                      </p>
                      {doc.notes && <p className="text-xs text-muted-foreground">{doc.notes}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isDownloading || isDeleting}
                        onClick={() => {
                          void handleDownload(doc.documentId, doc.filename);
                        }}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{isDownloading ? 'Downloading...' : 'Download'}</span>
                      </button>

                      {!isConfirming && (
                        <button
                          type="button"
                          disabled={isDeleting || isDownloading}
                          aria-label={`Delete personal document ${doc.title}`}
                          onClick={() => {
                            setConfirmDeleteId(doc.documentId);
                          }}
                          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:border-red-200 hover:bg-red-50 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                        >
                          <Trash2
                            className="h-3.5 w-3.5 text-destructive"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isConfirming && (
                    <div
                      role="alertdialog"
                      aria-label={`Confirm removing ${doc.title}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/75 px-3.5 py-2.5 text-xs text-red-900"
                    >
                      <span className="font-medium">
                        Permanently remove &ldquo;{doc.title}&rdquo; from your private vault?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => {
                            deleteMutation.mutate(doc.documentId);
                          }}
                          className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] bg-destructive px-3.5 text-xs font-medium text-white transition-colors hover:bg-red-800 disabled:opacity-50"
                        >
                          {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => {
                            setConfirmDeleteId(null);
                          }}
                          className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
