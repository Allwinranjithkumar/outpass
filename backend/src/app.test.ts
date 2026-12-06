import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { AppConfig } from './config.js';

function makeTempConfig(): AppConfig {
  const tempDir = os.tmpdir();
  return {
    port: 0,
    portalMode: 'mock',
    portalBaseUrl: 'https://hms.psgitech.ac.in',
    minPollIntervalSeconds: 300,
    presetsFile: path.join(tempDir, `hostel-leave-presets-${Date.now()}-${Math.random()}.json`),
  };
}

describe('HostelLeave API (mock mode)', () => {
  const createdFiles: string[] = [];

  afterEach(async () => {
    for (const f of createdFiles.splice(0)) {
      await fs.rm(f, { force: true });
    }
  });

  it('returns health status in mock mode', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      mode: 'mock',
      minPollIntervalSeconds: 300,
    });
  });

  it('lists seeded mock leaves and approval steps', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const listRes = await request(app).get('/api/leaves');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.leaves)).toBe(true);
    expect(listRes.body.leaves.length).toBeGreaterThan(0);

    const firstId = listRes.body.leaves[0].id;
    const approvalRes = await request(app).get(`/api/leaves/${firstId}/approval`);
    expect(approvalRes.status).toBe(200);
    expect(Array.isArray(approvalRes.body.steps)).toBe(true);
    expect(approvalRes.body.steps.length).toBeGreaterThan(0);
  });

  it('applies a new leave and allows cancelling it', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const applyRes = await request(app).post('/api/leaves').send({
      leaveType: 'IV Year Outing',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Father',
      hourWise: true,
      isHalfDay: false,
      fromDt: '2026-12-07T16:00',
      toDt: '2026-12-07T18:00',
      reason: 'Bookstore visit',
    });

    expect(applyRes.status).toBe(201);
    expect(applyRes.body.leave.status).toBe('Pending');
    expect(applyRes.body.leave.reason).toBe('Bookstore visit');

    const cancelRes = await request(app).delete(`/api/leaves/${applyRes.body.leave.id}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.leave.status).toBe('Cancelled');
  });

  it('rejects half-day leave without session', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const res = await request(app).post('/api/leaves').send({
      leaveType: 'Personal Leave',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Mother',
      hourWise: false,
      isHalfDay: true,
      fromDt: '2026-12-07T09:00',
      toDt: '2026-12-07T13:00',
      reason: 'Errand',
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details.session).toBeDefined();
  });

  it('creates, lists, and deletes presets in JSON store', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const initial = await request(app).get('/api/presets');
    expect(initial.status).toBe(200);
    expect(initial.body.presets.length).toBeGreaterThanOrEqual(3);

    const created = await request(app).post('/api/presets').send({
      name: 'Quick Temple Visit',
      leaveType: 'Special Permission',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Mother',
      reason: 'Temple visit',
      defaultDurationHours: 2,
      hourWise: true,
      isHalfDay: false,
    });
    expect(created.status).toBe(201);
    expect(created.body.preset.name).toBe('Quick Temple Visit');

    const del = await request(app).delete(`/api/presets/${created.body.preset.id}`);
    expect(del.status).toBe(204);
  });

  it('returns 501 when portalMode is real (unimplemented until Step 5)', async () => {
    const config = makeTempConfig();
    config.portalMode = 'real';
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const res = await request(app).get('/api/leaves');
    expect(res.status).toBe(501);
    expect(res.body.code).toBe('REAL_PORTAL_NOT_CONFIGURED');
  });
});
