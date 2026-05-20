import {
  BlobServiceClient,
  StorageSharedKeyCredential,
  BlobSASPermissions,
  generateBlobSASQueryParameters,
} from '@azure/storage-blob';
import { envConfig } from '../config/env.js';

/** True when the API can upload blobs and mint read SAS tokens. */
export function isAzureBlobStorageConfigured(): boolean {
  return Boolean(
    envConfig.AZURE_STORAGE_ACCOUNT &&
    envConfig.AZURE_STORAGE_KEY &&
    envConfig.AZURE_STORAGE_CONTAINER,
  );
}

// Storage credential is shared by upload, delete, and SAS minting.
function credential() {
  if (!isAzureBlobStorageConfigured()) return null;
  return new StorageSharedKeyCredential(
    envConfig.AZURE_STORAGE_ACCOUNT,
    envConfig.AZURE_STORAGE_KEY,
  );
}

function accountNameFromBlobUrl(blobUrl: string): string | null {
  try {
    const match = new URL(blobUrl).hostname.match(/^([^.]+)\.blob\.core\.windows\.net$/i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function containerClient() {
  const cred = credential();
  if (!cred) return null;
  const svc = new BlobServiceClient(
    `https://${envConfig.AZURE_STORAGE_ACCOUNT}.blob.core.windows.net`,
    cred,
  );
  return svc.getContainerClient(envConfig.AZURE_STORAGE_CONTAINER);
}

// Stores the raw blob URL (no SAS). Persist this in DB; mint a fresh SAS at
// dispatch time so retries past the SAS lifetime still work.
export async function uploadBlob(buffer: Buffer, path: string, contentType: string): Promise<string | null> {
  const container = containerClient();
  if (!container) {
    console.warn(`[BlobStorage] Azure not configured. Skipping upload for: ${path}`);
    return null;
  }
  const blob = container.getBlockBlobClient(path);
  await blob.uploadData(buffer, { blobHTTPHeaders: { blobContentType: contentType } });
  return blob.url;
}

// Mint a short-lived read SAS for an existing blob URL. Default TTL is 30
// minutes — long enough for the AI pipeline to download + parse, short enough
// to limit the credential window.
export function generateReadSasForUrl(blobUrl: string, ttlMinutes = 30): string {
  const cred = credential();
  if (!cred) return blobUrl; // local dev without Azure — no SAS to add

  // Guard: reject non-URL values (e.g. seed-data placeholders like "blob_url_8").
  // Returning the raw value mirrors the no-Azure-credentials no-op path and
  // prevents a TypeError from surfacing as a 500.
  let url: URL;
  try {
    url = new URL(blobUrl);
  } catch {
    console.warn(`[BlobStorage] generateReadSasForUrl: "${blobUrl}" is not a valid URL — skipping SAS generation.`);
    return blobUrl;
  }

  const urlAccount = accountNameFromBlobUrl(blobUrl);
  if (urlAccount && urlAccount.toLowerCase() !== envConfig.AZURE_STORAGE_ACCOUNT.toLowerCase()) {
    console.warn(
      `[BlobStorage] Cannot sign URL for account "${urlAccount}" — AZURE_STORAGE_ACCOUNT is "${envConfig.AZURE_STORAGE_ACCOUNT}".`,
    );
    return blobUrl;
  }

  // Path looks like /<container>/<path/to/blob>. Strip the container prefix.
  const containerPrefix = `/${envConfig.AZURE_STORAGE_CONTAINER}/`;
  const blobName = decodeURIComponent(url.pathname.replace(containerPrefix, ''));
  if (!blobName) {
    console.warn(`[BlobStorage] Could not resolve blob name from URL path: ${url.pathname}`);
    return blobUrl;
  }

  const now = Date.now();
  const sas = generateBlobSASQueryParameters(
    {
      containerName: envConfig.AZURE_STORAGE_CONTAINER,
      blobName,
      permissions: BlobSASPermissions.parse('r'),
      // Slight back-date avoids 403 when API host clock is slightly behind Azure.
      startsOn: new Date(now - 5 * 60 * 1000),
      expiresOn: new Date(now + ttlMinutes * 60 * 1000),
    },
    cred,
  ).toString();

  // Drop any pre-existing query string on the input so we don't end up with
  // ?old_sas?new_sas. Older rows may carry a SAS from a prior version of the
  // upload code; pre-signed URLs from other callers would also have one.
  const cleanUrl = blobUrl.split('?')[0];
  return `${cleanUrl}?${sas}`;
}

export type BlobUrlFields = {
  resume_blob_url?: string | null;
  audio_blob_url?: string | null;
};

/** Attach short-lived read SAS tokens before returning blob URLs to clients. */
export function signBlobUrlsForClient<T extends BlobUrlFields>(record: T, ttlMinutes = 60): T {
  const signed = { ...record };
  if (signed.resume_blob_url) {
    signed.resume_blob_url = generateReadSasForUrl(signed.resume_blob_url, ttlMinutes);
  }
  if (signed.audio_blob_url) {
    signed.audio_blob_url = generateReadSasForUrl(signed.audio_blob_url, ttlMinutes);
  }
  return signed;
}

export type ResumeDownloadErrorCode =
  | 'RESUME_MISSING'
  | 'RESUME_INVALID'
  | 'RESUME_NOT_FOUND'
  | 'RESUME_STORAGE_UNAVAILABLE'
  | 'RESUME_ACCESS_DENIED'
  | 'RESUME_DOWNLOAD_FAILED';

export type ResumeDownloadResult =
  | { ok: true; buffer: Buffer; contentType: string }
  | { ok: false; code: ResumeDownloadErrorCode; message: string };

function isHttpBlobUrl(blobUrl: string): boolean {
  try {
    const parsed = new URL(blobUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function blobNameFromStoredUrl(blobUrl: string): string | null {
  try {
    const containerPrefix = `/${envConfig.AZURE_STORAGE_CONTAINER}/`;
    const blobName = decodeURIComponent(new URL(blobUrl).pathname.replace(containerPrefix, ''));
    return blobName || null;
  } catch {
    return null;
  }
}

/** Pre-flight checks before calling Azure — used by controller and tests. */
export function resolveResumeDownloadPreflight(blobUrl: string | null | undefined): ResumeDownloadResult | null {
  if (!blobUrl?.trim()) {
    return {
      ok: false,
      code: 'RESUME_MISSING',
      message: 'This candidate has not uploaded a resume yet.',
    };
  }
  if (!isHttpBlobUrl(blobUrl)) {
    return {
      ok: false,
      code: 'RESUME_INVALID',
      message: 'The resume file reference is invalid. Please ask the candidate to re-upload their resume.',
    };
  }
  if (!isAzureBlobStorageConfigured()) {
    return {
      ok: false,
      code: 'RESUME_STORAGE_UNAVAILABLE',
      message: 'Resume viewing is temporarily unavailable. Please try again later or contact your administrator.',
    };
  }
  const blobName = blobNameFromStoredUrl(blobUrl.split('?')[0]);
  if (!blobName) {
    return {
      ok: false,
      code: 'RESUME_INVALID',
      message: 'The resume file reference is invalid. Please ask the candidate to re-upload their resume.',
    };
  }
  return null;
}

/** Download resume bytes from private blob storage for recruiter proxy viewing. */
export async function downloadResumeBlob(blobUrl: string): Promise<ResumeDownloadResult> {
  const preflight = resolveResumeDownloadPreflight(blobUrl);
  if (preflight) return preflight;

  const container = containerClient();
  if (!container) {
    return {
      ok: false,
      code: 'RESUME_STORAGE_UNAVAILABLE',
      message: 'Resume viewing is temporarily unavailable. Please try again later or contact your administrator.',
    };
  }

  const cleanUrl = blobUrl.split('?')[0];
  const blobName = blobNameFromStoredUrl(cleanUrl)!;
  const blob = container.getBlockBlobClient(blobName);

  try {
    const download = await blob.download();
    if (!download.readableStreamBody) {
      return {
        ok: false,
        code: 'RESUME_DOWNLOAD_FAILED',
        message: 'We could not open this resume right now. Please try again in a few minutes.',
      };
    }

    const chunks: Buffer[] = [];
    for await (const chunk of download.readableStreamBody) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const buffer = Buffer.concat(chunks);
    if (buffer.length === 0) {
      return {
        ok: false,
        code: 'RESUME_NOT_FOUND',
        message: 'This resume file could not be found. It may have been removed or not uploaded correctly.',
      };
    }

    return {
      ok: true,
      buffer,
      contentType: download.contentType || 'application/pdf',
    };
  } catch (error: unknown) {
    const statusCode =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number((error as { statusCode?: number }).statusCode)
        : undefined;

    if (statusCode === 404) {
      return {
        ok: false,
        code: 'RESUME_NOT_FOUND',
        message: 'This resume file could not be found. It may have been removed or not uploaded correctly.',
      };
    }
    if (statusCode === 403) {
      return {
        ok: false,
        code: 'RESUME_ACCESS_DENIED',
        message: 'You do not have permission to view this resume. Please contact your administrator.',
      };
    }

    console.error('[BlobStorage] downloadResumeBlob failed:', error);
    return {
      ok: false,
      code: 'RESUME_DOWNLOAD_FAILED',
      message: 'We could not open this resume right now. Please try again in a few minutes.',
    };
  }
}

function httpStatusForResumeError(code: ResumeDownloadErrorCode): number {
  switch (code) {
    case 'RESUME_MISSING':
    case 'RESUME_NOT_FOUND':
    case 'RESUME_INVALID':
      return 404;
    case 'RESUME_ACCESS_DENIED':
      return 403;
    case 'RESUME_STORAGE_UNAVAILABLE':
      return 503;
    default:
      return 502;
  }
}

export function resumeErrorPayload(result: Extract<ResumeDownloadResult, { ok: false }>) {
  return {
    error: result.message,
    code: result.code,
    statusCode: httpStatusForResumeError(result.code),
  };
}

export async function deleteBlob(url: string): Promise<boolean> {
  const container = containerClient();
  if (!container || !url) return false;
  try {
    const urlObj = new URL(url);
    const path = decodeURIComponent(urlObj.pathname.replace(`/${envConfig.AZURE_STORAGE_CONTAINER}/`, ''));
    await container.getBlockBlobClient(path).deleteIfExists();
    return true;
  } catch (error) {
    console.error(`[BlobStorage] Failed to delete blob ${url}:`, error);
    return false;
  }
}
