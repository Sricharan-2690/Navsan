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
INSERT INTO jobs (id, title, description, requirements, department, location, match_threshold, created_by, closing_date, job_metadata) VALUES
-- Navsan Jobs
('44444444-4444-4444-4444-444444444441', 'Senior Backend Engineer', 'Node.js/Fastify distributed systems role.', 'TypeScript, PostgreSQL, Azure', 'Engineering', 'Remote', 75, '33333333-3333-3333-3333-333333333331', '2026-05-15 23:59:59+00', '{"core_skills": ["Node.js", "TypeScript", "PostgreSQL"]}'),
('44444444-4444-4444-4444-444444444442', 'Product Manager', 'Lead our core AI product initiatives.', 'Agile, SaaS experience', 'Product', 'New York, NY', 65, '33333333-3333-3333-3333-333333333332', '2026-05-30 23:59:59+00', '{}'),
('44444444-4444-4444-4444-444444444443', 'DevOps Specialist', 'Manage infra via Bicep and Docker.', 'Docker, Azure, CI/CD', 'Engineering', 'Austin, TX', 70, '33333333-3333-3333-3333-333333333331', '2026-06-10 23:59:59+00', '{}'),
('44444444-4444-4444-4444-444444444447', 'vinay kumar', 'Default description for vinay kumar role.', 'Default requirements', 'Engineering', 'Remote', 60, '33333333-3333-3333-3333-333333333331', '2026-12-31 23:59:59+00', '{}'),
-- Acme Jobs
('44444444-4444-4444-4444-444444444444', 'Marketing Lead', 'Drive engagement and growth.', 'SEO, Content Strategy', 'Marketing', 'London, UK', 60, '33333333-3333-3333-3333-333333333334', '2026-07-01 23:59:59+00', '{}'),
('44444444-4444-4444-4444-444444444445', 'Frontend Developer', 'Build React SPAs.', 'React, Redux, CSS', 'Engineering', 'Remote', 70, '33333333-3333-3333-3333-333333333335', '2026-08-01 23:59:59+00', '{}'),
('44444444-4444-4444-4444-444444444446', 'Sales Executive', 'Close B2B enterprise deals.', 'Salesforce, B2B', 'Sales', 'Chicago, IL', 55, '33333333-3333-3333-3333-333333333334', '2026-04-30 23:59:59+00', '{}');

-- 4. CANDIDATES & APPLICATIONS
-- Candidates
INSERT INTO candidates (id, name, email, phone, consent_flag, is_flagged) VALUES
('55555555-5555-5555-5555-555555555551', 'Rahul Sharma', 'rahul@gmail.com', '9999999999', true, false),
('55555555-5555-5555-5555-555555555552', 'Sarah Jenkins', 'sarah.j@outlook.com', '8888888888', true, false),
('55555555-5555-5555-5555-555555555553', 'Michael Chen', 'm.chen@yahoo.com', '7777777777', true, false),
('55555555-5555-5555-5555-555555555554', 'Elena Rodriguez', 'elena.rod@gmail.com', '6666666666', true, false),
('55555555-5555-5555-5555-555555555555', 'David Kim', 'dkim99@gmail.com', '5555555555', true, false),
-- New Candidate 1 for Job 1 (Senior Backend Engineer)
('55555555-5555-5555-5555-555555555556', 'Sophia Lee', 'sophia.lee@gmail.com', '4444444444', true, false),
-- New Candidate 2 for Job 1 (Senior Backend Engineer)
('55555555-5555-5555-5555-555555555557', 'James Wilson', 'jwilson@hotmail.com', '3333333333', true, false),
('55555555-5555-5555-5555-555555555558', 'Olivia Martinez', 'olivia.m@gmail.com', '2222222222', true, false),
('55555555-5555-5555-5555-555555555559', 'William Brown', 'will.brown@outlook.com', '1111111111', true, false);

-- Applications
INSERT INTO applications (id, candidate_id, job_id, status, resume_blob_url, audio_blob_url, stage, stage1_score, form_data, recruiter_notes) VALUES
-- Navsan Backend Role (Rahul is shortisted)

