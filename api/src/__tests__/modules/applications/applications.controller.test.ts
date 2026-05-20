import { describe, it, expect, vi } from 'vitest';
import { FastifyRequest, FastifyReply } from 'fastify';
import { getApplicationStatusController } from '../../../modules/applications/applications.controller.js';

describe('getApplicationStatusController', () => {
  it('returns 400 if tenant context is missing', async () => {
    const req = { params: { id: 'app-123' } } as unknown as FastifyRequest<{ Params: { id: string } }>;
    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const reply = { status } as unknown as FastifyReply;

    await getApplicationStatusController(req, reply);
    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith({ error: 'Tenant context missing' });
  });

  it('returns 404 if application is not found', async () => {
    const mockDb = vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      first: vi.fn().mockResolvedValue(null) // Not found
    })) as any;

    const req = {
      params: { id: 'app-123' },
      tenantDb: mockDb
    } as unknown as FastifyRequest<{ Params: { id: string } }>;
    
    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const reply = { status } as unknown as FastifyReply;

    await getApplicationStatusController(req, reply);

    expect(status).toHaveBeenCalledWith(404);
    expect(send).toHaveBeenCalledWith({ error: 'Application not found' });
  });

  it('returns application status details including updated_at', async () => {
    const mockApp = {
      status: 'review',
      stage: 'stage1',
      stage1_score: 85,
      updated_at: '2026-05-20T10:00:00.000Z'
    };
    
    const mockDb = vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      first: vi.fn().mockResolvedValue(mockApp)
    })) as any;

    const req = {
      params: { id: 'app-123' },
      tenantDb: mockDb
    } as unknown as FastifyRequest<{ Params: { id: string } }>;
    
    const send = vi.fn();
    const reply = { send } as unknown as FastifyReply;

    await getApplicationStatusController(req, reply);

    expect(send).toHaveBeenCalledWith({
      status: 'review',
      stage: 'stage1',
      stage1_score: 85,
      updated_at: '2026-05-20T10:00:00.000Z'
    });
  });
});
