import { useEffect, useState } from 'react';

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

const RECAPTCHA_PLACEHOLDER_PATTERNS = [
  /^placeholder$/i,
  /^changeme$/i,
  /^replace[-_\s]?me$/i,
  /^your[-_\s]?recaptcha[-_\s]?site[-_\s]?key$/i,
];

export function normalizeRecaptchaSiteKey(siteKey: string | null | undefined): string {
  const normalized = (siteKey ?? '').trim();
  if (!normalized) {
    return '';
  }

  return RECAPTCHA_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(normalized)) ? '' : normalized;
}

/**
 * Custom hook to dynamically load the Google reCAPTCHA v3 script
 * and provide a function to execute token verification.
 */
export function useRecaptcha(siteKey: string) {
  const normalizedSiteKey = normalizeRecaptchaSiteKey(siteKey);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    setIsReady(false);

    if (!normalizedSiteKey) {
      return;
    }

    const markReady = () => {
      if (!window.grecaptcha) {
        return;
      }

      window.grecaptcha.ready(() => {
        if (isMounted) {
          setIsReady(true);
        }
      });
    };

    if (window.grecaptcha) {
      markReady();
      return () => {
        isMounted = false;
      };
    }

    const scriptId = 'recaptcha-v3-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(normalizedSiteKey)}`;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => {
      markReady();
    };

    const handleError = () => {
      console.error('[reCAPTCHA] Failed to load the Google reCAPTCHA script.');
      if (isMounted) {
        setIsReady(false);
      }
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);

    return () => {
      isMounted = false;
      if (script) {
        script.removeEventListener('load', handleLoad);
        script.removeEventListener('error', handleError);
      }
    };
  }, [normalizedSiteKey]);

  const executeRecaptcha = async (action: string): Promise<string> => {
    if (!normalizedSiteKey) {
      console.warn('[reCAPTCHA] Site key is missing. Skipping verification.');
      return '';
    }

    if (!window.grecaptcha) {
      console.warn('[reCAPTCHA] client is not loaded yet.');
      return '';
    }

    return new Promise((resolve) => {
      window.grecaptcha!.ready(async () => {
        try {
          const token = await window.grecaptcha!.execute(normalizedSiteKey, { action });
          resolve(token || '');
        } catch (error) {
          console.error('[reCAPTCHA] Execution failed:', error);
          resolve('');
        }
      });
    });
  };

  return { executeRecaptcha, isReady };
}
