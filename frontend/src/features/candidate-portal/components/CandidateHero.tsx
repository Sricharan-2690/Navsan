import type { ReactNode } from 'react';
import { useTenant } from '@/features/tenant/TenantContext';

export function CandidateHero({
  eyebrow,
  title,
  description,
  meta,
}: {
  eyebrow: string;
  title: string;
  description: string;
  meta?: ReactNode;
}) {
  const { tenant } = useTenant();
  return (
    <header className="relative isolate overflow-hidden border-b border-white/10 bg-slate-950">
      <img
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-90"
        decoding="async"
        src="/apply-banner.svg"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-slate-900/45" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/30" aria-hidden />
      <div className="relative z-10 mx-auto max-w-5xl px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-16">
        <div className="mb-8 flex items-center gap-2 text-white">
          <span className="h-3 w-3 rounded-sm bg-accent" aria-hidden />
          <span className="text-sm font-semibold">{tenant?.name ?? 'Careers'}</span>
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-200">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-tight text-white sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-200">{description}</p>
        {meta ? <div className="mt-5">{meta}</div> : null}
      </div>
    </header>
  );
}

