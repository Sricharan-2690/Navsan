import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, Loader2, Mic, MicOff, RotateCcw, Square } from 'lucide-react';
import { AudioWaveVisualizer } from '@/features/candidate-portal/components/AudioWaveVisualizer';
import {
  requestStage2Otp,
  submitStage2Audio,
  verifyStage2Otp,
  type Stage2FormResponses,
} from '@/features/candidate-portal/services/applyApi';
import { useTenant } from '@/features/tenant/TenantContext';
import { Pill } from '@/shared/ui/Pill';
import { ToneBanner } from '@/shared/ui/ToneBanner';
import { toApiRequestError } from '@/shared/api/errors';
import { cn } from '@/shared/ui/cn';

type InterviewQuestion = { title: string; prompt: string };

const QUESTIONS: InterviewQuestion[] = [
  {
    title: 'Background',
    prompt: 'Walk us through your professional journey and the experience most relevant to this role.',
  },
  {
    title: 'Role alignment',
    prompt: 'What interests you about this position, and why is it a good next step for you?',
  },
  {
    title: 'Project depth',
    prompt: 'Describe a challenging project you owned. What did you do, and what changed because of your work?',
  },
];

const RETAKE_LIMIT = 1;
const MIN_RECORDING_BYTES = 32;
const RESEND_COOLDOWN_S = 30;

