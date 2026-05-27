import { beforeEach, describe, expect, it, vi } from 'vitest';

const postMock = vi.hoisted(() => vi.fn());
const envConfigMock = vi.hoisted(() => ({
  NODE_ENV: 'development',
  ALLOW_DEV_AUTH: true,
  RECAPTCHA_SECRET_KEY: '',
  RECAPTCHA_MIN_SCORE: 0.5,
}));

vi.mock('axios', () => ({
  default: {
    post: postMock,
  },
}));

vi.mock('../../config/env.js', () => ({
  envConfig: envConfigMock,
}));

import { verifyRecaptcha } from '../../utils/recaptcha.js';

describe('verifyRecaptcha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(envConfigMock, {
      NODE_ENV: 'development',
      ALLOW_DEV_AUTH: true,
      RECAPTCHA_SECRET_KEY: '',
      RECAPTCHA_MIN_SCORE: 0.5,
    });
  });

  it('accepts the explicit dev test token when no secret key is configured', async () => {
    await expect(verifyRecaptcha('test_token')).resolves.toBe(true);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('accepts the dev test token on staging where NODE_ENV=production but ALLOW_DEV_AUTH=true', async () => {
    envConfigMock.NODE_ENV = 'production';
    envConfigMock.ALLOW_DEV_AUTH = true;

    await expect(verifyRecaptcha('test_token')).resolves.toBe(true);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('rejects the dev test token when ALLOW_DEV_AUTH is disabled in real production', async () => {
    envConfigMock.NODE_ENV = 'production';
    envConfigMock.ALLOW_DEV_AUTH = false;

    await expect(verifyRecaptcha('test_token')).resolves.toBe(false);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('rejects missing and non-test tokens when the secret key is absent', async () => {
    await expect(verifyRecaptcha('')).resolves.toBe(false);
    await expect(verifyRecaptcha('live-token')).resolves.toBe(false);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('treats placeholder secret values as unconfigured in development', async () => {
    envConfigMock.RECAPTCHA_SECRET_KEY = 'placeholder';

    await expect(verifyRecaptcha('test_token')).resolves.toBe(true);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('posts the token to Google and validates action, score, and remote IP', async () => {
    envConfigMock.RECAPTCHA_SECRET_KEY = 'real-secret';
    postMock.mockResolvedValue({
      data: {
        success: true,
        score: 0.9,
        action: 'submit_application',
      },
    });

    await expect(
      verifyRecaptcha('live-token', {
        expectedAction: 'submit_application',
        remoteIp: '127.0.0.1',
      }),
    ).resolves.toBe(true);

    expect(postMock).toHaveBeenCalledWith(
      'https://www.google.com/recaptcha/api/siteverify',
      expect.any(URLSearchParams),
      expect.objectContaining({
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }),
    );

    const payload = postMock.mock.calls[0][1] as URLSearchParams;
    expect(payload.get('secret')).toBe('real-secret');
    expect(payload.get('response')).toBe('live-token');
    expect(payload.get('remoteip')).toBe('127.0.0.1');
  });

  it('rejects action mismatches and low scores', async () => {
    envConfigMock.RECAPTCHA_SECRET_KEY = 'real-secret';

    postMock.mockResolvedValueOnce({
      data: {
        success: true,
        score: 0.9,
        action: 'different_action',
      },
    });

    await expect(
      verifyRecaptcha('live-token', {
        expectedAction: 'submit_application',
      }),
    ).resolves.toBe(false);

    postMock.mockResolvedValueOnce({
      data: {
        success: true,
        score: 0.2,
        action: 'submit_application',
      },
    });

    await expect(
      verifyRecaptcha('live-token', {
        expectedAction: 'submit_application',
      }),
    ).resolves.toBe(false);
  });
});
