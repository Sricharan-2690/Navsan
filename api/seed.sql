-- TALENT BRIDGE: LOCAL DEV SEED DATA
-- This script provisions realistic demo data while maintaining referential integrity.
-- IMPORTANT: Locally, both master and tenant tables reside in `talentbridge_master`.

-- 1. CLEANUP (Optional, drop existing data to prevent unique constraint violations on re-runs)
-- Truncate reverses the order of creation
TRUNCATE TABLE ai_agent_results, ai_reports, recruiter_actions, notifications, applications, candidates, jobs, users, tenant_billing, tenant_branding, tenants, super_admins CASCADE;

-- 2. MASTER DATA
-- Super Admins
INSERT INTO super_admins (id, email, name, role) VALUES 
('11111111-1111-1111-1111-111111111111', 'super@talentbridge.io', 'Admin Core', 'super_admin');

-- Tenants (Using talentbridge_master as db_name for local docker testing for navsan)
INSERT INTO tenants (id, name, subdomain, db_name, plan, status) VALUES 
('22222222-2222-2222-2222-222222222221', 'Navsan Corp', 'navsan', 'talentbridge_master', 'enterprise', 'active'),
('22222222-2222-2222-2222-222222222222', 'Acme Solutions', 'acme', 'talentbridge_acme', 'standard', 'active');

-- Tenant Branding
INSERT INTO tenant_branding (tenant_id, logo_url, primary_color, secondary_color) VALUES 
('22222222-2222-2222-2222-222222222221', 'https://example.com/navsan-logo.png', '#3B82F6', '#1E40AF'),
('22222222-2222-2222-2222-222222222222', 'https://example.com/acme-logo.png', '#10B981', '#047857');

-- Tenant Billing
INSERT INTO tenant_billing (tenant_id, plan_type, billing_cycle, amount) VALUES 
('22222222-2222-2222-2222-222222222221', 'enterprise', 'annual', 12000.00),
('22222222-2222-2222-2222-222222222222', 'standard', 'monthly', 499.00);

-- 3. TENANT DATA (Users & Jobs)
-- Users (Recruiters / Managers)
INSERT INTO users (id, email, name, role) VALUES 
-- Navsan Users
('33333333-3333-3333-3333-333333333331', 'alice@navsan.com', 'Alice Walker', 'recruiter'),
('33333333-3333-3333-3333-333333333332', 'bob@navsan.com', 'Bob Smith', 'manager'),
('33333333-3333-3333-3333-333333333333', 'admin@navsan.com', 'Navsan Admin', 'admin'),
-- Acme Users
('33333333-3333-3333-3333-333333333334', 'charlie@acme.com', 'Charlie Day', 'recruiter'),
('33333333-3333-3333-3333-333333333335', 'diana@acme.com', 'Diana Prince', 'recruiter'),
('33333333-3333-3333-3333-333333333336', 'admin@acme.com', 'Acme Admin', 'admin');

-- Jobs
INSERT INTO jobs (id, title, description, requirements, department, location, match_threshold, created_by, closing_date, core_skills) VALUES 
-- Navsan Jobs
('44444444-4444-4444-4444-444444444441', 'Senior Backend Engineer', 'Node.js/Fastify distributed systems role.', 'TypeScript, PostgreSQL, Azure', 'Engineering', 'Remote', 75, '33333333-3333-3333-3333-333333333331', '2026-05-15 23:59:59+00', '["Node.js", "TypeScript", "PostgreSQL"]'),
('44444444-4444-4444-4444-444444444442', 'Product Manager', 'Lead our core AI product initiatives.', 'Agile, SaaS experience', 'Product', 'New York, NY', 65, '33333333-3333-3333-3333-333333333332', '2026-05-30 23:59:59+00', NULL),
('44444444-4444-4444-4444-444444444443', 'DevOps Specialist', 'Manage infra via Bicep and Docker.', 'Docker, Azure, CI/CD', 'Engineering', 'Austin, TX', 70, '33333333-3333-3333-3333-333333333331', '2026-06-10 23:59:59+00', NULL),
('44444444-4444-4444-4444-444444444447', 'vinay kumar', 'Default description for vinay kumar role.', 'Default requirements', 'Engineering', 'Remote', 60, '33333333-3333-3333-3333-333333333331', '2026-12-31 23:59:59+00', NULL),
-- Acme Jobs
('44444444-4444-4444-4444-444444444444', 'Marketing Lead', 'Drive engagement and growth.', 'SEO, Content Strategy', 'Marketing', 'London, UK', 60, '33333333-3333-3333-3333-333333333334', '2026-07-01 23:59:59+00', NULL),
('44444444-4444-4444-4444-444444444445', 'Frontend Developer', 'Build React SPAs.', 'React, Redux, CSS', 'Engineering', 'Remote', 70, '33333333-3333-3333-3333-333333333335', '2026-08-01 23:59:59+00', NULL),
('44444444-4444-4444-4444-444444444446', 'Sales Executive', 'Close B2B enterprise deals.', 'Salesforce, B2B', 'Sales', 'Chicago, IL', 55, '33333333-3333-3333-3333-333333333334', '2026-04-30 23:59:59+00', NULL);