type RecordedAnswer = { blob: Blob; durationMs: number };
type Phase = 'pre-start' | 'otp' | 'record' | 'submitting' | 'done';
type RecordState = 'idle' | 'recording' | 'review';
type MicError = 'denied' | 'nodevice' | null;

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function pickMime(): string | undefined {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
  if (typeof MediaRecorder === 'undefined') return undefined;
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

function classifyMicError(error: unknown): MicError {
  if (error && typeof error === 'object' && 'name' in error) {
    const name = String((error as { name?: string }).name ?? '');
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'denied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'nodevice';
  }
  return 'denied';
}

export function ExternalInterviewPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { tenant } = useTenant();
  const safeToken = token?.trim() ?? '';

  const [phase, setPhase] = useState<Phase>('pre-start');
  const [otp, setOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [sessionToken, setSessionToken] = useState('');
  const [applicationId, setApplicationId] = useState('');

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [recordState, setRecordState] = useState<RecordState>('idle');
  const [recordings, setRecordings] = useState<Array<RecordedAnswer | null>>(() => QUESTIONS.map(() => null));
  const [retakesUsed, setRetakesUsed] = useState<number[]>(() => QUESTIONS.map(() => 0));
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [recordError, setRecordError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [micError, setMicError] = useState<MicError>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startRef = useRef(0);
  const timerRef = useRef(0);
  const otpInputRef = useRef<HTMLInputElement | null>(null);

  const requestOtpMutation = useMutation({ mutationFn: () => requestStage2Otp(safeToken) });
  const verifyOtpMutation = useMutation({ mutationFn: () => verifyStage2Otp(safeToken, otp) });
  const submitMutation = useMutation({
    mutationFn: ({ blob, formResponses }: { blob: Blob; formResponses: Stage2FormResponses }) =>
      submitStage2Audio(safeToken, sessionToken, blob, formResponses),
  });

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  useEffect(() => {
    return () => {
      stopTracks();
      window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          recorderRef.current = null;
        }
      }
    };
  }, [stopTracks]);

  useEffect(() => {
    if (recordState !== 'recording') {
      window.clearInterval(timerRef.current);
      return;
    }
    timerRef.current = window.setInterval(
      () => setElapsedMs(Math.floor(performance.now() - startRef.current)),
      200,
    );
    return () => window.clearInterval(timerRef.current);
  }, [recordState]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => setResendCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  useEffect(() => {
    const current = recordings[currentQuestion];
    if (!current) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(current.blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recordings, currentQuestion]);

  useEffect(() => {
    if (phase === 'otp' && otpRequested) {
      otpInputRef.current?.focus();
    }
  }, [phase, otpRequested]);

  const allAnswered = useMemo(
    () => recordings.every((recording) => recording && recording.blob.size > 0),
    [recordings],
  );

  const activeQuestion = QUESTIONS[currentQuestion];
  const reachedFinalQuestion = currentQuestion === QUESTIONS.length - 1;
  const reviewCurrent = recordings[currentQuestion];
  const retakeUsedHere = retakesUsed[currentQuestion] >= RETAKE_LIMIT;
  const tenantName = tenant?.name ?? 'Careers';

  async function sendOtp() {
    setOtpError('');
    try {
      await requestOtpMutation.mutateAsync();
      setOtpRequested(true);
      setResendCooldown(RESEND_COOLDOWN_S);
    } catch (error) {
      setOtpError(toApiRequestError(error).message);
    }
  }

  async function verifyOtp() {
    setOtpError('');
    if (otp.length < 6) {
      setOtpError('Please enter the 6-digit code.');
      return;
    }
    try {
      const result = await verifyOtpMutation.mutateAsync();
      setSessionToken(result.sessionToken);
      setApplicationId(result.applicationId ?? '');
      setPhase('record');
    } catch (error) {
      setOtpError(toApiRequestError(error).message);
    }
  }

  function startInterview() {
    if (!safeToken) {
      setOtpError('This interview link is missing its token. Please use the link from your email.');
      setPhase('otp');
      return;
    }
    setPhase('otp');
    if (!otpRequested) void sendOtp();
  }

  async function startRecording() {
    setRecordError('');
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setRecordError('Your browser does not support microphone recording from this page.');
      return;
    }
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = mediaStream;
      setStream(mediaStream);
      chunksRef.current = [];
      const mime = pickMime();
      const recorder = mime
        ? new MediaRecorder(mediaStream, { mimeType: mime })
        : new MediaRecorder(mediaStream);
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.start(250);
      recorderRef.current = recorder;
      startRef.current = performance.now();
      setElapsedMs(0);
      setRecordState('recording');
    } catch (error) {
      const kind = classifyMicError(error);
      setMicError(kind);
      stopTracks();
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopTracks();
      setRecordState('idle');
      return;
    }
    const durationMs = Math.max(0, Math.floor(performance.now() - startRef.current));
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      chunksRef.current = [];
      if (blob.size < MIN_RECORDING_BYTES) {
        setRecordError('Recording was too short. Please try again.');
        setRecordState('idle');
        stopTracks();
        return;
      }
      setRecordings((current) =>
        current.map((item, index) => (index === currentQuestion ? { blob, durationMs } : item)),
      );
      setRecordState('review');
      stopTracks();
    };
    try {
      recorder.stop();
    } catch {
      stopTracks();
      setRecordState('idle');
    }
  }

  function rerecord() {
    if (retakeUsedHere) return;
    chunksRef.current = [];
    recorderRef.current = null;
    stopTracks();
    setRetakesUsed((current) =>
      current.map((value, index) => (index === currentQuestion ? value + 1 : value)),
    );
    setRecordings((current) =>
      current.map((item, index) => (index === currentQuestion ? null : item)),
    );
    setRecordState('idle');
    setRecordError('');
  }

  function nextQuestion() {
    setRecordError('');
    setRecordState('idle');
    setCurrentQuestion((index) => Math.min(index + 1, QUESTIONS.length - 1));
  }

  function combinedAudio(): Blob | null {
    const blobs = recordings
      .filter((entry): entry is RecordedAnswer => entry !== null)
      .map((entry) => entry.blob);
    if (!blobs.length) return null;
    return new Blob(blobs, { type: blobs[0].type || 'audio/webm' });
  }

  async function submitInterview() {
    setSubmitError('');
    if (!sessionToken) {
      setSubmitError('Please verify the OTP before submitting.');
      return;
    }
    const audio = combinedAudio();
    if (!audio || !allAnswered) {
      setSubmitError('Please record all answers before submitting.');
      return;
    }
    const formResponses: Stage2FormResponses = {
      questions: QUESTIONS.map((question, index) => ({
        index,
        title: question.title,
        prompt: question.prompt,
        duration_ms: recordings[index]?.durationMs ?? 0,
      })),
    };
    setPhase('submitting');
    try {
      await submitMutation.mutateAsync({ blob: audio, formResponses });
      if (applicationId) {
        navigate(`/applications/${applicationId}/status`, { replace: true });
        return;
      }
      setPhase('done');
    } catch (error) {
      setSubmitError(toApiRequestError(error).message);
      setPhase('record');
    }
  }

  return (
    <div className="min-h-screen bg-background text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[520px] items-center gap-2 px-5 py-3 text-[13px]">
          <span className="font-semibold tracking-tight text-ink">{tenantName}</span>
          <span className="text-muted-2">·</span>
          <span className="text-muted">Interview</span>
        </div>
      </header>

      <main className="mx-auto flex max-w-[520px] flex-col gap-6 px-5 py-8 sm:py-10">
        {phase === 'pre-start' && (
          <PreStart onStart={startInterview} tenantName={tenantName} />
        )}

        {phase === 'otp' && (
          <OtpGate
            inputRef={otpInputRef}
            otp={otp}
            onChange={setOtp}
            onVerify={() => void verifyOtp()}
            onResend={() => void sendOtp()}
            isVerifying={verifyOtpMutation.isPending}
            isSending={requestOtpMutation.isPending}
            otpRequested={otpRequested}
            cooldown={resendCooldown}
            error={otpError}
          />
        )}

        {(phase === 'record' || phase === 'submitting') && micError && (
          <MicDeniedPanel
            kind={micError}
            onRetry={() => void startRecording()}
            onDismiss={() => setMicError(null)}
          />
        )}

        {(phase === 'record' || phase === 'submitting') && !micError && (
          <RecordPanel
            question={activeQuestion}
            index={currentQuestion}
            total={QUESTIONS.length}
            recordState={recordState}
            elapsedMs={elapsedMs}
            stream={stream}
            recording={reviewCurrent}
            previewUrl={previewUrl}
            retakeUsed={retakeUsedHere}
            isFinal={reachedFinalQuestion}
            isSubmitting={phase === 'submitting' || submitMutation.isPending}
            error={recordError || submitError}
            onStart={() => void startRecording()}
            onStop={stopRecording}
            onRerecord={rerecord}
            onNext={nextQuestion}
            onSubmit={() => void submitInterview()}
          />
        )}

        {phase === 'done' && <DoneScreen tenantName={tenantName} />}
      </main>
    </div>
  );
}

