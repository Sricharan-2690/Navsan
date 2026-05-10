import { useQueryClient } from '@tanstack/react-query';
import { useDashboardMetrics } from '@/features/dashboard/hooks/useDashboardMetrics';
import { ActiveRolesCard } from '@/features/dashboard/components/ActiveRolesCard';
import { DashboardHero } from '@/features/dashboard/components/DashboardHero';
import { KpiStrip } from '@/features/dashboard/components/KpiStrip';
import { UrgentActionsCard } from '@/features/dashboard/components/UrgentActionsCard';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';

const HERO_BAND_BG = 'color-mix(in srgb, var(--tb-accent) 10%, transparent)';

export function DashboardPage() {
  const queryClient = useQueryClient();
  const metrics = useDashboardMetrics();

  if (metrics.isLoading) {
    return (
      <div className="px-10 py-8">
        <LoadingBlock label="Loading your workspace" />
      </div>
    );
  }

  if (metrics.isError) {
    return (
      <div className="px-10 py-8">
        <ErrorBlock
          message="Could not load dashboard"
          onRetry={() => {
            void queryClient.invalidateQueries({ queryKey: ['jobs'] });
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-background">
      <div
        className="px-10 pb-24 pt-8"
        style={{ background: HERO_BAND_BG }}
      >
        <div className="mx-auto max-w-[1280px]">
          <DashboardHero metrics={metrics} />
        </div>
      </div>

      <div className="px-10 pb-10">
        <div className="relative mx-auto -mt-16 flex max-w-[1280px] flex-col gap-6">
          <KpiStrip metrics={metrics} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ActiveRolesCard metrics={metrics} />
            <UrgentActionsCard metrics={metrics} />
          </div>
        </div>
      </div>
    </div>
  );
}