('66666666-6666-6666-6666-666666666661', '55555555-5555-5555-5555-555555555551', '44444444-4444-4444-4444-444444444441', 'shortlisted', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/44444444-4444-4444-4444-444444444441/resume/rahul_sharma_resume.pdf', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/applications/66666666-6666-6666-6666-666666666661/audio/rahul_sharma_response.webm', 2, 85, '{"years_of_experience": 4.5, "current_role": "Backend Developer", "highest_qualification": "Batchelor''s", "current_city": "Bangalore", "linkedin_url": "linkedin.com/in/rahul"}'),
-- Navsan Product Role (Sarah is review_ready)
('66666666-6666-6666-6666-666666666662', '55555555-5555-5555-5555-555555555552', '44444444-4444-4444-4444-444444444442', 'review_ready', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/44444444-4444-4444-4444-444444444442/resume/sarah_jenkins_resume.pdf', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/applications/66666666-6666-6666-6666-666666666662/audio/sarah_jenkins_response.webm', 2, 80, '{"years_of_experience": 6.0, "current_role": "Product Owner", "highest_qualification": "Master''s", "current_city": "San Francisco", "linkedin_url": "linkedin.com/in/sarahj"}'),
-- Navsan DevOps Role (Michael is processing audio)
('66666666-6666-6666-6666-666666666663', '55555555-5555-5555-5555-555555555553', '44444444-4444-4444-4444-444444444443', 'processing', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/44444444-4444-4444-4444-444444444443/resume/michael_chen_resume.pdf', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/applications/66666666-6666-6666-6666-666666666663/audio/michael_chen_response.webm', 2, 72, '{"years_of_experience": 3.0, "current_role": "Cloud Engineer", "highest_qualification": "Batchelor''s", "current_city": "Austin", "linkedin_url": "linkedin.com/in/mchen"}'),
-- Acme Frontend Role (Elena is awaiting audio)
('66666666-6666-6666-6666-666666666664', '55555555-5555-5555-5555-555555555554', '44444444-4444-4444-4444-444444444445', 'awaiting_audio', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222222/44444444-4444-4444-4444-444444444445/resume/elena_rodriguez_resume.pdf', NULL, 1, 90, '{"years_of_experience": 5.0, "current_role": "UI Developer", "highest_qualification": "Batchelor''s", "current_city": "London", "linkedin_url": "linkedin.com/in/elenarod"}'),
-- Acme Sales Role (David was rejected at stage 1)
('66666666-6666-6666-6666-666666666665', '55555555-5555-5555-5555-555555555555', '44444444-4444-4444-4444-444444444446', 'rejected', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222222/44444444-4444-4444-4444-444444444446/resume/david_kim_resume.pdf', NULL, 1, 45, '{"years_of_experience": 2.0, "current_role": "Junior Sales", "highest_qualification": "Batchelor''s", "current_city": "Chicago", "linkedin_url": "linkedin.com/in/dkim"}'),
-- New Application for Sophia (Senior Backend Engineer, Navsan) - Ready for review
('66666666-6666-6666-6666-666666666666', '55555555-5555-5555-5555-555555555556', '44444444-4444-4444-4444-444444444441', 'review_ready', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/44444444-4444-4444-4444-444444444441/resume/sophia_lee_resume.pdf', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/applications/66666666-6666-6666-6666-666666666666/audio/sophia_lee_response.webm', 2, 88, '{"years_of_experience": 5.5, "current_role": "Backend Engineer", "highest_qualification": "Master''s", "current_city": "New York", "linkedin_url": "linkedin.com/in/sophialee"}'),
-- New Application for James (Senior Backend Engineer, Navsan) - Shortlisted
('66666666-6666-6666-6666-666666666667', '55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444441', 'shortlisted', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/44444444-4444-4444-4444-444444444441/resume/james_wilson_resume.pdf', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/applications/66666666-6666-6666-6666-666666666667/audio/james_wilson_response.webm', 2, 92, '{"years_of_experience": 7.0, "current_role": "Senior Developer", "highest_qualification": "Batchelor''s", "current_city": "Seattle", "linkedin_url": "linkedin.com/in/jwilson"}'),
-- New Application for Olivia (Product Manager, Navsan) - Screening
('66666666-6666-6666-6666-666666666668', '55555555-5555-5555-5555-555555555558', '44444444-4444-4444-4444-444444444442', 'screening', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/44444444-4444-4444-4444-444444444442/resume/olivia_martinez_resume.pdf', NULL, 1, NULL, '{"years_of_experience": 4.0, "current_role": "Product Manager", "highest_qualification": "Batchelor''s", "current_city": "Miami", "linkedin_url": "linkedin.com/in/oliviam"}'),
-- New Application for William (Product Manager, Navsan) - Awaiting Audio
('66666666-6666-6666-6666-666666666669', '55555555-5555-5555-5555-555555555559', '44444444-4444-4444-4444-444444444442', 'awaiting_audio', 'https://devtbstorage.blob.core.windows.net/talentbridge/22222222-2222-2222-2222-222222222221/44444444-4444-4444-4444-444444444442/resume/william_brown_resume.pdf', NULL, 1, 85, '{"years_of_experience": 8.0, "current_role": "Senior PM", "highest_qualification": "MBA", "current_city": "Denver", "linkedin_url": "linkedin.com/in/willb"}');

>>>>>>> 493ad9d (fix: resolve candidate resume view errors in hiring portal)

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
