const APPLICATION_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Route param must be a UUID — not a legacy seed placeholder like `blob_url_9`. */
export function isApplicationId(value: string | undefined): value is string {
  return Boolean(value && APPLICATION_ID_RE.test(value));
}

/** Only http(s) links are safe for `href` / `window.open` (avoids relative in-app navigation). */
export function isAbsoluteHttpUrl(value: string | null | undefined): boolean {
  if (!value?.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
