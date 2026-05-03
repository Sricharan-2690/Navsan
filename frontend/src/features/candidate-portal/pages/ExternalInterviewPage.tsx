import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Loader2, Mic, RotateCcw, Send, ShieldCheck, Square } from 'lucide-react';
import { CandidateHero } from '@/features/candidate-portal/components/CandidateHero';
import { CandidateField, CandidateInput, CandidateSelect } from '@/features/candidate-portal/components/FormControls';
import { AudioWaveVisualizer } from '@/features/candidate-portal/components/AudioWaveVisualizer';
import { requestStage2Otp, submitStage2Audio, verifyStage2Otp, type Stage2FormResponses } from '@/features/candidate-portal/services/applyApi';
import { Button } from '@/shared/ui/Button';
import { useTenant } from '@/features/tenant/TenantContext';
import { toApiRequestError } from '@/shared/api/errors';

const questions = [
  {
    title: 'Background',
    prompt: 'Walk us through your professional journey and the experience most relevant to this role.',
  },
  {
    title: 'Role alignment',
    prompt: 'What interests you about this position, and why is it a good next step?',
  },
  {
    title: 'Project depth',
    prompt: 'Describe a challenging project you owned. What did you do, and what changed because of your work?',
  },
];

type Recording = {
  blob: Blob;
  durationMs: number;
};

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
}