function PreStart({ onStart, tenantName }: { onStart: () => void; tenantName: string }) {
  return (
    <section className="flex flex-col gap-5">
      <Pill tone="warn" className="self-start">
        Stage 2 of 2 · Audio interview
      </Pill>
      <h1 className="text-[30px] font-semibold leading-tight tracking-tight text-ink">
        Nice — your resume passed Stage 1
      </h1>
      <p className="text-[15px] leading-relaxed text-muted">
        Three short questions from the {tenantName} hiring team. Speak naturally — aim for 90 seconds to
        3 minutes per answer. We transcribe your audio so the team can review it alongside your resume.
      </p>

      <div className="grid grid-cols-3 gap-2 rounded-md border border-line bg-surface p-3 text-center">
        <Stat label="Questions" value="3" />
        <Stat label="Time" value="~10 min" />
        <Stat label="Retakes" value="1 / Q" />
      </div>

      <button
        type="button"
        onClick={onStart}
        className="tb-focus inline-flex w-full items-center justify-center gap-2 rounded-md border border-accent bg-accent px-4 py-3 text-[14px] font-semibold text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover sm:w-auto sm:self-start sm:px-6"
      >
        <Mic className="h-4 w-4" />
        Start audio interview
      </button>

      <p className="text-[12px] leading-relaxed text-muted">
        We'll request microphone access when you start. Make sure your mic is connected and you're somewhere quiet.
      </p>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 px-1 py-1">
      <span className="text-[11px] uppercase tracking-wide text-muted">{label}</span>
      <span className="text-[14px] font-semibold tracking-tight text-ink">{value}</span>
    </div>
  );
}

