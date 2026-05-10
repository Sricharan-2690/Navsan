import { useEffect, useRef, useState } from 'react';

const STORAGE_PREFIX = 'tb.recruiter-notes.v1.';

export function NotesPanel({ applicationId }: { applicationId: string }) {
  const storageKey = `${STORAGE_PREFIX}${applicationId}`;
  const [value, setValue] = useState('');
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initial = window.localStorage.getItem(storageKey) ?? '';
    setValue(initial);
    setSavedAt(initial.length > 0 ? Date.now() : null);
  }, [storageKey]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handleChange(next: string) {
    setValue(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (typeof window === 'undefined') return;
      if (next.trim().length === 0) {
        window.localStorage.removeItem(storageKey);
        setSavedAt(null);
      } else {
        window.localStorage.setItem(storageKey, next);
        setSavedAt(Date.now());
      }
    }, 350);
  }

  return (
    <section className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Notes
        </span>
        <span className="text-[10.5px] text-muted-2">
          {savedAt ? 'Saved locally' : 'Local only'}
        </span>
      </div>
      <textarea
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Quick scratch — autosaves on this device."
        rows={4}
        className="tb-focus w-full resize-none rounded-md border border-line bg-surface-2 px-2.5 py-2 text-[12.5px] leading-relaxed text-ink outline-none placeholder:text-muted"
      />
    </section>
  );
}
