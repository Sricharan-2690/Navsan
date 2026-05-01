import {
  BlobServiceClient,
  StorageSharedKeyCredential,
  BlobSASPermissions,
  generateBlobSASQueryParameters,
} from '@azure/storage-blob';
import { envConfig } from '../config/env.js';

// Storage credential is shared by upload, delete, and SAS minting.
function credential() {
  const { AZURE_STORAGE_ACCOUNT, AZURE_STORAGE_KEY } = envConfig;
  if (!AZURE_STORAGE_ACCOUNT || !AZURE_STORAGE_KEY) return null;
  return new StorageSharedKeyCredential(AZURE_STORAGE_ACCOUNT, AZURE_STORAGE_KEY);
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

  const url = new URL(blobUrl);
  // Path looks like /<container>/<path/to/blob>. Strip the container prefix.
  const containerPrefix = `/${envConfig.AZURE_STORAGE_CONTAINER}/`;
  const blobName = decodeURIComponent(url.pathname.replace(containerPrefix, ''));

  const sas = generateBlobSASQueryParameters(
    {
      containerName: envConfig.AZURE_STORAGE_CONTAINER,
      blobName,
      permissions: BlobSASPermissions.parse('r'),
      startsOn: new Date(),
      expiresOn: new Date(Date.now() + ttlMinutes * 60 * 1000),
    },
    cred,
  ).toString();

  // Drop any pre-existing query string on the input so we don't end up with
  // ?old_sas?new_sas. Older rows may carry a SAS from a prior version of the
  // upload code; pre-signed URLs from other callers would also have one.
  const cleanUrl = blobUrl.split('?')[0];
  return `${cleanUrl}?${sas}`;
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
