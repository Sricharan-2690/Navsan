import { useEffect, useRef, useState } from 'react';
import { useApplicationReport, useUpdateApplicationNotes } from '@/features/candidates/hooks/useCandidates';

export function NotesPanel({ applicationId }: { applicationId: string }) {
  const reportQuery = useApplicationReport(applicationId);
  const updateNotesMutation = useUpdateApplicationNotes(applicationId);
  
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedAppId = useRef<string | null>(null);

  // Initialize from server state once per application
  useEffect(() => {
    if (reportQuery.data && hydratedAppId.current !== applicationId) {
      setValue(reportQuery.data.recruiterNotes ?? '');
      hydratedAppId.current = applicationId;
    }
  }, [reportQuery.data, applicationId]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handleChange(next: string) {
    setValue(next);
    setStatus('saving');
    
    if (debounceRef.current) clearTimeout(debounceRef.current);
    
    debounceRef.current = setTimeout(() => {
      updateNotesMutation.mutate(next, {
        onSuccess: () => setStatus('saved'),
        onError: () => setStatus('error'),
      });
    }, 500);
  }

  let statusText = '';
  if (status === 'saving') statusText = 'Saving...';
  else if (status === 'saved') statusText = 'Saved';
  else if (status === 'error') statusText = 'Failed to save';

  return (
    <section className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Notes
        </span>
        <span className={`text-[10.5px] ${status === 'error' ? 'text-bad-600' : 'text-muted-2'}`}>
          {statusText}
        </span>
      </div>
      <textarea
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Quick scratch — autosaves to cloud."
        rows={4}
        className="tb-focus w-full resize-none rounded-md border border-line bg-surface-2 px-2.5 py-2 text-[12.5px] leading-relaxed text-ink outline-none placeholder:text-muted"
      />
    </section>
  );
}
