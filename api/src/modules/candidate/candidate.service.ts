import { Knex } from 'knex';
import { Candidate, CandidateInput } from './candidate.types.js';

export async function createCandidateService(db: Knex, input: CandidateInput): Promise<Candidate> {
  const [candidate] = await db('candidates')
    .insert(input)
    .onConflict('email')
    .merge() // Upsert pattern if they already exist
    .returning('*');

  return candidate;
}

export async function listCandidatesService(db: Knex): Promise<Candidate[]> {
  return db('candidates').orderBy('created_at', 'desc');
}

export async function getCandidateService(db: Knex, id: string): Promise<Candidate | undefined> {
  return db('candidates').where({ id }).first();
}