function pickMime(): string | undefined {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
  if (typeof MediaRecorder === 'undefined') return undefined;
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export function ExternalInterviewPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { tenant } = useTenant();
  const safeToken = token?.trim() ?? '';
  const [otpRequested, setOtpRequested] = useState(false);
  const [otp, setOtp] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [applicationId, setApplicationId] = useState('');
  const [phase, setPhase] = useState<'verify' | 'record' | 'submitting' | 'complete'>('verify');
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [recordState, setRecordState] = useState<'idle' | 'recording' | 'review'>('idle');
  const [recordings, setRecordings] = useState<Array<Recording | null>>(() => questions.map(() => null));
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [localError, setLocalError] = useState('');
  const [yearsExperience, setYearsExperience] = useState('');
  const [currentRole, setCurrentRole] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('30 days');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startRef = useRef(0);
  const timerRef = useRef(0);

  const requestOtpMutation = useMutation({ mutationFn: () => requestStage2Otp(safeToken) });
  const verifyOtpMutation = useMutation({ mutationFn: () => verifyStage2Otp(safeToken, otp) });
  const submitMutation = useMutation({
    mutationFn: ({ blob, formResponses }: { blob: Blob; formResponses: Stage2FormResponses }) =>
      submitStage2Audio(safeToken, sessionToken, blob, formResponses),
  });

  const allAnswered = useMemo(() => recordings.every((recording) => recording?.blob.size), [recordings]);
  const activeQuestion = questions[currentQuestion];

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  useEffect(() => () => stopTracks(), [stopTracks]);

  useEffect(() => {
    if (recordState !== 'recording') {
      window.clearInterval(timerRef.current);
      return;
    }
    timerRef.current = window.setInterval(() => setElapsedMs(Math.floor(performance.now() - startRef.current)), 200);
    return () => window.clearInterval(timerRef.current);
  }, [recordState]);

  async function sendOtp() {
    setLocalError('');
    try {
      await requestOtpMutation.mutateAsync();
      setOtpRequested(true);
    } catch (error) {
      setLocalError(toApiRequestError(error).message);
    }
  }

  async function verifyOtp() {
    setLocalError('');
    try {
      const result = await verifyOtpMutation.mutateAsync();
      setSessionToken(result.sessionToken);
      setApplicationId(result.applicationId ?? '');
      setPhase('record');
    } catch (error) {
      setLocalError(toApiRequestError(error).message);
    }
  }

  async function startRecording() {
    setLocalError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setLocalError('Your browser does not support microphone recording from this page.');
      return;
    }
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = mediaStream;
      setStream(mediaStream);
      chunksRef.current = [];
      const mime = pickMime();
      const recorder = mime ? new MediaRecorder(mediaStream, { mimeType: mime }) : new MediaRecorder(mediaStream);
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.start(250);
      recorderRef.current = recorder;
      startRef.current = performance.now();
      setElapsedMs(0);
      setRecordState('recording');
    } catch {
      setLocalError('We could not access the microphone. Please allow permission and try again.');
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
      if (blob.size < 32) {
        setLocalError('Recording was too short. Please try again.');
        setRecordState('idle');
        stopTracks();
        return;
      }
      setRecordings((current) => current.map((item, index) => index === currentQuestion ? { blob, durationMs } : item));
      setRecordState('review');
      stopTracks();
    };
    recorder.stop();
  }

  function rerecord() {
    chunksRef.current = [];
    recorderRef.current = null;
    stopTracks();
    setRecordings((current) => current.map((item, index) => index === currentQuestion ? null : item));
    setRecordState('idle');
    setLocalError('');
  }

  function nextQuestion() {
    setRecordState('idle');
    setLocalError('');
    setCurrentQuestion((index) => Math.min(index + 1, questions.length - 1));
  }

  function combinedAudio(): Blob | null {
    const blobs = recordings.filter((recording): recording is Recording => recording !== null).map((recording) => recording.blob);
    if (!blobs.length) return null;
    return new Blob(blobs, { type: blobs[0].type || 'audio/webm' });
  }

  async function submitInterview() {
    setLocalError('');
    if (!sessionToken) {
      setLocalError('Please verify the OTP before submitting.');
      return;
    }
    if (!yearsExperience.trim() || !currentRole.trim() || !noticePeriod.trim()) {
      setLocalError('Please complete the quick confirmation fields.');
      return;
    }
    const audio = combinedAudio();
    if (!audio || !allAnswered) {
      setLocalError('Please record all answers before submitting.');
      return;
    }
    const formResponses: Stage2FormResponses = {
      years_of_experience: Number.parseFloat(yearsExperience) || 0,
      current_role: currentRole.trim(),
      notice_period: noticePeriod,
      questions: questions.map((question, index) => ({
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
      setPhase('complete');
    } catch (error) {
      setLocalError(toApiRequestError(error).message);
      setPhase('record');
    }
  }

  if (phase === 'verify') {
    return (
      <main className="min-h-screen bg-background">
        <CandidateHero
          description="We will send a one-time code to the email attached to your application before recording begins."
          eyebrow={`${tenant?.name ?? 'Careers'} verification`}
          title="Verify it is you"
          meta={<span className="rounded-md border border-white/15 bg-white/10 px-2 py-1 font-mono text-xs text-white">{safeToken.slice(0, 36) || 'Missing token'}</span>}
        />
        <section className="relative z-10 mx-auto -mt-12 max-w-2xl px-4 pb-14 sm:px-6">
          <div className="overflow-hidden rounded-md border border-line bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.24)]">
            <div className="border-b border-line bg-raised px-5 py-5 sm:px-8">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-accent-hover" />
                <h2 className="font-semibold text-ink">One-time passcode</h2>
              </div>
              <p className="mt-1 text-sm text-muted">Codes expire quickly and can only be used for this invitation.</p>
            </div>
            <div className="space-y-4 p-5 sm:p-8">
              {localError ? <p className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-bad"><AlertCircle className="mt-0.5 h-4 w-4" />{localError}</p> : null}
              {!otpRequested ? (
                <Button disabled={!safeToken || requestOtpMutation.isPending} icon={requestOtpMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined} onClick={() => void sendOtp()} variant="primary">
                  {requestOtpMutation.isPending ? 'Sending...' : 'Send verification code'}
                </Button>
              ) : (
                <div className="space-y-4">
                  <CandidateField label="Enter the 6-digit code" required>
                    <CandidateInput autoComplete="one-time-code" autoFocus className="text-center font-mono tracking-[0.4em]" inputMode="numeric" maxLength={6} onChange={(event) => setOtp(event.target.value.replace(/\D+/g, '').slice(0, 6))} placeholder="123456" value={otp} />
                  </CandidateField>
                  <div className="flex flex-wrap gap-3">
                    <Button disabled={otp.length < 6 || verifyOtpMutation.isPending} icon={verifyOtpMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined} onClick={() => void verifyOtp()} variant="primary">
                      {verifyOtpMutation.isPending ? 'Verifying...' : 'Verify and continue'}
                    </Button>
                    <Button disabled={requestOtpMutation.isPending} onClick={() => void sendOtp()}>
                      Resend code
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (phase === 'complete') {
    return (
      <main className="min-h-screen bg-background">
        <CandidateHero
          description="Your recording has been submitted. The hiring team will review it with your application."
          eyebrow={`${tenant?.name ?? 'Careers'} interview`}
          title="Interview complete"
        />
      </main>
    );
  }

  const isSubmitting = phase === 'submitting' || submitMutation.isPending;
  const reachedFinalQuestion = currentQuestion === questions.length - 1;

  return (
    <main className="min-h-screen bg-background">
      <CandidateHero
        description="Answer the questions by speaking naturally. You can re-record before moving to the next question."
        eyebrow={`${tenant?.name ?? 'Careers'} Stage 2`}
        title="Voice interview"
        meta={<span className="rounded-md border border-white/15 bg-white/10 px-2 py-1 text-xs text-white">Question {currentQuestion + 1} / {questions.length}</span>}
      />
      <section className="relative z-10 mx-auto -mt-12 max-w-4xl space-y-5 px-4 pb-14 sm:px-6">
        <div className="rounded-md border border-line bg-surface p-5 shadow-[0_22px_55px_-14px_rgba(15,23,42,0.24)] sm:p-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <CandidateField label="Years of experience" required>
              <CandidateInput disabled={isSubmitting} min={0} onChange={(event) => setYearsExperience(event.target.value)} step={0.5} type="number" value={yearsExperience} />
            </CandidateField>
            <CandidateField label="Current role" required>
              <CandidateInput disabled={isSubmitting} onChange={(event) => setCurrentRole(event.target.value)} placeholder="Senior Engineer" value={currentRole} />
            </CandidateField>
            <CandidateField label="Notice period" required>
              <CandidateSelect disabled={isSubmitting} onChange={(event) => setNoticePeriod(event.target.value)} value={noticePeriod}>
                <option>Immediate</option>
                <option>15 days</option>
                <option>30 days</option>
                <option>60 days</option>
                <option>90 days</option>
              </CandidateSelect>
            </CandidateField>
          </div>
        </div>

        <div className="overflow-hidden rounded-md border border-line bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.24)]">
          <div className="border-b border-line bg-raised px-5 py-5 sm:px-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{activeQuestion.title}</p>
            <h2 className="mt-2 text-xl font-semibold leading-snug text-ink">{activeQuestion.prompt}</h2>
          </div>
          <div className="space-y-5 p-5 sm:p-8">
            {localError ? <p className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-bad"><AlertCircle className="mt-0.5 h-4 w-4" />{localError}</p> : null}
            {recordState === 'idle' ? (
              <div className="grid min-h-60 place-items-center rounded-md border border-dashed border-line bg-raised p-8 text-center">
                <div>
                  <Mic className="mx-auto h-12 w-12 text-accent-hover" strokeWidth={1.4} />
                  <p className="mx-auto mt-4 max-w-md text-sm text-muted">Start when ready. Speak clearly and stop when your answer is complete.</p>
                  <Button className="mt-5" disabled={isSubmitting} icon={<Mic className="h-4 w-4" />} onClick={() => void startRecording()} variant="primary">
                    Start recording
                  </Button>
                </div>
              </div>
            ) : null}
            {recordState === 'recording' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <span className="h-3 w-3 rounded-full bg-red-500" />
                    Recording
                    <span className="rounded-md bg-raised px-2 py-0.5 font-mono text-xs text-muted">{formatDuration(elapsedMs)}</span>
                  </div>
                  <Button icon={<Square className="h-4 w-4 fill-current" />} onClick={stopRecording} variant="danger">
                    Stop
                  </Button>
                </div>
                <AudioWaveVisualizer active stream={stream} />
              </div>
            ) : null}
            {recordState === 'review' && recordings[currentQuestion] ? (
              <div className="rounded-md border border-line bg-raised p-4">
                <p className="text-sm font-semibold text-ink">Answer recorded</p>
                <p className="mt-1 text-sm text-muted">{formatDuration(recordings[currentQuestion]?.durationMs ?? 0)} captured</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button disabled={isSubmitting} icon={<RotateCcw className="h-4 w-4" />} onClick={rerecord}>
                    Re-record
                  </Button>
                  {reachedFinalQuestion ? (
                    <Button disabled={!allAnswered || isSubmitting} icon={isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} onClick={() => void submitInterview()} variant="primary">
                      {isSubmitting ? 'Submitting...' : 'Submit interview'}
                    </Button>
                  ) : (
                    <Button disabled={isSubmitting} onClick={nextQuestion} variant="primary">
                      Next question
                    </Button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
