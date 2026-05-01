import { useMutation } from '@tanstack/react-query';
import {
  requestStage2Otp,
  verifyStage2Otp,
  type Stage2OtpRequestResponse,
  type Stage2OtpVerifyResponse,
} from '@/modules/jobs/services/interviewService';

export function useStage2RequestOtp() {
  return useMutation<Stage2OtpRequestResponse, unknown, { token: string }>({
    mutationFn: ({ token }) => requestStage2Otp(token),
  });
}

export function useStage2VerifyOtp() {
  return useMutation<Stage2OtpVerifyResponse, unknown, { token: string; otp: string }>({
    mutationFn: ({ token, otp }) => verifyStage2Otp(token, otp),
  });
}
