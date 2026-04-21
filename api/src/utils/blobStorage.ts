import { BlobServiceClient } from '@azure/storage-blob';
import { envConfig } from '../config/env.js';

export async function uploadBlob(buffer: Buffer, path: string, contentType: string): Promise<string | null> {
  const { AZURE_STORAGE_ACCOUNT, AZURE_STORAGE_KEY, AZURE_STORAGE_CONTAINER } = envConfig;

  // Graceful fallback for local dev without Azure
  if (!AZURE_STORAGE_ACCOUNT || !AZURE_STORAGE_KEY) {
    console.warn(`[BlobStorage] Azure not configured. Skipping upload for: ${path}`);
    return null;
  }

  const connectionString = `DefaultEndpointsProtocol=https;AccountName=${AZURE_STORAGE_ACCOUNT};AccountKey=${AZURE_STORAGE_KEY};EndpointSuffix=core.windows.net`;
  const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
  const container = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);
  
  const blobClient = container.getBlockBlobClient(path);
  await blobClient.uploadData(buffer, { blobHTTPHeaders: { blobContentType: contentType } });
  
  return blobClient.url;
}

export async function deleteBlob(url: string): Promise<boolean> {
  const { AZURE_STORAGE_ACCOUNT, AZURE_STORAGE_KEY, AZURE_STORAGE_CONTAINER } = envConfig;
  if (!AZURE_STORAGE_ACCOUNT || !AZURE_STORAGE_KEY || !url) return false;

  try {
    const connectionString = `DefaultEndpointsProtocol=https;AccountName=${AZURE_STORAGE_ACCOUNT};AccountKey=${AZURE_STORAGE_KEY};EndpointSuffix=core.windows.net`;
    const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
    const container = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);

    // Extract blob path from url
    // URL format: https://<account>.blob.core.windows.net/<container>/<path>
    const urlObj = new URL(url);
    const path = decodeURIComponent(urlObj.pathname.replace(`/${AZURE_STORAGE_CONTAINER}/`, ''));

    const blobClient = container.getBlockBlobClient(path);
    await blobClient.deleteIfExists();
    return true;
  } catch (error) {
    console.error(`[BlobStorage] Failed to delete blob ${url}:`, error);
    return false;
  }
}
