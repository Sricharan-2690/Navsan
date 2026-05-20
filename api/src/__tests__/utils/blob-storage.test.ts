import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
  AZURE_STORAGE_ACCOUNT: '' as string,
  AZURE_STORAGE_KEY: '' as string,
  AZURE_STORAGE_CONTAINER: 'talentbridge',
}));

vi.mock('../../config/env.js', () => ({
  envConfig: mockEnv,
}));

import {
  generateReadSasForUrl,
  isAzureBlobStorageConfigured,
  resolveResumeDownloadPreflight,
  resumeErrorPayload,
  signBlobUrlsForClient,
} from '../../utils/blobStorage.js';

const SAMPLE_BLOB_URL =
  'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/job-1/resume/candidate_resume.pdf';

/** Non-secret dummy key — used only to exercise local SAS generation (no Azure network calls). */
const DUMMY_ACCOUNT_KEY = 'dGVzdGtleXRlc3RrZXl0ZXN0a2V5dGVzdGtleTEyMzQ1Ng==';

function configureAzureCredentials(account = 'devtbstorage', key = DUMMY_ACCOUNT_KEY) {
  mockEnv.AZURE_STORAGE_ACCOUNT = account;
  mockEnv.AZURE_STORAGE_KEY = key;
  mockEnv.AZURE_STORAGE_CONTAINER = 'talentbridge';
}

function clearAzureCredentials() {
  mockEnv.AZURE_STORAGE_ACCOUNT = '';
  mockEnv.AZURE_STORAGE_KEY = '';
  mockEnv.AZURE_STORAGE_CONTAINER = '';
}

