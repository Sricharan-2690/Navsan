import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/shared/components/AppShell';
import { ProtectedRoute } from '@/shared/components/ProtectedRoute';
import { NotFound } from '@/shared/components/NotFound';

const JobList = lazy(() =>
  import('@/modules/jobs/pages/JobList').then((m) => ({ default: m.JobList })),
);
const CreateJob = lazy(() =>
  import('@/modules/jobs/pages/CreateJob').then((m) => ({ default: m.CreateJob })),
);
const JobApplicantsPage = lazy(() =>
  import('@/modules/jobs/pages/JobApplicantsPage').then((m) => ({
    default: m.JobApplicantsPage,
  })),
);
const CandidateList = lazy(() =>
  import('@/modules/candidates/pages/CandidateList').then((m) => ({
    default: m.CandidateList,
  })),
);
const CandidateDetail = lazy(() =>
  import('@/modules/candidates/pages/CandidateDetail').then((m) => ({
    default: m.CandidateDetail,
  })),
);
const JobCandidateProfilePage = lazy(() =>
  import('@/modules/candidates/pages/JobCandidateProfilePage').then((m) => ({
    default: m.JobCandidateProfilePage,
  })),
);
const TalentPool = lazy(() =>
  import('@/modules/talent-pool/pages/TalentPool').then((m) => ({
    default: m.TalentPool,
  })),
);
const ExternalApplyPage = lazy(() =>
  import('@/modules/jobs/pages/ExternalApplyPage').then((m) => ({
    default: m.ExternalApplyPage,
  })),
);
const ExternalAiInterviewPage = lazy(() =>
  import('@/modules/jobs/pages/ExternalAiInterviewPage').then((m) => ({
    default: m.ExternalAiInterviewPage,
  })),
);
const ExternalApplicationStatusPage = lazy(() =>
  import('@/modules/jobs/pages/ExternalApplicationStatusPage').then((m) => ({
    default: m.ExternalApplicationStatusPage,
  })),
);
const SettingsAccountPage = lazy(() =>
  import('@/modules/settings/pages/SettingsAccountPage').then((m) => ({
    default: m.SettingsAccountPage,
  })),
);
const SettingsNotificationsPage = lazy(() =>
  import('@/modules/settings/pages/SettingsNotificationsPage').then((m) => ({
    default: m.SettingsNotificationsPage,
  })),
);
const SettingsPreferencesPage = lazy(() =>
  import('@/modules/settings/pages/SettingsPreferencesPage').then((m) => ({
    default: m.SettingsPreferencesPage,
  })),
);
const LoginPage = lazy(() =>
  import('@/modules/auth/pages/LoginPage').then((m) => ({
    default: m.LoginPage,
  })),
);

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <p className="text-sm font-medium text-[var(--color-muted)] animate-pulse">
        Loading…
      </p>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public candidate-facing routes — no auth required */}
        <Route path="/apply/:jobId" element={<ExternalApplyPage />} />
        <Route
          path="/interview/:token"
          element={<ExternalAiInterviewPage />}
        />
        <Route
          path="/applications/:id/status"
          element={<ExternalApplicationStatusPage />}
        />
        <Route path="/login" element={<LoginPage />} />

        {/* Recruiter routes — gated by ProtectedRoute. Stub login today; real
            Microsoft Entra External ID OIDC PKCE lands in a follow-up PR. */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<Navigate to="/jobs" replace />} />
            <Route path="/jobs" element={<JobList />} />
            <Route path="/jobs/create" element={<CreateJob />} />
            <Route path="/jobs/:jobId" element={<JobApplicantsPage />} />
            <Route
              path="/jobs/:jobId/candidates/:applicationId"
              element={<JobCandidateProfilePage />}
            />
            <Route path="/candidates" element={<CandidateList />} />
            <Route path="/candidates/:id" element={<CandidateDetail />} />
            <Route path="/talent-pool" element={<TalentPool />} />
            <Route path="/settings/account" element={<SettingsAccountPage />} />
            <Route
              path="/settings/notifications"
              element={<SettingsNotificationsPage />}
            />
            <Route
              path="/settings/preferences"
              element={<SettingsPreferencesPage />}
            />
          </Route>
        </Route>

        {/* Catch-all for mistyped or expired URLs (e.g. stale Stage 2 tokens) */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
