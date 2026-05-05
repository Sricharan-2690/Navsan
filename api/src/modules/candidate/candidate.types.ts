// Candidate TypeScript types

export interface CandidateInput {
  name: string;
  email: string;
  phone?: string;
  consent_flag: boolean;
  consent_ip_address?: string;
  consent_notice_version?: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  consent_flag: boolean;
  consent_timestamp: string | null;
  consent_ip_address: string | null;
  consent_notice_version: string | null;
  is_flagged?: boolean;
  created_at: string;
}
