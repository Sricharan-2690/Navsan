import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApplicationReport } from '@/features/candidates/hooks/useCandidates';
import { FullReport } from '@/features/candidates/components/DecisionCard/FullReport';
import { VerdictBanner } from '@/features/candidates/components/DecisionCard/VerdictBanner';
import { deriveRecommendation } from '@/features/candidates/utils/recommendation';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { isApplicationId } from '@/shared/lib/url-guards';

export function ApplicationReportPage() {
  const { jobId, applicationId } = useParams();
  const reportQuery = useApplicationReport(applicationId);

  if (!jobId || !applicationId) return <Navigate to="/queue" replace />;
  if (!isApplicationId(applicationId)) return <Navigate to={`/jobs/${jobId}`} replace />;
  if (reportQuery.isLoading) return <LoadingBlock label="Loading full report" />;
  if (reportQuery.isError)
    return (
      <ErrorBlock
        message={reportQuery.error.message}
        onRetry={() => void reportQuery.refetch()}
      />
    );

  const report = reportQuery.data;
  if (!report) return null;

  const candidatePath = `/jobs/${jobId}/candidates/${applicationId}`;
  const candidateName = report.candidate?.name ?? 'Candidate';
  const recommendation = deriveRecommendation(report.aiReport ?? null);

  return (
    <div className="max-w-[1280px] px-10 pb-32 pt-6">
      <div className="mb-6 flex items-center gap-3 text-[13px]">
        <Link
          to={candidatePath}
          className="tb-focus inline-flex items-center gap-1.5 text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {candidateName}
        </Link>
        <span className="text-muted-2">·</span>
        <span className="font-medium text-ink">Full report</span>
      </div>

      <header className="mb-6">
        <h1 className="text-[20px] font-semibold tracking-tight text-ink">
          {candidateName}
        </h1>
        {report.job?.title && (
          <p className="mt-1 text-[13px] text-muted">{report.job.title}</p>
        )}
      </header>

      {report.aiReport && (
        <div className="mb-5">
          <VerdictBanner report={report} recommendation={recommendation} />
        </div>
      )}

      <FullReport report={report.aiReport ?? null} />
    </div>
  );
}
