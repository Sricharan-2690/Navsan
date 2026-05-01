import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-6">
      <div className="w-full max-w-md text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-muted)]">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-[var(--color-foreground)]">
          We can't find that page
        </h1>
        <p className="mt-3 text-sm text-[var(--color-muted)]">
          The link may be expired or mistyped. If you arrived here from an
          interview email, the token has expired — please contact the recruiter
          for a fresh link.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-10 items-center rounded-xl bg-[var(--color-primary)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--color-cta)]"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
