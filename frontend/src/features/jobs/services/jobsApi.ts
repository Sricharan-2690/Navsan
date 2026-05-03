import { api } from '@/shared/api/client';
import { toApiRequestError } from '@/shared/api/errors';
import type { Job, JobApplicant } from '@/shared/types/domain';
import { normalizeJob, normalizeJobApplicantsResponse, normalizeJobsResponse } from '@/features/jobs/services/jobNormalizers';
import type { CreateJobPayload } from '@/features/jobs/services/createJobPayload';

export type JobFilters = {
  location?: string;
  department?: string;
};

export async function fetchJobs(filters?: JobFilters): Promise<Job[]> {
  try {
    const { data } = await api.get<unknown>('/v1/jobs', { params: filters });
    return normalizeJobsResponse(data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function fetchJob(jobId: string): Promise<Job> {
  try {
    const { data } = await api.get<unknown>(`/v1/jobs/${encodeURIComponent(jobId)}`);
    return normalizeJob(data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function createJob(input: CreateJobPayload): Promise<Job> {
  try {
    const { data } = await api.post<unknown>('/v1/jobs', input);
    return normalizeJob(data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function closeJob(jobId: string): Promise<void> {
  try {
    await api.delete(`/v1/jobs/${encodeURIComponent(jobId)}`);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function fetchJobApplicants(jobId: string): Promise<JobApplicant[]> {
  try {
    const { data } = await api.get<unknown>(`/v1/jobs/${encodeURIComponent(jobId)}/candidates`);
    return normalizeJobApplicantsResponse(data, jobId);
  } catch (error) {
    throw toApiRequestError(error);
  }
}
