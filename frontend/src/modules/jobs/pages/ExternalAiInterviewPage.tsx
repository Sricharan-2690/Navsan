import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  RotateCcw,
  Square,
} from 'lucide-react';
import { AudioWaveVisualizer } from '@/modules/jobs/components/AudioWaveVisualizer';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { ThemePreferenceControl } from '@/shared/components/ThemePreferenceControl';
import { Button } from '@/shared/ui/Button';

const BANNER_SRC = '/apply-banner.svg';

const QUESTION_COUNT = 5;

const INTERVIEW_QUESTIONS = [
  {
    title: 'Your background',
    prompt:
      'Walk us through your professional journey so far. Highlight experiences that are most relevant to the role you applied for.',
    hint: 'Aim for about one to two minutes.',
  },
  {
    title: 'Role alignment',
    prompt:
      'What specifically interests you about this position and our organization? How does it fit your next career step?',
    hint: 'Be concrete about motivation and expectations.',
  },
  {
    title: 'Problem solving',
    prompt:
      'Describe a challenging project or problem you owned end to end. What was the situation, what did you do, and what was the outcome?',
    hint: 'Use a clear situation–action–result structure.',
  },
  {
    title: 'Collaboration',
    prompt:
      'Tell us about a time you disagreed with a teammate or stakeholder. How did you handle it, and what did you learn?',
    hint: 'Focus on communication and professionalism.',
  },
  {
    title: 'Closing',
    prompt:
      'Is there anything else you would like us to know when we review your application? You may also summarize your strengths in one sentence.',
    hint: 'Optional extras or a strong closing line.',
  },
] as const;

type PerQuestionAnswer = {
  blob: Blob;
  mimeType: string;
  durationMs: number;
};

type InterviewHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  meta?: ReactNode;
};

function InterviewHero({ eyebrow, title, description, meta }: InterviewHeroProps) {
  return (
    <header className="relative isolate overflow-hidden border-b border-white/10 bg-slate-950">
      <img
        src={BANNER_SRC}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-[0.92]"
        decoding="async"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/93 to-slate-900/50"
        aria-hidden
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/35"
        aria-hidden
      />
      <ThemePreferenceControl
        className="absolute right-4 top-4 z-20 sm:right-8 sm:top-6"
        buttonClassName="text-white/85 hover:bg-white/10 hover:text-white focus-visible:ring-offset-slate-950"
      />
      <div className="relative z-10 mx-auto max-w-4xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-300/95 sm:text-xs">
          {eyebrow}
        </p>
        <h1 className="mt-3 font-sans text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200/95 sm:text-base">
          {description}
        </p>
        {meta ? <div className="mt-4">{meta}</div> : null}
      </div>
    </header>
  );
}

function pickRecorderMime(): string | undefined {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return undefined;
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return undefined;
}

