import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { useApplicationReport } from '@/features/candidates/hooks/useCandidates';
import { fetchApplicationResume } from '@/features/candidates/services/candidatesApi';
import { getResumeErrorMessage } from '@/shared/lib/resume-errors';
import { isApplicationId } from '@/shared/lib/url-guards';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';

export function ApplicationResumePage() {
  const { jobId, applicationId } = useParams();
  const reportQuery = useApplicationReport(applicationId);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  const candidateName = reportQuery.data?.candidate?.name ?? 'Candidate';
  const backPath =
    jobId && applicationId ? `/jobs/${jobId}/candidates/${applicationId}` : '/queue';

  useEffect(() => {
    if (!applicationId || !isApplicationId(applicationId)) return;

    let objectUrl: string | null = null;
    let cancelled = false;

    const load = async () => {
      setIsLoadingPdf(true);
      setLoadError(null);
      setPdfUrl(null);
      try {
        const blob = await fetchApplicationResume(applicationId);
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setPdfUrl(objectUrl);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : getResumeErrorMessage());
        }
      } finally {
        if (!cancelled) setIsLoadingPdf(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [applicationId, retryCount]);

  const title = useMemo(() => `${candidateName} — Resume`, [candidateName]);

  if (!jobId || !applicationId) return <Navigate to="/queue" replace />;
  if (!isApplicationId(applicationId)) return <Navigate to={`/jobs/${jobId}`} replace />;

  return (
    <div className="mx-auto max-w-[1200px] px-6 pb-16 pt-6">
      <div className="mb-5 flex items-center gap-3 text-[13px]">
        <Link
          to={backPath}
          className="tb-focus inline-flex items-center gap-1.5 text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to candidate
        </Link>
      </div>

      <header className="mb-4 flex items-center gap-2">
        <FileText className="h-5 w-5 text-muted-2" aria-hidden />
        <h1 className="text-[18px] font-semibold text-ink">{title}</h1>
      </header>

      {isLoadingPdf ? <LoadingBlock label="Opening resume" /> : null}

      {!isLoadingPdf && loadError ? (
        <ErrorBlock
          message={loadError}
          onRetry={() => setRetryCount((prev) => prev + 1)}
        />
      ) : null}

      {!isLoadingPdf && !loadError && pdfUrl ? (
        <div className="overflow-hidden rounded-md border border-line bg-surface">
          <iframe
            title={`${candidateName} resume`}
            src={pdfUrl}
            className="h-[min(80vh,900px)] w-full"
          />
        </div>
      ) : null}
    </div>
  );
}