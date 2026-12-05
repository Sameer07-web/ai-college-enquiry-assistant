import axios from 'axios';
import type { ApiResponse, ValidationErrorDetail } from './apiTypes';

export type ApiErrorCode =
  'NETWORK_ERROR' | 'TIMEOUT' | 'VALIDATION_ERROR' | 'HTTP_ERROR' | 'UNEXPECTED_ERROR';

export interface NormalizedApiError {
  status: number | null;
  code: ApiErrorCode;
  message: string;
  validationErrors: ValidationErrorDetail[];
  timestamp?: string;
}

export class ApiClientError extends Error implements NormalizedApiError {
  readonly status: number | null;
  readonly code: ApiErrorCode;
  readonly validationErrors: ValidationErrorDetail[];
  readonly timestamp?: string;

  constructor(details: NormalizedApiError) {
    super(details.message);
    this.name = 'ApiClientError';
    this.status = details.status;
    this.code = details.code;
    this.validationErrors = details.validationErrors;
    this.timestamp = details.timestamp;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidationErrorDetail(value: unknown): value is ValidationErrorDetail {
  return (
    isRecord(value) &&
    typeof value.field === 'string' &&
    typeof value.message === 'string' &&
    'rejectedValue' in value
  );
}

function extractValidationErrors(payload: unknown): ValidationErrorDetail[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  return payload.filter(isValidationErrorDetail);
}

function isApiErrorEnvelope(value: unknown): value is ApiResponse<unknown> {
  return (
    isRecord(value) &&
    typeof value.success === 'boolean' &&
    typeof value.message === 'string' &&
    'data' in value
  );
}

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') {
      return new ApiClientError({
        status: null,
        code: 'TIMEOUT',
        message: 'The request timed out. Please try again.',
        validationErrors: [],
      });
    }

    if (!error.response) {
      return new ApiClientError({
        status: null,
        code: 'NETWORK_ERROR',
        message: 'Unable to reach the backend service. Verify the server is running and try again.',
        validationErrors: [],
      });
    }

    const status = error.response.status;
    const data: unknown = error.response.data;

    if (isApiErrorEnvelope(data)) {
      const validationErrors = extractValidationErrors(data.data);
      return new ApiClientError({
        status,
        code: validationErrors.length > 0 ? 'VALIDATION_ERROR' : 'HTTP_ERROR',
        message: data.message || `Request failed with status ${String(status)}`,
        validationErrors,
        timestamp: typeof data.timestamp === 'string' ? data.timestamp : undefined,
      });
    }

    const fallbackMessage =
      isRecord(data) && typeof data.message === 'string' && data.message.trim().length > 0
        ? data.message
        : error.message || `Request failed with status ${String(status)}`;

    return new ApiClientError({
      status,
      code: 'HTTP_ERROR',
      message: fallbackMessage,
      validationErrors: [],
    });
  }

  if (error instanceof Error) {
    return new ApiClientError({
      status: null,
      code: 'UNEXPECTED_ERROR',
      message: error.message || 'An unexpected error occurred.',
      validationErrors: [],
    });
  }

  return new ApiClientError({
    status: null,
    code: 'UNEXPECTED_ERROR',
    message: 'An unexpected error occurred.',
    validationErrors: [],
  });
}
