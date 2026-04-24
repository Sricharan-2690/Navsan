// Candidate TypeScript types

export interface CandidateInput {
  name: string;
  email: string;
  phone?: string;
  preferred_name?: string;
  current_city?: string;
  relocation_status?: string;
  linkedin_url?: string;
  portfolio_url?: string;
  gender_identity?: string;
  disability_status?: string;
  veteran_status?: string;
  future_opportunities_consent?: boolean;
  consent_flag: boolean;
  consent_ip_address?: string;
  consent_notice_version?: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  preferred_name: string | null;
  current_city: string | null;
  relocation_status: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  gender_identity: string | null;
  disability_status: string | null;
  veteran_status: string | null;
  future_opportunities_consent: boolean;
  consent_flag: boolean;
  consent_timestamp: string | null;
  consent_ip_address: string | null;
  consent_notice_version: string | null;
  created_at: string;
}
