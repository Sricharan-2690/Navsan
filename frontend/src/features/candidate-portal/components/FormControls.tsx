import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { cn } from '@/shared/ui/cn';

export function CandidateField({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
        {required ? <span className="ml-1 text-bad">*</span> : null}
      </span>
      <div className="mt-2">{children}</div>
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function CandidateInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-10 w-full rounded-md border border-line bg-white px-3 text-sm outline-none transition focus:border-accent',
        className,
      )}
      {...props}
    />
  );
}

export function CandidateSelect({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-10 w-full rounded-md border border-line bg-white px-3 text-sm outline-none transition focus:border-accent',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

