import { describe, expect, it } from 'vitest';
import {
  buildCreateJobPayload,
  buildDraftJobDescriptionHtml,
  INITIAL_CREATE_JOB_FORM,
  mergeCoreSkills,
} from '@/features/jobs/services/createJobPayload';

describe('create job payload', () => {
  it('maps the strict wizard state into the backend job contract', () => {
    const form = {
      ...INITIAL_CREATE_JOB_FORM,
      jobTitle: 'Senior React Engineer',
      department: 'Engineering',
      workType: 'Hybrid' as const,
      employmentType: 'Full-time' as const,
      requiredExperienceYears: '4',
      salaryMin: '1800000',
      salaryMax: '2600000',
      salaryCurrency: 'inr',
      openingDate: '2026-05-01',
      closingDate: '2026-06-01',
      skillMatching: 'strict' as const,
      mustHaveSkills: ['React', 'TypeScript', 'React'],
      toolProficiencies: ['PostgreSQL'],
      softSkills: ['Stakeholder communication'],
      evalWeightTechnical: 12,
      evalWeightCommunication: 7,
      evalWeightCulturalFit: 8,
      evalWeightDomain: 0,
      matchThreshold: 45,
      disqualifiers: ['No production React experience', ''],
      niceToHaves: ['Mentoring experience'],
    };

    const payload = buildCreateJobPayload(form, '<h2>Role</h2><p>Build recruiter workflows.</p>');

    expect(payload).toMatchObject({
      title: 'Senior React Engineer',
      department: 'Engineering',
      description: 'Role Build recruiter workflows.',
      opening_date: '2026-05-01T00:00:00.000Z',
      closing_date: '2026-06-01T00:00:00.000Z',
      work_type: 'Hybrid',
      employment_type: 'Full-time',
      required_experience_years: 4,
      match_threshold: 45,
      skill_requirement_level: 'strict',
      salary_range: { min: 1800000, max: 2600000, currency: 'INR' },
      core_skills: ['React', 'TypeScript', 'PostgreSQL', 'Stakeholder communication'],
      evaluation_criteria: {
        technical_skills: 10,
        communication: 7,
        cultural_fit: 8,
        domain_knowledge: 1,
      },
      red_flags: {
        custom: ['No production React experience'],
        predefined: [],
      },
      nice_to_have: {
        custom: ['Mentoring experience'],
        predefined: [],
      },
    });
  });

  it('keeps flexible skill categories as requirements while merging core skills', () => {
    const form = {
      ...INITIAL_CREATE_JOB_FORM,
      jobTitle: 'Platform Engineer',
      department: 'Infrastructure',
      requiredExperienceYears: '3',
      matchThreshold: 101,
      flexibleCategories: [
        { name: 'Frontend', skills: ['React'] },
        { name: 'Backend', skills: ['Node.js', 'Fastify'] },
        { name: 'Databases', skills: ['PostgreSQL'] },
        { name: 'Cloud & DevOps', skills: [] },
      ],
    };

    expect(mergeCoreSkills(form)).toEqual(['React', 'Node.js', 'Fastify', 'PostgreSQL']);

    const payload = buildCreateJobPayload(form, '');

    expect(payload.requirements).toBe('Frontend: React\nBackend: Node.js, Fastify\nDatabases: PostgreSQL');
    expect(payload.description).toBe('Platform Engineer details to be finalized.');
    expect(payload.match_threshold).toBe(100);
  });

  it('generates a draft description from wizard inputs', () => {
    const html = buildDraftJobDescriptionHtml({
      ...INITIAL_CREATE_JOB_FORM,
      jobTitle: 'Product Designer',
      department: 'Design',
      mustHaveSkills: ['Figma'],
      skillMatching: 'strict',
      requiredExperienceYears: '5',
    });

    expect(html).toContain('<h2>Product Designer</h2>');
    expect(html).toContain('<strong>Department:</strong> Design');
    expect(html).toContain('<strong>Stage 1 progression threshold:</strong> 75%');
    expect(html).toContain('Figma');
  });
});
