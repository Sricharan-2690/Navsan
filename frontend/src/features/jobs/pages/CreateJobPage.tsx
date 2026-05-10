import { Copy, FileText, LayoutTemplate, Pencil, Sparkles, type LucideIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@/shared/ui/cn';

type Tile = {
  to: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  recommended?: boolean;
};

const TILES: Tile[] = [
  {
    to: '/jobs/create/import',
    icon: FileText,
    title: 'Import a JD',
    subtitle: 'Paste a JD or upload a doc',
    recommended: true,
  },
  {
    to: '/jobs/create/ai',
    icon: Sparkles,
    title: 'Draft with AI',
    subtitle: 'Describe the role in one line',
  },
  {
    to: '/jobs/create/clone',
    icon: Copy,
    title: 'Clone a past role',
    subtitle: 'Reuse one of your published roles',
  },
  {
    to: '/jobs/create/template',
    icon: LayoutTemplate,
    title: 'Use a template',
    subtitle: 'Start from a pre-built role spec',
  },
  {
    to: '/jobs/create/scratch',
    icon: Pencil,
    title: 'Start from scratch',
    subtitle: 'Fill the form yourself, no AI assist',
  },
];

export function CreateJobPage() {
  const navigate = useNavigate();

  return (
    <div className="max-w-5xl px-10 py-10">
      <button
        type="button"
        onClick={() => navigate('/jobs')}
        className="tb-focus mb-6 text-[13px] text-muted hover:text-ink"
      >
        ← All roles
      </button>
      <div className="mb-2 text-[13px] font-medium text-muted">Create a new role</div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
        How do you want to start?
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Pick the path that matches what you have.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {TILES.map((tile) => (
          <PickerTile key={tile.to} tile={tile} />
        ))}
      </div>
    </div>
  );
}

function PickerTile({ tile }: { tile: Tile }) {
  const Icon = tile.icon;
  return (
    <Link
      to={tile.to}
      className={cn(
        'tb-focus group block rounded-md border bg-surface p-6 shadow-sm transition hover:border-accent-line hover:shadow-md',
        tile.recommended ? 'border-accent-line bg-accent-soft' : 'border-line',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-md',
            tile.recommended ? 'bg-surface text-accent-hover' : 'bg-surface-2 text-ink',
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
        {tile.recommended && (
          <span className="rounded-sm border border-accent-line bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-accent-hover">
            Recommended
          </span>
        )}
      </div>
      <div className="mt-4 text-[15px] font-semibold text-ink">{tile.title}</div>
      <div className="mt-1 text-[13px] leading-relaxed text-muted">{tile.subtitle}</div>
    </Link>
  );
}
