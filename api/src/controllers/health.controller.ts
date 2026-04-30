import { checkHealth } from '../services/health.service.js';

export async function getHealth() {
    return checkHealth();
}