-- 4. CANDIDATES & APPLICATIONS
-- Candidates
INSERT INTO candidates (id, name, email, phone, consent_flag, preferred_name, current_city, relocation_status, linkedin_url, portfolio_url, gender_identity, disability_status, veteran_status, future_opportunities_consent) VALUES 
('55555555-5555-5555-5555-555555555551', 'Rahul Sharma', 'rahul@gmail.com', '9999999999', true, 'Rahul', 'Bangalore', 'yes', 'linkedin.com/in/rahul', 'github.com/rahul', 'Man', 'No', 'No', true),
('55555555-5555-5555-5555-555555555552', 'Sarah Jenkins', 'sarah.j@outlook.com', '8888888888', true, 'Sarah', 'San Francisco', 'no', 'linkedin.com/in/sarahj', NULL, 'Woman', 'No', 'No', true),
('55555555-5555-5555-5555-555555555553', 'Michael Chen', 'm.chen@yahoo.com', '7777777777', true, NULL, 'Austin', 'yes', 'linkedin.com/in/mchen', 'github.com/mchen', 'Man', 'No', 'No', true),
('55555555-5555-5555-5555-555555555554', 'Elena Rodriguez', 'elena.rod@gmail.com', '6666666666', true, 'Elena', 'London', 'open to discuss', 'linkedin.com/in/elenarod', NULL, 'Woman', 'No', 'No', false),
('55555555-5555-5555-5555-555555555555', 'David Kim', 'dkim99@gmail.com', '5555555555', true, 'Dave', 'Chicago', 'yes', 'linkedin.com/in/dkim', NULL, 'Man', 'No', 'No', true),
-- New Candidate 1 for Job 1 (Senior Backend Engineer)
('55555555-5555-5555-5555-555555555556', 'Sophia Lee', 'sophia.lee@gmail.com', '4444444444', true, 'Sophia', 'New York', 'open to discuss', 'linkedin.com/in/sophialee', 'github.com/sophial', 'Woman', 'No', 'No', true),
-- New Candidate 2 for Job 1 (Senior Backend Engineer)
('55555555-5555-5555-5555-555555555557', 'James Wilson', 'jwilson@hotmail.com', '3333333333', true, 'Jim', 'Seattle', 'yes', 'linkedin.com/in/jwilson', 'github.com/jwil', 'Man', 'No', 'No', true),
-- New Candidate 1 for Job 2 (Product Manager)
('55555555-5555-5555-5555-555555555558', 'Olivia Martinez', 'olivia.m@gmail.com', '2222222222', true, 'Liv', 'Miami', 'no', 'linkedin.com/in/oliviam', NULL, 'Woman', 'No', 'No', true),
-- New Candidate 2 for Job 2 (Product Manager)
('55555555-5555-5555-5555-555555555559', 'William Brown', 'will.brown@outlook.com', '1111111111', true, 'Will', 'Denver', 'yes', 'linkedin.com/in/willb', 'github.com/wbrown', 'Man', 'Prefer not to say', 'No', false);

