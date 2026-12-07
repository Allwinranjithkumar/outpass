import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { AppConfig } from './config.js';
import { RealPortalClient } from './portal/realClient.js';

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

  it('requires college login before accessing leaves and isolates per-student sessions', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const unauth = await request(app).get('/api/leaves');
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe('UNAUTHORIZED');

    const demoRes = await request(app).get('/api/auth/demo-students');
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.students.length).toBeGreaterThanOrEqual(3);

    const badLogin = await request(app).post('/api/auth/login').send({
      username: '22CS001',
      password: 'wrong-password',
    });
    expect(badLogin.status).toBe(401);

    const loginAllwin = await request(app).post('/api/auth/login').send({
      username: '22cs001',
      password: 'psg@2026',
    });
    expect(loginAllwin.status).toBe(200);
    expect(loginAllwin.body.authenticated).toBe(true);
    expect(loginAllwin.body.rollNumber).toBe('22CS001');
    expect(loginAllwin.body.studentName).toBe('Allwin R');

    const allwinLeaves = await request(app).get('/api/leaves');
    expect(allwinLeaves.status).toBe(200);
    expect(allwinLeaves.body.leaves.some((l: { reason: string }) => l.reason.includes('Dental'))).toBe(true);

    const loginPriya = await request(app).post('/api/auth/login').send({
      username: '22EC042',
      password: 'psg@2026',
    });
    expect(loginPriya.status).toBe(200);
    expect(loginPriya.body.studentName).toBe('Priya S');

    const priyaLeaves = await request(app).get('/api/leaves');
    expect(priyaLeaves.status).toBe(200);
    expect(priyaLeaves.body.leaves.every((l: { hostelRoom: string }) => l.hostelRoom === 'G-Block - 208')).toBe(true);
  });

  it('lists seeded mock leaves and approval steps after login', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    await request(app).post('/api/auth/login').send({ username: '22CS001', password: 'psg@2026' });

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

  it('applies a new leave, simulates approval, and allows cancelling pending leave', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    await request(app).post('/api/auth/login').send({ username: '22CS001', password: 'psg@2026' });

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

    const parentRes = await request(app)
      .post(`/api/leaves/${applyRes.body.leave.id}/simulate-approval`)
      .send({ decision: 'Approved', step: 'parent' });
    expect(parentRes.status).toBe(200);
    expect(parentRes.body.leave.status).toBe('Pending');
    expect(parentRes.body.steps[0].status).toBe('Approved');
    expect(parentRes.body.steps[1].status).toBe('Pending');

    const simRes = await request(app)
      .post(`/api/leaves/${applyRes.body.leave.id}/simulate-approval`)
      .send({ decision: 'Approved', step: 'warden' });
    expect(simRes.status).toBe(200);
    expect(simRes.body.leave.status).toBe('Approved');
    expect(simRes.body.steps.every((s: { status: string }) => s.status === 'Approved')).toBe(true);

    const applySecond = await request(app).post('/api/leaves').send({
      leaveType: 'IV Year Outing',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Father',
      hourWise: true,
      isHalfDay: false,
      fromDt: '2026-12-08T16:00',
      toDt: '2026-12-08T18:00',
      reason: 'Stationery',
    });
    const cancelRes = await request(app).delete(`/api/leaves/${applySecond.body.leave.id}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.leave.status).toBe('Cancelled');
  });

  it('rejects half-day leave without session', async () => {
    const config = makeTempConfig();
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    await request(app).post('/api/auth/login').send({ username: '22CS001', password: 'psg@2026' });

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

  it('returns 401 when portalMode is real and unauthenticated', async () => {
    const config = makeTempConfig();
    config.portalMode = 'real';
    createdFiles.push(config.presetsFile);
    const app = createApp({ config });

    const res = await request(app).get('/api/leaves');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('RealPortalClient authenticates, lists leaves, and triggers parent-approval-request on apply', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';
      calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });

      if (url.endsWith('/Hostel/Token')) {
        return new Response(
          JSON.stringify({ access_token: 'tok-123', userName: '715523105002' }),
          { status: 200, headers: { 'set-cookie': '.AspNet.Cookies=abc; path=/' } }
        );
      }
      if (url.includes('/api/user/account/userinfo')) {
        return new Response(
          JSON.stringify({
            FullName: 'ALLWIN R',
            StudentId: 10494,
            Department: 'Electrical and Electronics Engineering',
            RegisterNumber: '715523105002',
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/admission/student/hostel-odata')) {
        return new Response(
          JSON.stringify([
            {
              Student_Seq: 10494,
              Batch: 'BE(EEE) 2023-2027',
              Enterprise_Seq: 2,
              ParentMobileNo: '9655668795',
              MotherMobileNumber: '9894163785',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/api/hostel-security/leave-type')) {
        return new Response(
          JSON.stringify([{ Hostel_Leave_Type_Seq: 1, LeaveTypeName: 'Weekly Off' }]),
          { status: 200 }
        );
      }
      if (url.includes('/api/hostel-security/student-leave/student/10494')) {
        return new Response(
          JSON.stringify([
            {
              Hostel_Student_Leave_Seq: 1117948,
              LeaveType: 'Weekly Off',
              LeaveFromDate: '2026-12-07T08:30:00',
              LeaveToDate: '2026-12-07T18:30:00',
              LeaveReason: 'Home',
              Status: 'New',
              StatusMasterCode: 'NW',
              CommunicationType: 'WTSAPP',
              HostelName: 'A3 BLOCK (BOYS)',
              RoomName: 'A3 122',
              ApprovalStatuses: [
                { Role: 'Parent', StaffName: 'RANJITH KUMAR P', ApprovalStatus: 'Requested', SortOrder: 1 },
                { Role: 'Deputy Warden', StaffName: 'BALAKUMAR P', ApprovalStatus: 'Requested', SortOrder: 2 },
              ],
            },
          ]),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/hostel-security/student-leave') && method === 'POST') {
        return new Response(
          JSON.stringify({ IsSuccess: true, Result: 1117948, ErrorMessages: [] }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/hostel-security/student-leave/parent-approval-request')) {
        return new Response('', { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };

    const client = new RealPortalClient('https://hms.psgitech.ac.in', mockFetch);
    const session = await client.login('715523105002', 'secret');
    expect(session.authenticated).toBe(true);
    expect(session.studentName).toBe('ALLWIN R');
    expect(session.hostelRoom).toBe('A3 BLOCK (BOYS) - A3 122');

    const created = await client.applyLeave({
      leaveType: 'Weekly Off',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Mother',
      hourWise: false,
      isHalfDay: false,
      fromDt: '2026-12-07T08:30',
      toDt: '2026-12-07T18:30',
      reason: 'Home',
    });
    expect(created.id).toBe('1117948');
    expect(
      calls.some((c) => c.url.endsWith('/parent-approval-request') && c.body?.includes('"Hostel_Student_Leave_Seq":1117948'))
    ).toBe(true);
  });
});
