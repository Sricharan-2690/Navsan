/** @vitest-environment jsdom */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useRecaptcha } from '@/features/candidate-portal/hooks/useRecaptcha';

describe('useRecaptcha hook', () => {
  const siteKey = 'test-site-key-123';

  beforeEach(() => {
    // Clear DOM and global variables before each test
    const existing = document.getElementById('recaptcha-v3-script');
    if (existing) {
      existing.remove();
    }
    delete window.grecaptcha;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('injects script tag dynamically when site key is provided', () => {
    renderHook(() => useRecaptcha(siteKey));

    const script = document.getElementById('recaptcha-v3-script') as HTMLScriptElement;
    expect(script).toBeTruthy();
    expect(script.src).toContain(`https://www.google.com/recaptcha/api.js?render=${siteKey}`);
    expect(script.async).toBe(true);
    expect(script.defer).toBe(true);
  });

  it('does not inject script tag if site key is empty', () => {
    renderHook(() => useRecaptcha(''));

    const script = document.getElementById('recaptcha-v3-script');
    expect(script).toBeNull();
  });

  it('does not inject script tag if site key is just a placeholder', () => {
    renderHook(() => useRecaptcha('placeholder'));

    const script = document.getElementById('recaptcha-v3-script');
    expect(script).toBeNull();
  });

  it('does not double inject script tag if already present', () => {
    const existingScript = document.createElement('script');
    existingScript.id = 'recaptcha-v3-script';
    existingScript.src = 'https://www.google.com/recaptcha/api.js?render=existing';
    document.head.appendChild(existingScript);

    renderHook(() => useRecaptcha(siteKey));

    const scripts = document.querySelectorAll('#recaptcha-v3-script');
    expect(scripts.length).toBe(1);
  });

  it('marks ready state when script completes loading', async () => {
    const { result } = renderHook(() => useRecaptcha(siteKey));

    expect(result.current.isReady).toBe(false);

    // Mock grecaptcha loading trigger
    window.grecaptcha = {
      ready: (cb: () => void) => cb(),
      execute: vi.fn().mockResolvedValue('mock-token'),
    };

    const script = document.getElementById('recaptcha-v3-script');
    script?.dispatchEvent(new Event('load'));

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });
  });

  it('resolves correct token when executeRecaptcha is called', async () => {
    const executeMock = vi.fn().mockResolvedValue('dynamic-g-recaptcha-token');
    window.grecaptcha = {
      ready: (cb: () => void) => cb(),
      execute: executeMock,
    };

    const { result } = renderHook(() => useRecaptcha(siteKey));

    // Simulate load event
    const script = document.getElementById('recaptcha-v3-script');
    script?.dispatchEvent(new Event('load'));

    let token = '';
    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });

    token = await result.current.executeRecaptcha('submit_application');

    expect(executeMock).toHaveBeenCalledWith(siteKey, { action: 'submit_application' });
    expect(token).toBe('dynamic-g-recaptcha-token');
  });

  it('handles empty siteKey gracefully in executeRecaptcha', async () => {
    const { result } = renderHook(() => useRecaptcha(''));

    const token = await result.current.executeRecaptcha('submit_application');
    expect(token).toBe('');
  });
});
