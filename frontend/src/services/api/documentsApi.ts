import type { ApiResponse } from './apiTypes';
import { ensureCsrfToken } from './authApi';
import { httpClient, unwrapApiResponse } from './httpClient';

export type DocumentCategory =
  'ADMISSIONS' | 'COURSES' | 'FEES' | 'SCHOLARSHIPS' | 'HOSTEL' | 'GENERAL';

export interface DocumentSummary {
  documentId: string;
  collegeId: string;
  filename: string;
  contentType: string;
  fileSizeBytes: number;
  contentHash: string;
  category: DocumentCategory;
  status: 'PENDING' | 'PROCESSING' | 'INDEXED' | 'FAILED';
  pageCount: number;
  chunkCount: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function listCollegeDocuments(collegeSlug: string): Promise<DocumentSummary[]> {
  const response = await httpClient.get<ApiResponse<DocumentSummary[]>>(
    `/colleges/${encodeURIComponent(collegeSlug)}/documents`,
  );
  return unwrapApiResponse(response.data);
}

export async function uploadCollegeDocument(
  collegeSlug: string,
  file: File,
  category: DocumentCategory,
): Promise<DocumentSummary> {
  await ensureCsrfToken();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('category', category);

  const response = await httpClient.post<ApiResponse<DocumentSummary>>(
    `/colleges/${encodeURIComponent(collegeSlug)}/documents`,
    formData,
    {
      headers: {
        'Content-Type': undefined,
      },
    },
  );
  return unwrapApiResponse(response.data);
}

export async function reprocessCollegeDocument(
  collegeSlug: string,
  documentId: string,
): Promise<DocumentSummary> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<DocumentSummary>>(
    `/colleges/${encodeURIComponent(collegeSlug)}/documents/${encodeURIComponent(documentId)}/reprocess`,
  );
  return unwrapApiResponse(response.data);
}

export async function deleteCollegeDocument(
  collegeSlug: string,
  documentId: string,
): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.delete<ApiResponse<null>>(
    `/colleges/${encodeURIComponent(collegeSlug)}/documents/${encodeURIComponent(documentId)}`,
  );
  unwrapApiResponse(response.data);
}

export interface DownloadedDocumentFile {
  blob: Blob;
  filename: string | null;
}

export function extractFilenameFromDisposition(disposition?: string): string | null {
  if (!disposition) {
    return null;
  }

  const utf8Match = /filename\*\s*=\s*UTF-8''([^;\r\n]+)/i.exec(disposition);
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''));
      const base = decoded.split(/[\\/]/).pop()?.trim();
      if (base) {
        return base;
      }
    } catch {
      // Fall back to standard filename parameter below.
    }
  }

  const basicMatch = /filename\s*=\s*(?:"([^"\r\n]+)"|([^;\r\n]+))/i.exec(disposition);
  const rawName = basicMatch?.[1] ?? basicMatch?.[2];
  if (!rawName) {
    return null;
  }
  const base = rawName.trim().replace(/^"|"$/g, '').split(/[\\/]/).pop()?.trim();
  return base && base.length > 0 ? base : null;
}

export async function downloadCollegeDocumentBlob(
  collegeSlug: string,
  documentId: string,
): Promise<DownloadedDocumentFile> {
  const response = await httpClient.get<Blob>(
    `/colleges/${encodeURIComponent(collegeSlug)}/documents/${encodeURIComponent(documentId)}/download`,
    {
      responseType: 'blob',
    },
  );
  const headersRecord = response.headers as Record<string, unknown>;
  const rawDisposition = headersRecord['content-disposition'];
  const filename =
    typeof rawDisposition === 'string' ? extractFilenameFromDisposition(rawDisposition) : null;
  return {
    blob: response.data,
    filename,
  };
}
