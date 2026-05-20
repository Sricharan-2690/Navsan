import axios from 'axios';
import { isRecord, pickString } from '@/shared/lib/record';

export class ApiRequestError extends Error {
  status?: number;
  body?: unknown;
  code?: string;

  constructor(message: string, options?: { status?: number; body?: unknown; code?: string }) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = options?.status;
    this.body = options?.body;
    this.code = options?.code;
  }
}

export function toApiRequestError(error: unknown): ApiRequestError {
  if (error instanceof ApiRequestError) return error;
  if (axios.isAxiosError(error)) {
    const body = error.response?.data;
    const status = error.response?.status;
    if (isRecord(body)) {
      const nested = isRecord(body.error) ? body.error : body;
      const code = pickString(body, 'code') ?? pickString(nested, 'code');
      const message =
        pickString(nested, 'message', 'error') ??
        pickString(body, 'message', 'error') ??
        error.message;
      return new ApiRequestError(message, { status, body, code });
    }
    return new ApiRequestError(error.message || 'Request failed', { status, body });
  }
  if (error instanceof Error) return new ApiRequestError(error.message);
  return new ApiRequestError('Unexpected request failure');
}