function OtpGate({
  inputRef,
  otp,
  onChange,
  onVerify,
  onResend,
  isVerifying,
  isSending,
  otpRequested,
  cooldown,
  error,
}: {
  inputRef: React.RefObject<HTMLInputElement>;
  otp: string;
  onChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  isVerifying: boolean;
  isSending: boolean;
  otpRequested: boolean;
  cooldown: number;
  error: string;
}) {
  return (
    <section className="flex flex-col gap-5">
      <Pill tone="warn" className="self-start">
        Verify it's you
      </Pill>
      <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">
        Enter the 6-digit code we sent
      </h1>
      <p className="text-[14px] leading-relaxed text-muted">
        We've sent a one-time code to the email on your application. Enter it below to start the interview.
        Codes expire quickly.
      </p>

      <label className="flex flex-col gap-2">
        <span className="text-[12.5px] font-medium text-ink">Verification code</span>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          value={otp}
          onChange={(event) => onChange(event.target.value.replace(/\D+/g, '').slice(0, 6))}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && otp.length === 6 && !isVerifying) onVerify();
          }}
          placeholder="123456"
          className="tb-focus w-full rounded-md border border-line bg-surface px-4 py-3 text-center font-mono text-[22px] tracking-[0.5em] text-ink outline-none placeholder:text-muted-2"
          aria-label="Six-digit verification code"
        />
      </label>

      {error && <ToneBanner tone="bad">{error}</ToneBanner>}

      <button
        type="button"
        onClick={onVerify}
        disabled={otp.length < 6 || isVerifying}
        className="tb-focus inline-flex w-full items-center justify-center gap-2 rounded-md border border-accent bg-accent px-4 py-3 text-[14px] font-semibold text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isVerifying ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Verifying…
          </>
        ) : (
          'Verify and continue'
        )}
      </button>

      <div className="flex items-center justify-between text-[12.5px] text-muted">
        <span>{otpRequested ? 'Didn’t get it?' : 'No code yet?'}</span>
        <button
          type="button"
          onClick={onResend}
          disabled={cooldown > 0 || isSending}
          className="tb-focus rounded text-[12.5px] font-medium text-accent-700 hover:text-accent-hover disabled:cursor-not-allowed disabled:text-muted"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : isSending ? 'Sending…' : 'Resend code'}
        </button>
      </div>
    </section>
  );
}

function RecordPanel({
  question,
  index,
  total,
  recordState,
  elapsedMs,
  stream,
  recording,
  previewUrl,
  retakeUsed,
  isFinal,
  isSubmitting,
  error,
  onStart,
  onStop,
  onRerecord,
  onNext,
  onSubmit,
}: {
  question: InterviewQuestion;
  index: number;
  total: number;
  recordState: RecordState;
  elapsedMs: number;
  stream: MediaStream | null;
  recording: RecordedAnswer | null;
  previewUrl: string | null;
  retakeUsed: boolean;
  isFinal: boolean;
  isSubmitting: boolean;
  error: string;
  onStart: () => void;
  onStop: () => void;
  onRerecord: () => void;
  onNext: () => void;
  onSubmit: () => void;
}) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <Pill tone="neutral">
          Question {index + 1} of {total}
        </Pill>
        <span className="text-[11.5px] uppercase tracking-wide text-muted">{question.title}</span>
      </div>

      <h2 className="text-[20px] font-semibold leading-snug tracking-tight text-ink sm:text-[22px]">
        {question.prompt}
      </h2>

      <div className="flex flex-col items-center gap-4 rounded-md border border-line bg-surface p-6">
        {recordState === 'idle' && !recording && (
          <RecordButton onClick={onStart} state="idle" disabled={isSubmitting} ariaLabel="Start recording" />
        )}

        {recordState === 'recording' && (
          <>
            <RecordButton onClick={onStop} state="recording" ariaLabel="Stop recording" />
            <div className="flex items-center gap-2 text-[13px] text-ink">
              <span className="h-2 w-2 animate-pulse rounded-full bg-bad" />
              <span className="font-mono tabular-nums text-[15px] tracking-tight">{formatDuration(elapsedMs)}</span>
            </div>
            <AudioWaveVisualizer active stream={stream} className="w-full" />
          </>
        )}

        {recordState === 'review' && recording && (
          <div className="flex w-full flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-[13px] text-good-700">
              <Check className="h-4 w-4" />
              <span className="font-medium">Captured {formatDuration(recording.durationMs)}</span>
            </div>
            {previewUrl && (
              <audio controls src={previewUrl} className="w-full">
                Your browser does not support audio playback.
              </audio>
            )}
          </div>
        )}
      </div>

      {error && <ToneBanner tone="bad">{error}</ToneBanner>}

      {recordState === 'review' && recording && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onRerecord}
            disabled={retakeUsed || isSubmitting}
            className="tb-focus inline-flex w-full items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 py-3 text-[13.5px] font-medium text-ink transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <RotateCcw className="h-4 w-4" />
            {retakeUsed ? 'Retake used' : 'Re-record'}
          </button>
          {isFinal ? (
            <button
              type="button"
              onClick={onSubmit}
              disabled={isSubmitting}
              className="tb-focus inline-flex w-full items-center justify-center gap-2 rounded-md border border-accent bg-accent px-4 py-3 text-[14px] font-semibold text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting…
                </>
              ) : (
                'Submit interview'
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onNext}
              disabled={isSubmitting}
              className="tb-focus inline-flex w-full items-center justify-center gap-2 rounded-md border border-accent bg-accent px-4 py-3 text-[14px] font-semibold text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              Use this take
            </button>
          )}
        </div>
      )}

      <p className="text-[12px] leading-relaxed text-muted">
        Your audio is private to the hiring team. We transcribe it but never share recordings publicly.
      </p>
    </section>
  );
}

