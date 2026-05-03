import { useEffect, useRef, useState } from 'react';
import { cn } from '@/shared/ui/cn';

export function AudioWaveVisualizer({
  stream,
  active,
  className,
}: {
  stream: MediaStream | null;
  active: boolean;
  className?: string;
}) {
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: 28 }, () => 12));
  const animationRef = useRef(0);

  useEffect(() => {
    if (!active || !stream) {
      setLevels(Array.from({ length: 28 }, () => 12));
      return undefined;
    }
    const AudioContextClass = window.AudioContext;
    const audioContext = new AudioContextClass();
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 128;
    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    function draw() {
      analyser.getByteFrequencyData(data);
      const bucketSize = Math.max(1, Math.floor(data.length / 28));
      const next = Array.from({ length: 28 }, (_, index) => {
        const start = index * bucketSize;
        const chunk = data.slice(start, start + bucketSize);
        const average = chunk.reduce((sum, value) => sum + value, 0) / Math.max(1, chunk.length);
        return Math.max(10, Math.min(96, Math.round((average / 255) * 100)));
      });
      setLevels(next);
      animationRef.current = window.requestAnimationFrame(draw);
    }

    draw();
    return () => {
      window.cancelAnimationFrame(animationRef.current);
      source.disconnect();
      void audioContext.close();
    };
  }, [active, stream]);

  return (
    <div className={cn('flex h-28 items-end gap-1 rounded-md border border-line bg-slate-950 p-3', className)} aria-label={active ? 'Live audio level' : 'Audio level idle'}>
      {levels.map((level, index) => (
        <span
          className="flex-1 rounded-full bg-accent"
          key={index}
          style={{ height: `${level}%`, opacity: active ? 0.35 + level / 160 : 0.22 }}
        />
      ))}
    </div>
  );
}