-- Applications
INSERT INTO applications (id, candidate_id, job_id, status, resume_blob_url, audio_blob_url, stage, stage1_score, years_of_experience, "current_role", highest_qualification, notice_period, earliest_start_date, expected_ctc, current_ctc, work_auth_status, visa_sponsorship_needed, has_relative, relative_details, has_non_compete, non_compete_details, other_conflict, other_conflict_details, data_processing_consent, accuracy_declaration) VALUES 
-- Navsan Backend Role (Rahul is shortisted)
('66666666-6666-6666-6666-666666666661', '55555555-5555-5555-5555-555555555551', '44444444-4444-4444-4444-444444444441', 'shortlisted', 'blob_url_1', 'audio_url_1', 2, 85, 4.5, 'Backend Developer', 'Batchelor''s', '1 Month', '2026-06-01', 120000, 95000, true, false, false, NULL, false, NULL, false, NULL, true, true),
-- Navsan Product Role (Sarah is review_ready)
('66666666-6666-6666-6666-666666666662', '55555555-5555-5555-5555-555555555552', '44444444-4444-4444-4444-444444444442', 'review_ready', 'blob_url_2', 'audio_url_2', 2, 80, 6.0, 'Product Owner', 'Master''s', 'Immediate', '2026-05-15', 140000, 120000, true, false, false, NULL, false, NULL, false, NULL, true, true),
-- Navsan DevOps Role (Michael is processing audio)
('66666666-6666-6666-6666-666666666663', '55555555-5555-5555-5555-555555555553', '44444444-4444-4444-4444-444444444443', 'processing', 'blob_url_3', 'audio_url_3', 2, 72, 3.0, 'Cloud Engineer', 'Batchelor''s', '2 Months', '2026-07-01', 110000, 90000, false, true, false, NULL, false, NULL, false, NULL, true, true),
-- Acme Frontend Role (Elena is awaiting audio)
('66666666-6666-6666-6666-666666666664', '55555555-5555-5555-5555-555555555554', '44444444-4444-4444-4444-444444444445', 'awaiting_audio', 'blob_url_4', NULL, 1, 90, 5.0, 'UI Developer', 'Batchelor''s', 'Immediate', '2026-05-01', 115000, 100000, true, false, false, NULL, false, NULL, false, NULL, true, true),
-- Acme Sales Role (David was rejected at stage 1)
('66666666-6666-6666-6666-666666666665', '55555555-5555-5555-5555-555555555555', '44444444-4444-4444-4444-444444444446', 'rejected', 'blob_url_5', NULL, 1, 45, 1.5, 'Sales Associate', 'diploma', 'Immediate', '2026-04-20', 60000, 50000, true, false, true, 'Uncle in HR', false, NULL, false, NULL, true, true),
-- New Application for Sophia Lee (Navsan Backend Role)
('66666666-6666-6666-6666-666666666666', '55555555-5555-5555-5555-555555555556', '44444444-4444-4444-4444-444444444441', 'submitted', 'blob_url_sophia', NULL, 1, NULL, 5.5, 'Lead Engineer', 'Master''s', '3 Weeks', '2026-05-20', 135000, 115000, true, false, false, NULL, false, NULL, false, NULL, true, true),
-- New Application for James Wilson (Navsan Backend Role)
('66666666-6666-6666-6666-666666666667', '55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444441', 'submitted', 'blob_url_james', NULL, 1, NULL, 2.0, 'Junior Dev', 'Batchelor''s', 'Immediate', '2026-05-01', 95000, 80000, false, true, false, NULL, true, 'Minor non-compete for 1 yr', false, NULL, true, true),
-- New Application for Olivia Martinez (Navsan Product Role)
('66666666-6666-6666-6666-666666666668', '55555555-5555-5555-5555-555555555558', '44444444-4444-4444-4444-444444444442', 'submitted', 'blob_url_olivia', NULL, 1, NULL, 7.0, 'Senior PM', 'Master''s', '2 Months', '2026-07-01', 160000, 140000, true, false, false, NULL, false, NULL, false, NULL, true, true),
-- New Application for William Brown (Navsan Product Role)
('66666666-6666-6666-6666-666666666669', '55555555-5555-5555-5555-555555555559', '44444444-4444-4444-4444-444444444442', 'submitted', 'blob_url_william', NULL, 1, NULL, 4.0, 'Product Analyst', 'Batchelor''s', '1 Month', '2026-06-01', 115000, 95000, true, false, false, NULL, false, NULL, true, 'Advisory role at startup', true, true);

-- 5. AI REPORTS
-- Reports
INSERT INTO ai_reports (id, application_id, overall_score, confidence_level, combined_report, processing_time_ms, llm_provider) VALUES 
('77777777-7777-7777-7777-777777777771', '66666666-6666-6666-6666-666666666661', 88, 'high', '{"summary": "Exceptional Node.js architecture understanding."}', 15000, 'anthropic'),
('77777777-7777-7777-7777-777777777772', '66666666-6666-6666-6666-666666666662', 78, 'medium', '{"summary": "Strong agile experience but communication lacks depth."}', 14000, 'anthropic');

-- Agent Results (6 standard LangGraph agents for Rahul)
INSERT INTO ai_agent_results (report_id, agent_name, result, score, processing_time_ms) VALUES 
('77777777-7777-7777-7777-777777777771', 'technical', '{"details":"Strong TypeScript and PG skills"}', 90, 4000),
('77777777-7777-7777-7777-777777777771', 'communication', '{"details":"Clear articulation during audio evaluation"}', 85, 3000),
('77777777-7777-7777-7777-777777777771', 'experience', '{"details":"4 years matching requirements"}', 88, 2000),
('77777777-7777-7777-7777-777777777771', 'culture_fit', '{"details":"Shows extreme ownership"}', 92, 2500),
('77777777-7777-7777-7777-777777777771', 'role_specific', '{"details":"Misses deep Azure experience, good AWS"}', 75, 4500),
('77777777-7777-7777-7777-777777777771', 'overall', '{"details":"Calculated mean"}', 88, 100);

-- Agent Results (for Sarah)
INSERT INTO ai_agent_results (report_id, agent_name, result, score, processing_time_ms) VALUES 
('77777777-7777-7777-7777-777777777772', 'experience', '{"details":"Great SaaS background"}', 85, 3000),
('77777777-7777-7777-7777-777777777772', 'communication', '{"details":"Rambling answers"}', 60, 2000);

-- 6. AUDIT TRAILS
-- Recruiter Actions
INSERT INTO recruiter_actions (application_id, user_id, action, reason, previous_status, new_status) VALUES 
('66666666-6666-6666-6666-666666666661', '33333333-3333-3333-3333-333333333331', 'shortlisted', 'Incredible candidate, moving to interview.', 'review_ready', 'shortlisted');

-- Notifications
INSERT INTO notifications (recipient_email, type, subject, status) VALUES 
('rahul@gmail.com', 'stage2_invite', 'You passed! Next Steps', 'sent'),
('sarah.j@outlook.com', 'application_received', 'Application Received', 'sent'),
('dkim99@gmail.com', 'rejected', 'Update on your application', 'sent');

-- End of File