function RecordButton({
  state,
  onClick,
  disabled,
  ariaLabel,
}: {
  state: 'idle' | 'recording';
  onClick: () => void;
  disabled?: boolean;
  ariaLabel: string;
}) {
  const recording = state === 'recording';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        'tb-focus grid h-[76px] w-[76px] place-items-center rounded-full border transition duration-200 disabled:cursor-not-allowed disabled:opacity-50',
        recording
          ? 'border-bad bg-bad text-surface shadow-[0_0_0_6px_var(--tb-bad-50)] hover:opacity-95'
          : 'border-ink bg-ink text-surface hover:opacity-90',
      )}
    >
      {recording ? <Square className="h-6 w-6 fill-current" /> : <Mic className="h-7 w-7" />}
    </button>
  );
}

function MicDeniedPanel({
  kind,
  onRetry,
  onDismiss,
}: {
  kind: NonNullable<MicError>;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  if (kind === 'nodevice') {
    return (
      <ToneBanner tone="bad">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <MicOff className="h-4 w-4 text-bad-700" />
            <h3 className="text-[14px] font-semibold text-ink">No microphone detected</h3>
          </div>
          <p className="text-[13px] leading-relaxed text-muted">
            Please connect a microphone and refresh this page to continue.
          </p>
        </div>
      </ToneBanner>
    );
  }

  return (
    <ToneBanner tone="bad">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <MicOff className="h-4 w-4 text-bad-700" />
          <h3 className="text-[14px] font-semibold text-ink">Microphone access denied</h3>
        </div>
        <p className="text-[13px] leading-relaxed text-muted">
          We can't record without microphone access. Re-enable it in your browser, then try again.
        </p>
        <div className="flex flex-col gap-1.5">
          <HelpDetail summary="iOS Safari">
            Open Settings → Safari → Camera & Microphone, set Microphone to Allow, then refresh this page.
          </HelpDetail>
          <HelpDetail summary="Chrome on desktop">
            Click the lock icon in the address bar → Site settings → set Microphone to Allow, then reload.
          </HelpDetail>
          <HelpDetail summary="Android Chrome">
            Tap the lock icon → Permissions → enable Microphone. If still blocked, open phone Settings →
            Apps → Chrome → Permissions and enable Microphone.
          </HelpDetail>
        </div>
        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <button
            type="button"
            onClick={onRetry}
            className="tb-focus inline-flex w-full items-center justify-center gap-2 rounded-md border border-accent bg-accent px-4 py-2.5 text-[13.5px] font-semibold text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover sm:w-auto"
          >
            <Mic className="h-4 w-4" />
            Try again
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="tb-focus inline-flex w-full items-center justify-center rounded-md border border-line bg-surface px-4 py-2.5 text-[13px] font-medium text-ink transition hover:bg-surface-2 sm:w-auto"
          >
            Dismiss
          </button>
        </div>
      </div>
    </ToneBanner>
  );
}

function HelpDetail({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-md border border-line bg-surface px-3 py-2 text-[12.5px] text-ink open:bg-surface-2">
      <summary className="tb-focus flex cursor-pointer items-center justify-between gap-2 list-none font-medium">
        <span>{summary}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted transition group-open:rotate-180" />
      </summary>
      <p className="mt-2 leading-relaxed text-muted">{children}</p>
    </details>
  );
}

function DoneScreen({ tenantName }: { tenantName: string }) {
  return (
    <section className="flex flex-col items-center gap-5 py-10 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-full border border-good-100 bg-good-50 text-good-700">
        <Check className="h-8 w-8" strokeWidth={2.4} />
      </div>
      <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[30px]">
        All done
      </h1>
      <p className="max-w-[380px] text-[14px] leading-relaxed text-muted">
        Thanks for completing your audio interview with {tenantName}. We'll be in touch within 5 business days.
      </p>
    </section>
  );
}
