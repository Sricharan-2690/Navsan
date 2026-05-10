import { clampWeight } from '@/features/jobs/createjob/draftHelpers';

export function WeightSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-ink">{label}</span>
        <span className="font-mono text-[12px] font-semibold text-ink">{value}/10</span>
      </div>
      <input
        type="range"
        min={1}
        max={10}
        value={value}
        onChange={(e) => onChange(clampWeight(Number(e.target.value)))}
        className="mt-1 w-full"
      />
    </div>
  );
}
