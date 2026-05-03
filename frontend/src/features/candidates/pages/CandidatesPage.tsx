import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useCandidates } from '@/features/candidates/hooks/useCandidates';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';

export function CandidatesPage() {
  const [search, setSearch] = useState('');
  const candidatesQuery = useCandidates();
  const candidates = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return candidatesQuery.data ?? [];
    return (candidatesQuery.data ?? []).filter((candidate) =>
      [candidate.name, candidate.email, candidate.location, candidate.headline].join(' ').toLowerCase().includes(term),
    );
  }, [candidatesQuery.data, search]);

  return (
    <section>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Candidates</h1>
        <p className="mt-1 text-sm text-muted">Tenant-level candidate directory. Job-specific application reports live inside each role.</p>
      </div>
      <div className="mb-4 flex max-w-md items-center gap-2 rounded-md border border-line bg-surface px-3">
        <Search className="h-4 w-4 text-muted" />
        <input
          className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search candidates"
          value={search}
        />
      </div>
      {candidatesQuery.isLoading ? <LoadingBlock label="Loading candidates" /> : null}
      {candidatesQuery.isError ? (
        <ErrorBlock message={candidatesQuery.error.message} onRetry={() => void candidatesQuery.refetch()} />
      ) : null}
      {!candidatesQuery.isLoading && !candidatesQuery.isError && candidates.length === 0 ? (
        <EmptyBlock title="No candidates found" detail="Candidates appear after applications are submitted." />
      ) : null}
      {candidates.length > 0 ? (
        <div className="overflow-hidden rounded-md border border-line bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-raised text-xs font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {candidates.map((candidate) => (
                <tr className="hover:bg-accent-soft" key={candidate.id}>
                  <td className="px-4 py-4">
                    <Link className="font-medium hover:text-accent-hover" to={`/candidates/${candidate.id}`}>{candidate.name}</Link>
                  </td>
                  <td className="px-4 py-4 text-muted">{candidate.email || 'No email'}</td>
                  <td className="px-4 py-4 text-muted">{candidate.headline || candidate.location || 'No profile context'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