describe('Blob storage SAS signing', () => {
  beforeEach(() => {
    clearAzureCredentials();
    vi.restoreAllMocks();
  });

  describe('isAzureBlobStorageConfigured', () => {
    it('returns true when account, key, and container are all set (positive)', () => {
      configureAzureCredentials();
      expect(isAzureBlobStorageConfigured()).toBe(true);
    });

    it('returns false when account is missing (negative)', () => {
      mockEnv.AZURE_STORAGE_KEY = DUMMY_ACCOUNT_KEY;
      expect(isAzureBlobStorageConfigured()).toBe(false);
    });

    it('returns false when key is missing (negative)', () => {
      mockEnv.AZURE_STORAGE_ACCOUNT = 'devtbstorage';
      expect(isAzureBlobStorageConfigured()).toBe(false);
    });

    it('returns false when container is missing (negative)', () => {
      mockEnv.AZURE_STORAGE_ACCOUNT = 'devtbstorage';
      mockEnv.AZURE_STORAGE_KEY = DUMMY_ACCOUNT_KEY;
      mockEnv.AZURE_STORAGE_CONTAINER = '';
      expect(isAzureBlobStorageConfigured()).toBe(false);
    });

    it('returns false when both credentials are empty (neutral)', () => {
      expect(isAzureBlobStorageConfigured()).toBe(false);
    });
  });

  describe('generateReadSasForUrl', () => {
    it('returns the bare URL unchanged when Azure credentials are absent (negative)', () => {
      expect(generateReadSasForUrl(SAMPLE_BLOB_URL)).toBe(SAMPLE_BLOB_URL);
    });

    it('returns legacy seed placeholders unchanged (negative)', () => {
      configureAzureCredentials();
      expect(generateReadSasForUrl('blob_url_9')).toBe('blob_url_9');
    });

    it('returns invalid strings unchanged without throwing (negative)', () => {
      configureAzureCredentials();
      expect(generateReadSasForUrl('not-a-url')).toBe('not-a-url');
    });

    it('returns the URL unchanged when blob host account does not match configured account (edge)', () => {
      configureAzureCredentials('otheraccount');
      const foreignAccountUrl =
        'https://devtbstorage.blob.core.windows.net/talentbridge/tenant/job/resume/file.pdf';
      expect(generateReadSasForUrl(foreignAccountUrl)).toBe(foreignAccountUrl);
    });

    it('returns the URL unchanged when the blob path resolves to empty (edge)', () => {
      configureAzureCredentials();
      const containerRootUrl = 'https://devtbstorage.blob.core.windows.net/talentbridge/';
      expect(generateReadSasForUrl(containerRootUrl)).toBe(containerRootUrl);
    });

    it('appends a read SAS query string when credentials are configured (positive)', () => {
      configureAzureCredentials();
      const signed = generateReadSasForUrl(SAMPLE_BLOB_URL, 60);
      expect(signed).toMatch(/^https:\/\//);
      expect(signed).toContain('sv=');
      expect(signed).toContain('sig=');
      expect(signed.startsWith(`${SAMPLE_BLOB_URL}?`)).toBe(true);
    });

    it('replaces an existing SAS instead of stacking query parameters (positive)', () => {
      configureAzureCredentials();
      const withOldSas = `${SAMPLE_BLOB_URL}?sv=old&sig=old`;
      const signed = generateReadSasForUrl(withOldSas, 30);
      expect(signed.startsWith(`${SAMPLE_BLOB_URL}?`)).toBe(true);
      expect(signed).not.toContain('sig=old');
      expect(signed).toContain('sig=');
    });

    it('preserves URL-encoded blob path segments when signing (edge)', () => {
      configureAzureCredentials();
      const encodedPathUrl =
        'https://devtbstorage.blob.core.windows.net/talentbridge/tenant/job/resume/file%20name.pdf';
      const signed = generateReadSasForUrl(encodedPathUrl);
      expect(signed).toContain('sig=');
    });

    it('accepts custom TTL minutes without changing the base blob path (neutral)', () => {
      configureAzureCredentials();
      const shortTtl = generateReadSasForUrl(SAMPLE_BLOB_URL, 15);
      const longTtl = generateReadSasForUrl(SAMPLE_BLOB_URL, 120);
      expect(shortTtl.split('?')[0]).toBe(longTtl.split('?')[0]);
      expect(shortTtl).toContain('se=');
      expect(longTtl).toContain('se=');
    });
  });

  describe('signBlobUrlsForClient', () => {
    it('signs resume and audio fields when credentials are present (positive)', () => {
      configureAzureCredentials();
      const signed = signBlobUrlsForClient({
        resume_blob_url: SAMPLE_BLOB_URL,
        audio_blob_url: SAMPLE_BLOB_URL.replace('/resume/', '/audio/'),
      });

      expect(signed.resume_blob_url).toContain('sig=');
      expect(signed.audio_blob_url).toContain('sig=');
    });

    it('leaves null blob fields untouched (neutral)', () => {
      configureAzureCredentials();
      const signed = signBlobUrlsForClient({
        resume_blob_url: null,
        audio_blob_url: null,
      });
      expect(signed.resume_blob_url).toBeNull();
      expect(signed.audio_blob_url).toBeNull();
    });

    it('does not mutate the input object (neutral)', () => {
      configureAzureCredentials();
      const input = { resume_blob_url: SAMPLE_BLOB_URL, audio_blob_url: null as string | null };
      const signed = signBlobUrlsForClient(input);
      expect(signed).not.toBe(input);
      expect(input.resume_blob_url).toBe(SAMPLE_BLOB_URL);
      expect(input.resume_blob_url).not.toContain('sig=');
    });

    it('returns unsigned resume when credentials are missing (negative)', () => {
      const signed = signBlobUrlsForClient({ resume_blob_url: SAMPLE_BLOB_URL });
      expect(signed.resume_blob_url).toBe(SAMPLE_BLOB_URL);
    });

    it('signs only audio when resume is absent (edge)', () => {
      configureAzureCredentials();
      const audioUrl = SAMPLE_BLOB_URL.replace('/resume/', '/audio/');
      const signed = signBlobUrlsForClient<{ resume_blob_url?: string; audio_blob_url?: string }>({ audio_blob_url: audioUrl });
      expect(signed.resume_blob_url).toBeUndefined();
      expect(signed.audio_blob_url).toContain('sig=');
    });
  });

  describe('resolveResumeDownloadPreflight', () => {
    it('returns RESUME_MISSING when blob url is empty (negative)', () => {
      const result = resolveResumeDownloadPreflight(null);
      expect(result).toMatchObject({ ok: false, code: 'RESUME_MISSING' });
    });

    it('returns RESUME_INVALID for legacy seed placeholders (negative)', () => {
      const result = resolveResumeDownloadPreflight('blob_url_9');
      expect(result).toMatchObject({ ok: false, code: 'RESUME_INVALID' });
    });

    it('returns RESUME_STORAGE_UNAVAILABLE without credentials (neutral)', () => {
      const result = resolveResumeDownloadPreflight(SAMPLE_BLOB_URL);
      expect(result).toMatchObject({ ok: false, code: 'RESUME_STORAGE_UNAVAILABLE' });
    });

    it('returns null when credentials and URL are valid (positive)', () => {
      configureAzureCredentials();
      expect(resolveResumeDownloadPreflight(SAMPLE_BLOB_URL)).toBeNull();
    });
  });

  describe('resumeErrorPayload', () => {
    it('maps RESUME_NOT_FOUND to HTTP 404 (positive)', () => {
      const payload = resumeErrorPayload({
        ok: false,
        code: 'RESUME_NOT_FOUND',
        message: 'missing file',
      });
      expect(payload.statusCode).toBe(404);
      expect(payload.code).toBe('RESUME_NOT_FOUND');
    });

    it('maps RESUME_STORAGE_UNAVAILABLE to HTTP 503 (neutral)', () => {
      const payload = resumeErrorPayload({
        ok: false,
        code: 'RESUME_STORAGE_UNAVAILABLE',
        message: 'storage offline',
      });
      expect(payload.statusCode).toBe(503);
    });
  });
});
