import { useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Clipboard, FileText, Loader2, Upload } from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import { CreateJobDraftStep } from '@/features/jobs/createjob/components/CreateJobDraftStep';
import {
  parseJobFromFile,
  parseJobFromText,
  parsedToDraft,
} from '@/features/jobs/services/parseJobApi';
import type { Draft } from '@/features/jobs/createjob/draftTypes';

type Phase = 'input' | 'draft';
type TabKey = 'paste' | 'upload';

const MIN_CHARS = 80;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';

export function CreateJobImportPage() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('input');
  const [tab, setTab] = useState<TabKey>('paste');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const trimmedLength = useMemo(() => text.trim().length, [text]);
  const canSubmitText = trimmedLength >= MIN_CHARS;
  const canSubmitFile = file !== null && file.size <= MAX_FILE_BYTES;

  const parseMutation = useMutation({
    mutationFn: async (input: { kind: 'text'; value: string } | { kind: 'file'; value: File }) => {
      const parsed = input.kind === 'text'
        ? await parseJobFromText(input.value)
        : await parseJobFromFile(input.value);
      return parsedToDraft(parsed);
    },
    onSuccess: (next) => {
      setDraft(next);
      setPhase('draft');
    },
  });

  function handleSubmitText() {
    if (!canSubmitText || parseMutation.isPending) return;
    parseMutation.mutate({ kind: 'text', value: text });
  }

  function handleSubmitFile() {
    if (!canSubmitFile || !file || parseMutation.isPending) return;
    parseMutation.mutate({ kind: 'file', value: file });
  }

  function onTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmitText();
    }
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    setFile(next);
  }

  if (phase === 'draft' && draft) {
    return (
      <CreateJobDraftStep
        initialDraft={draft}
        onBack={() => setPhase('input')}
        backLabel="Edit JD input"
      />
    );
  }

  const errorMessage = parseMutation.error instanceof Error ? parseMutation.error.message : null;

  return (
    <div className="max-w-3xl px-10 py-10">
      <button
        type="button"
        onClick={() => navigate('/jobs/create')}
        className="tb-focus mb-6 text-[13px] text-muted hover:text-ink"
      >
        ← Choose a different start
      </button>
      <div className="mb-2 text-[13px] font-medium text-muted">Import a JD</div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
        Bring your job description
      </h1>
      <p className="mt-2.5 max-w-xl text-[13px] leading-relaxed text-muted">
        Paste the JD or upload a PDF/Word doc — the AI parses it into editable fields you can review.
      </p>

      <div className="mt-6 inline-flex gap-1 rounded-md border border-line bg-surface-2 p-0.5">
        <TabButton
          active={tab === 'paste'}
          onClick={() => setTab('paste')}
          icon={<Clipboard className="h-3.5 w-3.5" aria-hidden />}
          label="Paste text"
        />
        <TabButton
          active={tab === 'upload'}
          onClick={() => setTab('upload')}
          icon={<Upload className="h-3.5 w-3.5" aria-hidden />}
          label="Upload a file"
        />
      </div>

      {tab === 'paste' ? (
        <div className="mt-4">
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onTextareaKeyDown}
            placeholder="Paste the job description here…"
            disabled={parseMutation.isPending}
            className="tb-focus min-h-[280px] w-full resize-y rounded-md border border-line bg-surface px-4 py-3 text-[14px] leading-relaxed text-ink shadow-sm outline-none placeholder:text-muted disabled:opacity-60"
          />
          <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5 text-[12px]">
              <span className="text-muted">≥ {MIN_CHARS} characters needed.</span>
              <span
                className={cn(
                  'font-mono',
                  canSubmitText
                    ? 'inline-flex w-fit items-center rounded-sm bg-good-50 px-1.5 py-0.5 text-good-700'
                    : 'text-muted-2',
                )}
              >
                {text.length} characters
              </span>
            </div>
            <button
              type="button"
              onClick={handleSubmitText}
              disabled={!canSubmitText || parseMutation.isPending}
              className="tb-focus inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {parseMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Parsing…
                </>
              ) : (
                <>Parse with AI →</>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES}
            onChange={onFileChange}
            className="sr-only"
            id="jd-file-input"
          />
          <label
            htmlFor="jd-file-input"
            className={cn(
              'tb-focus flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed bg-surface-2 px-5 py-10 text-center transition hover:border-accent-line hover:bg-accent-soft/40',
              file ? 'border-good-100' : 'border-line',
            )}
          >
            {file ? (
              <>
                <FileText className="h-6 w-6 text-good-700" aria-hidden />
                <div className="text-[13px] font-medium text-ink">{file.name}</div>
                <div className="text-[11.5px] text-muted">{(file.size / 1024).toFixed(1)} KB · click to choose another</div>
              </>
            ) : (
              <>
                <Upload className="h-6 w-6 text-muted-2" aria-hidden />
                <div className="text-[13px] font-medium text-ink">Drop a JD or click to choose</div>
                <div className="text-[11.5px] text-muted">PDF, Word, or plain text · up to 5 MB</div>
              </>
            )}
          </label>
          {file && file.size > MAX_FILE_BYTES && (
            <div className="mt-2 text-[12px] text-bad-700">File exceeds 5 MB.</div>
          )}
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleSubmitFile}
              disabled={!canSubmitFile || parseMutation.isPending}
              className="tb-focus inline-flex items-center justify-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {parseMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Parsing…
                </>
              ) : (
                <>Parse with AI →</>
              )}
            </button>
          </div>
        </div>
      )}

      {errorMessage && !parseMutation.isPending && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-4 rounded-md border border-bad-100 bg-bad-50 px-3 py-2 text-[12.5px] text-bad-700"
        >
          {errorMessage}
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'tb-focus inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12.5px] font-medium transition',
        active ? 'bg-surface text-ink shadow-sm' : 'bg-transparent text-muted hover:text-ink',
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
