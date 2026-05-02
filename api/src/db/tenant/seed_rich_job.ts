import knex from 'knex';
import { db as masterDb } from '../knex.js';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

async function seed() {
  try {
    // Check if the tenant 'navsan' exists
    const tenant = await masterDb('tenants').where({ subdomain: 'navsan' }).first();
    if (!tenant) {
      console.log('Navsan tenant missing. Skipping.');
      process.exit(1);
    }

    const tenantDbName = tenant.db_name;
    const tdb = knex({
      client: 'pg',
      connection: {
        host: process.env.MASTER_DB_HOST || 'localhost',
        port: Number(process.env.MASTER_DB_PORT) || 5432,
        user: process.env.MASTER_DB_USER || 'postgres',
        password: process.env.MASTER_DB_PASSWORD || 'postgres',
        database: tenantDbName,
      },
    });

    const user = await tdb('users').first();
    if (!user) {
      console.log('No user found in tenant DB. Cannot seed job.');
      process.exit(1);
    }

    console.log(`Seeding complex job for tenant: ${tenantDbName} by user ${user.id}`);

    const job_posting = {
      role_overview: {
        job_title: "Senior Backend Engineer",
        department_team: "Platform Engineering",
        work_type: "Remote",
        employment_type: "Full-time",
        required_experience_years: 4.5,
        salary_range: {
          min: 80000,
          max: 120000,
          currency: "USD"
        },
        opening_date: "2026-04-18",
        closing_date: "2026-05-18"
      },
      skill_requirement_level: "flexible",
      onboarding_training: "short_ramp",
      core_skills: [
        "Python",
        "FastAPI",
        "PostgreSQL",
        "Docker",
        "REST APIs"
      ],
      evaluation_criteria: {
        technical_skills: 9,
        communication: 7,
        cultural_fit: 6,
        domain_knowledge_experience: 8
      },
      red_flags: {
        predefined: [
          "missing_core_skills",
          "no_relevant_experience",
          "salary_mismatch"
        ],
        custom: [
          "No experience with distributed systems",
          "Only worked in frontend roles"
        ]
      },
      nice_to_have: {
        predefined: [
          "startup_experience",
          "published_work"
        ],
        custom: [
          "Contributed to open-source Python projects",
          "Experience with Kubernetes"
        ]
      },
      candidate_expectation: "Looking for someone who can take ownership, think through problems clearly, and work independently without constant guidance.",
      match_threshold: 75
    };

    // Per LLD Section 2.3 hybrid: scalars stay flat, the 7 display/AI-input
    // fields live inside job_metadata JSONB.
    const jobData = {
      title: job_posting.role_overview.job_title,
      description: job_posting.candidate_expectation,
      department: job_posting.role_overview.department_team,
      work_type: job_posting.role_overview.work_type,
      employment_type: job_posting.role_overview.employment_type,
      required_experience_years: job_posting.role_overview.required_experience_years,
      opening_date: job_posting.role_overview.opening_date,
      closing_date: job_posting.role_overview.closing_date,
      skill_requirement_level: job_posting.skill_requirement_level,
      match_threshold: job_posting.match_threshold,
      created_by: user.id,
      job_metadata: JSON.stringify({
        salary_range: job_posting.role_overview.salary_range,
        core_skills: job_posting.core_skills,
        evaluation_criteria: job_posting.evaluation_criteria,
        red_flags: job_posting.red_flags,
        nice_to_have: job_posting.nice_to_have,
        onboarding_training: job_posting.onboarding_training,
        candidate_expectation: job_posting.candidate_expectation,
      }),
    };

    await tdb('jobs').insert(jobData);
    console.log('Successfully seeded rich job!');
    
    await tdb.destroy();
  } catch (err) {
    console.error('Seeding failed:', err);
  } finally {
    await masterDb.destroy();
  }
}

seed();
