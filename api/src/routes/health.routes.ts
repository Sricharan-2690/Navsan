import { FastifyInstance } from 'fastify';
import { getHealth } from '../controllers/health.controller.js';

export async function healthRoutes(app: FastifyInstance) {
    app.get('/healthz', getHealth);
}