import axios from 'axios';

/**
 * Structured API failure for React Query / UI — preserves HTTP status + body when available.
 */
export class ApiRequestError extends Error {
  readonly status: number | undefined;
  readonly body: unknown;

  constructor(
    message: string,
    options?: { status?: number; body?: unknown; cause?: unknown },
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = options?.status;
    this.body = options?.body;
    if (options?.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}

function messageFromResponseData(data: unknown): string | undefined {
  if (data == null) return undefined;
  if (typeof data === 'string') return data;
  if (typeof data === 'object' && 'message' in data) {
    const m = (data as { message: unknown }).message;
    if (typeof m === 'string') return m;
    if (Array.isArray(m) && m.every((x) => typeof x === 'string')) {
      return m.join(', ');
    }
  }
  if (typeof data === 'object' && 'error' in data) {
    const e = (data as { error: unknown }).error;
    if (typeof e === 'string') return e;
  }
  return undefined;
}

/** Turn Axios/network failures into ApiRequestError so UI can show status + message. */
export function toApiRequestError(error: unknown): ApiRequestError {
  if (error instanceof ApiRequestError) return error;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data;
    const msg =
      messageFromResponseData(data) ||
      error.message ||
      'Request failed';
    return new ApiRequestError(msg, {
      status,
      body: data,
      cause: error,
    });
  }
  if (error instanceof Error) {
    return new ApiRequestError(error.message, { cause: error });
  }
  return new ApiRequestError('An unexpected error occurred');
}

export function getErrorMessage(error: unknown): string {
  return toApiRequestError(error).message;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
