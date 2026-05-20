/** API `code` values from GET /v1/applications/:id/resume error responses. */
export type ResumeErrorCode =
  | 'RESUME_MISSING'
  | 'RESUME_INVALID'
  | 'RESUME_NOT_FOUND'
  | 'RESUME_STORAGE_UNAVAILABLE'
  | 'RESUME_ACCESS_DENIED'
  | 'RESUME_DOWNLOAD_FAILED'
  | 'APPLICATION_NOT_FOUND';

const RESUME_ERROR_MESSAGES: Record<ResumeErrorCode, string> = {
  RESUME_MISSING:
    'This candidate has not uploaded a resume yet. You can follow up by email to request one.',
  RESUME_INVALID:
    'We could not read this resume file. Please ask the candidate to upload their resume again.',
  RESUME_NOT_FOUND:
    'This resume file is no longer available. It may have been removed or was never uploaded successfully.',
  RESUME_STORAGE_UNAVAILABLE:
    'Resume viewing is temporarily unavailable. Please try again in a few minutes or contact your administrator.',
  RESUME_ACCESS_DENIED:
    'You do not have permission to view this resume. Please contact your administrator if you need access.',
  RESUME_DOWNLOAD_FAILED:
    'We could not open this resume right now. Please try again in a few minutes.',
  APPLICATION_NOT_FOUND:
    'This application could not be found. It may have been removed or you may not have access.',
};

const DEFAULT_RESUME_MESSAGE =
  'We could not display this resume. Please try again or contact your administrator if the problem continues.';

/** Maps API error codes to hiring-manager-friendly copy (never show raw Azure XML). */
export function getResumeErrorMessage(code?: string | null, apiMessage?: string | null): string {
  if (code && code in RESUME_ERROR_MESSAGES) {
    return RESUME_ERROR_MESSAGES[code as ResumeErrorCode];
  }
  if (apiMessage && !looksLikeAzureXml(apiMessage)) {
    return apiMessage;
  }
  return DEFAULT_RESUME_MESSAGE;
}

export function looksLikeAzureXml(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return (
    normalized.includes('<error>') ||
    normalized.includes('publicaccessnotpermitted') ||
    normalized.includes('resourcenotfound') ||
    normalized.includes('this xml file does not appear to have any style information')
  );
}
