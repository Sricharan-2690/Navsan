import { useEffect, useRef } from 'react';

type AudioWaveVisualizerProps = {
  stream: MediaStream | null;
  active: boolean;
  /** Number of vertical bars drawn from the spectrum. */
  barCount?: number;
  className?: string;
};

/**
 * Real-time frequency bars from the microphone stream (Web Audio Analyser).
 */
export function AudioWaveVisualizer({
  stream,
  active,
  barCount = 48,
  className,
}: AudioWaveVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!stream || !active) {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    let audioCtx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let cancelled = false;

    const start = async () => {
      try {
        audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.82;
        source.connect(analyser);

        const ctx2d = canvas.getContext('2d');
        if (!ctx2d || cancelled) {
          await audioCtx.close();
          return;
        }

        const data = new Uint8Array(analyser.frequencyBinCount);
        const gap = 2;

        const resize = () => {
          const parent = canvas.parentElement;
          const w = parent?.clientWidth ?? 640;
          const cssH = 112;
          const dpr = Math.min(window.devicePixelRatio ?? 1, 2);
          canvas.style.width = `${w}px`;
          canvas.style.height = `${cssH}px`;
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(cssH * dpr);
          ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        const ro = new ResizeObserver(resize);
        if (canvas.parentElement) ro.observe(canvas.parentElement);

        const draw = () => {
          if (cancelled || !analyser) return;
          rafRef.current = requestAnimationFrame(draw);
          analyser.getByteFrequencyData(data);

          const w = canvas.clientWidth || 640;
          const h = canvas.clientHeight || 112;
          ctx2d.clearRect(0, 0, w, h);

          const bars = barCount;
          const binChunk = Math.max(1, Math.floor(data.length / bars));
          const barW = (w - (bars - 1) * gap) / bars;

          for (let i = 0; i < bars; i++) {
            let peak = 0;
            const start = i * binChunk;
            for (let j = 0; j < binChunk && start + j < data.length; j++) {
              peak = Math.max(peak, data[start + j] ?? 0);
            }
            const norm = peak / 255;
            const minBar = 6;
            const height = minBar + norm * (h * 0.82);
            const x = i * (barW + gap);
            const y = (h - height) / 2;
            const grad = ctx2d.createLinearGradient(0, y, 0, y + height);
            grad.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
            grad.addColorStop(1, 'rgba(14, 165, 233, 0.45)');
            ctx2d.fillStyle = grad;
            ctx2d.beginPath();
            const r = Math.min(4, barW / 2);
            ctx2d.roundRect(x, y, barW, height, r);
            ctx2d.fill();
          }
        };

        draw();

        cleanupRef.current = () => {
          cancelled = true;
          cancelAnimationFrame(rafRef.current);
          ro.disconnect();
          try {
            source?.disconnect();
            analyser?.disconnect();
          } catch {
            /* ignore */
          }
          void audioCtx?.close();
          cleanupRef.current = null;
        };
      } catch {
        /* mic graph failed; parent still has recording */
      }
    };

    void start();

    return () => {
      if (cleanupRef.current) cleanupRef.current();
    };
  }, [stream, active, barCount]);

  return (
    <div
      className={className}
      role="img"
      aria-label={active ? 'Live audio level' : 'Audio level idle'}
    >
      <canvas ref={canvasRef} className="block w-full rounded-lg bg-slate-950/80" />
    </div>
  );
}
