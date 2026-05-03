import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { AppShell } from '@/app/shell/AppShell';
import { LoadingBlock } from '@/shared/ui/StateBlock';
import { NotFound } from '@/pages/NotFound';

const JobsPage = lazy(() => import('@/features/jobs/pages/JobsPage').then((module) => ({ default: module.JobsPage })));
const CreateJobPage = lazy(() =>
  import('@/features/jobs/pages/CreateJobPage').then((module) => ({ default: module.CreateJobPage })),
);
const JobDetailPage = lazy(() =>
  import('@/features/jobs/pages/JobDetailPage').then((module) => ({ default: module.JobDetailPage })),
);
const CandidatesPage = lazy(() =>
  import('@/features/candidates/pages/CandidatesPage').then((module) => ({ default: module.CandidatesPage })),
);
const CandidateDetailPage = lazy(() =>
  import('@/features/candidates/pages/CandidateDetailPage').then((module) => ({ default: module.CandidateDetailPage })),
);
const ApplicationProfilePage = lazy(() =>
  import('@/features/candidates/pages/ApplicationProfilePage').then((module) => ({ default: module.ApplicationProfilePage })),
);
const SettingsAccountPage = lazy(() =>
  import('@/pages/SettingsAccountPage').then((module) => ({ default: module.SettingsAccountPage })),
);
const ExternalApplyPage = lazy(() =>
  import('@/features/candidate-portal/pages/ExternalApplyPage').then((module) => ({ default: module.ExternalApplyPage })),
);
const ExternalInterviewPage = lazy(() =>
  import('@/features/candidate-portal/pages/ExternalInterviewPage').then((module) => ({ default: module.ExternalInterviewPage })),
);
const ApplicationStatusPage = lazy(() =>
  import('@/features/candidate-portal/pages/ApplicationStatusPage').then((module) => ({ default: module.ApplicationStatusPage })),
);
const TenantsAdminPage = lazy(() =>
  import('@/features/admin/pages/TenantsAdminPage').then((module) => ({ default: module.TenantsAdminPage })),
);

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Routes>
        <Route path="/apply/:jobId" element={<ExternalApplyPage />} />
        <Route path="/interview/:token" element={<ExternalInterviewPage />} />
        <Route path="/stage2/:token" element={<ExternalInterviewPage />} />
        <Route path="/applications/:id/status" element={<ApplicationStatusPage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<Navigate replace to="/jobs" />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/jobs/create" element={<CreateJobPage />} />
            <Route path="/jobs/:jobId" element={<JobDetailPage />} />
            <Route path="/jobs/:jobId/candidates/:applicationId" element={<ApplicationProfilePage />} />
            <Route path="/candidates" element={<CandidatesPage />} />
            <Route path="/candidates/:id" element={<CandidateDetailPage />} />
            <Route path="/platform/tenants" element={<TenantsAdminPage />} />
            <Route path="/settings/account" element={<SettingsAccountPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
