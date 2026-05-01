import { useMutation } from '@tanstack/react-query';
import {
  submitStage2Audio,
  type Stage2FormResponses,
  type Stage2SubmitResponse,
} from '@/modules/jobs/services/interviewService';

export type UseStage2SubmitVars = {
  token: string;
  sessionToken: string;
  audioBlob: Blob;
  formResponses: Stage2FormResponses;
};

export function useStage2Submit() {
  return useMutation<Stage2SubmitResponse, unknown, UseStage2SubmitVars>({
    mutationFn: ({ token, sessionToken, audioBlob, formResponses }) =>
      submitStage2Audio(token, sessionToken, audioBlob, formResponses),
  });
}