function formatMmSs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function ExternalAiInterviewPage() {
  const { token } = useParams<{ token: string }>();
  useDocumentTitle('Voice interview · Talent Bridge');

  const sessionLabel = (token?.trim() || 'demo-session').slice(0, 36);

  const [answers, setAnswers] = useState<(PerQuestionAnswer | null)[]>(() =>
    Array.from({ length: QUESTION_COUNT }, () => null),
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [phase, setPhase] = useState<'interview' | 'complete'>('interview');
  const [recordState, setRecordState] = useState<'idle' | 'recording' | 'review'>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recordStartRef = useRef<number>(0);
  const timerRef = useRef<number>(0);

  const stopStreamTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  useEffect(() => {
    return () => {
      stopStreamTracks();
    };
  }, [stopStreamTracks]);

  useEffect(() => {
    if (recordState !== 'recording') {
      window.clearInterval(timerRef.current);
      timerRef.current = 0;
      return;
    }
    setElapsedMs(0);
    timerRef.current = window.setInterval(() => {
      setElapsedMs(Math.floor(performance.now() - recordStartRef.current));
    }, 200);
    return () => {
      window.clearInterval(timerRef.current);
      timerRef.current = 0;
    };
  }, [recordState]);

  const startRecording = useCallback(async () => {
    setMicError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Your browser does not support microphone access from this page.');
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = mediaStream;
      setStream(mediaStream);

      const mime = pickRecorderMime();
      chunksRef.current = [];
      const recorder = mime
        ? new MediaRecorder(mediaStream, { mimeType: mime })
        : new MediaRecorder(mediaStream);

      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.start(250);

      recordStartRef.current = performance.now();
      setRecordState('recording');
    } catch {
      setMicError(
        'We could not access the microphone. Please allow permission and try again.',
      );
      stopStreamTracks();
    }
  }, [stopStreamTracks]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    const finalize = (blob: Blob, durationMs: number) => {
      stopStreamTracks();
      mediaRecorderRef.current = null;
      setAnswers((prev) => {
        const next = [...prev];
        next[questionIndex] = {
          blob,
          mimeType: blob.type || 'audio/webm',
          durationMs,
        };
        return next;
      });
      setRecordState('review');
    };

    if (!recorder || recorder.state === 'inactive') {
      stopStreamTracks();
      mediaRecorderRef.current = null;
      setRecordState('idle');
      return;
    }

    const durationMs = Math.max(0, Math.floor(performance.now() - recordStartRef.current));

    recorder.onstop = () => {
      const mime = recorder.mimeType || pickRecorderMime() || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: mime });
      chunksRef.current = [];
      if (blob.size < 32) {
        setMicError('Recording was too short. Please try again.');
        setRecordState('idle');
        return;
      }
      finalize(blob, durationMs);
    };

    try {
      recorder.stop();
    } catch {
      stopStreamTracks();
      mediaRecorderRef.current = null;
      setRecordState('idle');
    }
  }, [questionIndex, stopStreamTracks]);

  const reRecord = useCallback(() => {
    setAnswers((prev) => {
      const next = [...prev];
      next[questionIndex] = null;
      return next;
    });
    setRecordState('idle');
    setMicError(null);
  }, [questionIndex]);

  const goNextQuestion = useCallback(() => {
    setRecordState('idle');
    setMicError(null);
    if (questionIndex >= QUESTION_COUNT - 1) {
      setPhase('complete');
      return;
    }
    setQuestionIndex((i) => i + 1);
  }, [questionIndex]);

  const current = INTERVIEW_QUESTIONS[questionIndex];

  if (phase === 'complete') {
    return (
      <div className="min-h-screen bg-[var(--color-background)]">
        <InterviewHero
          eyebrow="Talent Bridge · Interview"
          title="Interview complete"
          description="Thank you for completing the voice interview. Your responses and audio are ready for our hiring team to review."
          meta={
            <p className="text-xs text-slate-300/95 sm:text-sm">
              <span className="font-medium text-slate-100">Session</span>{' '}
              <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white sm:text-xs">
                {sessionLabel}
              </span>
            </p>
          }
        />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-14 sm:px-6 sm:pb-16 -mt-12 sm:-mt-16">
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.2)] ring-1 ring-black/[0.04] dark:shadow-[0_22px_55px_-14px_rgba(0,0,0,0.55)] dark:ring-white/[0.06]">
            <div className="border-b border-border bg-gradient-to-br from-muted-surface/80 to-muted-surface/40 px-5 py-4 sm:px-8">
              <div className="flex items-center gap-2 text-foreground">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-sm font-semibold">Summary</span>
              </div>
              <p className="mt-1 text-xs text-muted sm:text-sm">
                In production, each clip would upload securely for review. This screen is a
                client-side preview only.
              </p>
            </div>
            <ul className="divide-y divide-border px-5 py-2 sm:px-8">
              {INTERVIEW_QUESTIONS.map((q, i) => {
                const a = answers[i];
                return (
                  <li key={q.title} className="flex flex-col gap-1 py-4 sm:flex-row sm:gap-6">
                    <div className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted sm:w-28">
                      Q{i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{q.title}</p>
                      {a ? (
                        <>
                          <p className="mt-1 text-xs text-muted">
                            Recording {formatMmSs(a.durationMs)} ·{' '}
                            {(a.blob.size / 1024).toFixed(0)} KB
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                          No answer stored for this question.
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-background)]">
      <InterviewHero
        eyebrow="Talent Bridge · First round"
        title="Voice interview"
        description="Answer five short questions by speaking naturally. Your microphone input drives the live waveform. After each response, continue to the next question or re-record your answer."
        meta={
          <p className="text-xs text-slate-300/95 sm:text-sm">
            <span className="font-medium text-slate-100">Session</span>{' '}
            <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white sm:text-xs">
              {sessionLabel}
            </span>
          </p>
        }
      />

      <div className="relative z-10 mx-auto max-w-4xl px-4 pb-12 sm:px-6 sm:pb-16 -mt-12 sm:-mt-16">
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.2)] ring-1 ring-black/[0.04] dark:shadow-[0_22px_55px_-14px_rgba(0,0,0,0.55)] dark:ring-white/[0.06]">
          <div className="border-b border-border bg-gradient-to-br from-muted-surface/80 to-muted-surface/40 px-5 py-5 sm:px-8 sm:py-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-sm font-medium text-foreground">
                Question{' '}
                <span className="text-[var(--color-primary)]">{questionIndex + 1}</span>
                <span className="text-muted"> / {QUESTION_COUNT}</span>
              </p>
              <div className="flex gap-1.5" aria-hidden>
                {INTERVIEW_QUESTIONS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-full sm:max-w-[4rem] ${
                      i < questionIndex
                        ? 'bg-[var(--color-primary)]'
                        : i === questionIndex
                          ? 'bg-[var(--color-primary)]/90'
                          : 'bg-border'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6 p-5 sm:p-8">
            <section className="rounded-lg border border-border bg-muted-surface/25 p-5 shadow-sm sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                {current.title}
              </p>
              <h2 className="mt-2 text-lg font-semibold leading-snug text-foreground sm:text-xl">
                {current.prompt}
              </h2>
              <p className="mt-2 text-sm text-muted">{current.hint}</p>
            </section>

            {micError ? (
              <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-100">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{micError}</span>
              </p>
            ) : null}

            {recordState === 'idle' ? (
              <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted-surface/20 py-12">
                <Mic className="h-12 w-12 text-[var(--color-primary)]" strokeWidth={1.25} />
                <p className="max-w-md text-center text-sm text-muted">
                  When you are ready, start recording. Speak clearly; you can pause briefly
                  between thoughts. Stop when you have finished this answer.
                </p>
                <Button type="button" className="gap-2" onClick={() => void startRecording()}>
                  <Mic className="h-4 w-4" aria-hidden />
                  Start recording
                </Button>
              </div>
            ) : null}

            {recordState === 'recording' ? (
              <div className="space-y-4 rounded-xl border border-border bg-slate-950/[0.03] p-4 dark:bg-slate-950/20 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="relative flex h-3 w-3"
                      aria-label="Recording"
                    >
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">Recording</span>
                    <span className="rounded-md bg-muted-surface px-2 py-0.5 font-mono text-xs text-muted">
                      {formatMmSs(elapsedMs)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2 border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-200 dark:hover:bg-red-950/50"
                    onClick={stopRecording}
                  >
                    <Square className="h-4 w-4 fill-current" aria-hidden />
                    Stop
                  </Button>
                </div>
                <AudioWaveVisualizer stream={stream} active className="w-full" />
              </div>
            ) : null}

            {recordState === 'review' && answers[questionIndex] ? (
              <div className="space-y-5 rounded-xl border border-border bg-muted-surface/20 p-4 sm:p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-semibold text-foreground">Your answer</span>
                  <span className="text-xs text-muted">
                    {formatMmSs(answers[questionIndex]!.durationMs)} recorded
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                  <Button type="button" variant="outline" className="gap-2" onClick={reRecord}>
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    Re-record
                  </Button>
                  <Button type="button" className="gap-2" onClick={goNextQuestion}>
                    {questionIndex >= QUESTION_COUNT - 1 ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden />
                        Finish interview
                      </>
                    ) : (
                      <>Next question</>
                    )}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
