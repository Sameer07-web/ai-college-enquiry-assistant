import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type SubmitEvent } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  getEligibleAdminMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/services/api/apiErrors';
import {
  deleteCollegeDocument,
  type DocumentCategory,
  type DocumentSummary,
  downloadCollegeDocumentBlob,
  listCollegeDocuments,
  reprocessCollegeDocument,
  uploadCollegeDocument,
} from '@/services/api/documentsApi';
import { fetchCollegeSubscription } from '@/services/api/adminApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

const CATEGORIES: readonly DocumentCategory[] = [
  'GENERAL',
  'ADMISSIONS',
  'COURSES',
  'FEES',
  'SCHOLARSHIPS',
  'HOSTEL',
];

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function DocumentUploadPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const eligibleMemberships = getEligibleAdminMemberships(user, true);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const activeMembership = resolvePrimaryAdminMembership(user, {
    requireCollegeAdmin: true,
    selectedCollegeId,
  });
  const collegeSlug = activeMembership?.collegeId ?? '';

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('GENERAL');
  const [clientError, setClientError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const docsQuery = useQuery({
    queryKey: ['admin', 'documents', collegeSlug],
    queryFn: () => listCollegeDocuments(collegeSlug),
    enabled: Boolean(collegeSlug),
  });

  const subscriptionQuery = useQuery({
    queryKey: ['admin', 'subscription', collegeSlug],
    queryFn: () => fetchCollegeSubscription(collegeSlug),
    enabled: Boolean(collegeSlug),
    retry: false,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'documents', collegeSlug] });

  const uploadMutation = useMutation({
    mutationFn: ({ file, cat }: { file: File; cat: DocumentCategory }) =>
      uploadCollegeDocument(collegeSlug, file, cat),
    onSuccess: async (doc) => {
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setClientError(null);
      setDownloadError(null);
      setSuccessMsg(`"${doc.filename}" uploaded and indexed (${String(doc.chunkCount)} chunks).`);
      await invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (documentId: string) => deleteCollegeDocument(collegeSlug, documentId),
    onSuccess: invalidate,
  });

  const reprocessMutation = useMutation({
    mutationFn: (documentId: string) => reprocessCollegeDocument(collegeSlug, documentId),
    onSuccess: invalidate,
  });

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setClientError(null);
    setDownloadError(null);
    setSuccessMsg(null);

    if (!selectedFile) {
      setClientError('Please select a PDF file to upload.');
      return;
    }
    const isPdf =
      selectedFile.type === 'application/pdf' || selectedFile.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setClientError('Only PDF files (.pdf) are supported.');
      return;
    }
    if (selectedFile.size <= 0 || selectedFile.size > MAX_PDF_BYTES) {
      setClientError('File size must be greater than 0 and at most 10 MB.');
      return;
    }
    uploadMutation.mutate({ file: selectedFile, cat: category });
  };

  const handleDownload = async (doc: DocumentSummary) => {
    setDownloadError(null);
    setDownloadingId(doc.documentId);
    try {
      const { blob, filename } = await downloadCollegeDocumentBlob(collegeSlug, doc.documentId);
      const resolvedFilename = filename || doc.filename || 'document.pdf';
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = resolvedFilename;
        anchor.click();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.status === 401) {
          setDownloadError(
            'Your session has expired. Please sign in again to download this document.',
          );
          return;
        }
        if (error.status === 403) {
          setDownloadError('You do not have permission to download this college document.');
          return;
        }
        if (error.status === 404) {
          setDownloadError('This document could not be found on the server.');
          return;
        }
        setDownloadError(error.message);
        return;
      }
      setDownloadError('Unable to download document right now.');
    } finally {
      setDownloadingId(null);
    }
  };

  const serverError =
    (uploadMutation.error instanceof Error && uploadMutation.error.message) ||
    (deleteMutation.error instanceof Error && deleteMutation.error.message) ||
    (reprocessMutation.error instanceof Error && reprocessMutation.error.message) ||
    null;

  const docs = docsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Knowledge Base"
        badge={
          <Badge variant="primary" size="sm">
            {docs.length} File(s)
          </Badge>
        }
        title="Knowledge-Base Documents"
        description={`Upload official PDF prospectuses, fee schedules, and policies for ${collegeSlug}.`}
        actions={
          eligibleMemberships.length > 1 ? (
            <Select
              aria-label="Active college workspace"
              size="sm"
              value={collegeSlug}
              onChange={(e) => {
                setSelectedCollegeId(e.target.value);
                setDownloadError(null);
              }}
            >
              {eligibleMemberships.map((m) => (
                <option key={m.collegeId} value={m.collegeId}>
                  {m.collegeName}
                </option>
              ))}
            </Select>
          ) : undefined
        }
      />

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-foreground">Upload PDF Document</h2>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3 sm:items-end">
          {(clientError || serverError) && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 sm:col-span-3"
            >
              {clientError ?? serverError}
            </div>
          )}
          {successMsg && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 sm:col-span-3"
            >
              {successMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="kb-pdf-file" className="block text-xs font-semibold text-foreground">
              PDF File (max 10 MB)
            </label>
            <Input
              ref={fileInputRef}
              id="kb-pdf-file"
              type="file"
              accept="application/pdf,.pdf"
              className="py-1.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-primary-tint file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary-strong"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] ?? null);
                setClientError(null);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="kb-category" className="block text-xs font-semibold text-foreground">
              Category
            </label>
            <Select
              id="kb-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as DocumentCategory);
              }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <Button type="submit" isLoading={uploadMutation.isPending}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload &amp; Index
          </Button>
        </form>
      </Card>

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">Indexed Knowledge Base</h2>
          {subscriptionQuery.data && (
            <Badge variant="neutral" size="sm">
              {subscriptionQuery.data.currentDocuments} / {subscriptionQuery.data.maxDocuments} docs
              · {(subscriptionQuery.data.currentStorageBytes / (1024 * 1024)).toFixed(1)} /{' '}
              {subscriptionQuery.data.maxStorageMb} MB
            </Badge>
          )}
        </div>
        {(downloadError || deleteMutation.isError || reprocessMutation.isError) && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {downloadError ??
              (deleteMutation.error instanceof Error
                ? deleteMutation.error.message
                : reprocessMutation.error instanceof Error
                  ? reprocessMutation.error.message
                  : 'Document operation failed.')}
          </div>
        )}
        {docsQuery.isLoading ? (
          <LoadingIndicator variant="panel" label="Loading documents..." />
        ) : docsQuery.isError ? (
          <ErrorState
            title="Could not load documents"
            message="Unable to fetch your college knowledge base."
            onRetry={() => {
              void docsQuery.refetch();
            }}
          />
        ) : docs.length === 0 ? (
          <EmptyState
            title="No documents uploaded"
            description="Upload a PDF above to power the AI Enquiry Assistant for your college."
          />
        ) : (
          <div className="divide-y divide-border">
            {docs.map((doc) => (
              <div
                key={doc.documentId}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
                    <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{doc.filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {doc.category} · {doc.pageCount} page(s) · {doc.chunkCount} chunk(s)
                    </p>
                    {doc.status === 'FAILED' && doc.errorMessage && (
                      <p className="mt-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs text-red-700">
                        {doc.errorMessage}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={getStatusBadgeVariant(doc.status)}>{doc.status}</Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Download ${doc.filename}`}
                    isLoading={downloadingId === doc.documentId}
                    onClick={() => {
                      void handleDownload(doc);
                    }}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Reprocess ${doc.filename}`}
                    onClick={() => {
                      reprocessMutation.mutate(doc.documentId);
                    }}
                    disabled={reprocessMutation.isPending}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reprocess
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Delete ${doc.filename}`}
                    onClick={() => {
                      deleteMutation.mutate(doc.documentId);
                    }}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
