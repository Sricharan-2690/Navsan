import sgMail from '@sendgrid/mail';
import { envConfig } from '../config/env.js';

if (envConfig.SENDGRID_API_KEY) {
  sgMail.setApiKey(envConfig.SENDGRID_API_KEY);
}

export interface EmailPayload {
  to: string;
  subject: string;
  template: string;
  otp?: string;           // For stage2-otp template
  pending_count?: number; // For digest-summary template
  data?: Record<string, unknown>;
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  const { to, subject, template, data } = payload;

  // Simple template engine mock
  // In a real app, you might use Handlebars or EJS
  let html = `<p>Hello,</p><p>This is a notification for your application.</p>`;
  
  if (template === 'application-received') {
    html = `<h1>Application Received</h1><p>Hi ${data?.name || 'Candidate'}, we have received your application for <strong>${data?.job_title}</strong>. We will review it shortly.</p>`;

  } else if (template === 'stage2-invite') {
    html = `<h1>🎉 You Passed Stage 1!</h1><p>Hi ${data?.name || 'Candidate'}, congratulations! Your resume matched the requirements for <strong>${data?.job_title}</strong>.</p><p>Please click the link below to proceed to Stage 2 and record your audio response.</p><p><a href="${data?.stage2_link || '#'}">Proceed to Stage 2 →</a></p>`;

  } else if (template === 'stage2-otp') {
    html = `<h1>Your Verification Code</h1><p>Hi there,</p><p>Use the code below to verify your identity and access your Stage 2 audio submission.</p><h2 style="letter-spacing: 8px; font-size: 36px; text-align: center;">${payload.otp || '------'}</h2><p>This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>`;

  } else if (template === 'shortlisted') {
    html = `<h1>🎊 Congratulations, you've been Shortlisted!</h1><p>Hi ${data?.name || 'Candidate'},</p><p>Great news! The recruitment team at <strong>${data?.company || 'the company'}</strong> has reviewed your full application and decided to shortlist you for <strong>${data?.job_title || 'the role'}</strong>.</p><p>You will hear from them shortly with next steps. Keep an eye on your inbox!</p>`;

  } else if (template === 'rejected') {
    html = `<h1>Update on Your Application</h1><p>Hi ${data?.name || 'Candidate'},</p><p>Thank you for your interest in <strong>${data?.job_title || 'the role'}</strong> and for taking the time to go through our process.</p><p>After careful consideration, we will not be moving forward with your application at this time. We encourage you to apply for future openings.</p>`;

  } else if (template === 'digest-summary') {
    html = `<h1>📋 Candidates Waiting for Your Review</h1><p>Hi ${data?.name || 'Recruiter'},</p><p>You have <strong>${payload.pending_count || 0} candidate(s)</strong> with completed AI reports waiting for your review on the Talent Bridge dashboard.</p><p><a href="${data?.dashboard_link || 'https://talentbridge.io/dashboard'}">Go to Dashboard →</a></p><p><small>You are receiving this because you have not logged into the dashboard in the last 24 hours. This is a one-time nudge — no further emails will be sent until tomorrow.</small></p>`;
  }

  const msg = {
    to,
    from: envConfig.SENDGRID_FROM_EMAIL,
    subject,
    html,
  };

  if (!envConfig.SENDGRID_API_KEY || envConfig.SENDGRID_API_KEY === '') {
    console.log(`[Email Mock] To: ${to}, Subject: ${subject}`);
    console.log(`[Email Mock] Content: ${html}`);
    return;
  }

  try {
    await sgMail.send(msg);
    console.log(`[Email sent via SendGrid] To: ${to}`);
  } catch (error: any) {
    console.error('[SendGrid Error]', error.response?.body || error.message);
    throw error;
  }
}
