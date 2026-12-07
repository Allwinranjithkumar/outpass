import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from './App';
import { isNewerVersion } from './utils/updater';

const mockLeaves = [
  {
    id: 'lv-1',
    portalLeaveId: 'HMS-2026-1001',
    leaveType: 'IV Year Outing',
    hostelRoom: 'B-Block - 314',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Father',
    hourWise: true,
    isHalfDay: false,
    fromDt: '2026-12-07T16:00:00.000Z',
    toDt: '2026-12-07T18:00:00.000Z',
    reason: 'Dental visit',
    status: 'Approved',
    lastCallDate: '2026-12-06T10:00:00.000Z',
    lastSyncedAt: '2026-12-06T10:00:00.000Z',
  },
];

const mockPresets = [
  {
    id: 'preset-1',
    name: 'Evening Outing',
    leaveType: 'IV Year Outing',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Father',
    reason: 'Evening outing',
    defaultDurationHours: 2,
    hourWise: true,
    isHalfDay: false,
  },
];

const mockSession = {
  authenticated: true,
  mode: 'mock' as const,
  rollNumber: '22CS001',
  studentName: 'Allwin R',
  department: 'B.E. CSE',
  year: 'IV Year',
  hostelRoom: 'B-Block - 314',
  wardenName: 'Dr. S. Ramesh',
  lastSyncedAt: new Date().toISOString(),
};

describe('HostelLeave App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/auth/status')) {
        return new Response(JSON.stringify(mockSession), { status: 200 });
      }
      if (url.endsWith('/api/leaves')) {
        return new Response(
          JSON.stringify({
            leaves: mockLeaves,
            session: mockSession,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/presets')) {
        return new Response(JSON.stringify({ presets: mockPresets }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
  });

  it('shows college login screen when unauthenticated and signs in with college credentials', async () => {
    let signedIn = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/auth/status')) {
        return new Response(
          JSON.stringify(signedIn ? mockSession : { authenticated: false, mode: 'mock' }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/auth/login')) {
        signedIn = true;
        return new Response(JSON.stringify(mockSession), { status: 200 });
      }
      if (url.endsWith('/api/leaves')) {
        return new Response(JSON.stringify({ leaves: mockLeaves, session: mockSession }), {
          status: 200,
        });
      }
      if (url.endsWith('/api/presets')) {
        return new Response(JSON.stringify({ presets: mockPresets }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    render(<App />);
    const rollInput = await screen.findByLabelText(/college roll no/i);
    const pwdInput = screen.getByLabelText(/college portal password/i);
    fireEvent.change(rollInput, { target: { value: '22CS001' } });
    fireEvent.change(pwdInput, { target: { value: 'psg@2026' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in to portal/i }));

    expect(await screen.findByText('Dental visit')).toBeInTheDocument();
    expect(screen.getAllByText('22CS001').length).toBeGreaterThanOrEqual(1);
  });

  it('renders home screen with next leave, permission summary, and preset cards', async () => {
    render(<App />);
    expect(await screen.findByText('Dental visit')).toBeInTheDocument();
    expect(screen.getByText('Evening Outing')).toBeInTheDocument();
    expect(screen.getByText(/parent:.*→ warden:/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /apply leave/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /notifications/i })).toBeInTheDocument();
  });

  it('opens pre-filled apply modal when tapping a preset card', async () => {
    render(<App />);
    const presetBtn = await screen.findByRole('button', { name: /^evening outing/i });
    fireEvent.click(presetBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/leave reason/i)).toHaveValue('Evening outing');
  });

  it('validates half-day requires session in ApplyModal', async () => {
    render(<App />);
    const applyBtn = await screen.findByRole('button', { name: /apply leave/i });
    fireEvent.click(applyBtn);

    const halfDayCheckbox = screen.getByLabelText(/is half day\?/i);
    fireEvent.click(halfDayCheckbox);
    const sessionSelect = screen.getByLabelText(/session/i);
    fireEvent.change(sessionSelect, { target: { value: '' } });

    fireEvent.click(screen.getByRole('button', { name: /submit leave/i }));

    await waitFor(() => {
      expect(screen.getByText(/session \(forenoon or afternoon\) is required/i)).toBeInTheDocument();
    });
  });

  it('sends Parent Approved and Warden Approved notifications when approval steps advance', async () => {
    let stage = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/auth/status')) {
        return new Response(JSON.stringify(mockSession), { status: 200 });
      }
      if (url.endsWith('/api/presets')) {
        return new Response(JSON.stringify({ presets: mockPresets }), { status: 200 });
      }
      if (url.endsWith('/api/leaves')) {
        const leave =
          stage === 0
            ? {
                ...mockLeaves[0],
                status: 'Pending',
                approvalSteps: [
                  { id: 's1', leaveId: 'lv-1', approverRole: 'Parent (Father)', status: 'Pending' },
                  { id: 's2', leaveId: 'lv-1', approverRole: 'Deputy Warden', status: 'Pending' },
                ],
              }
            : stage === 1
              ? {
                  ...mockLeaves[0],
                  status: 'Pending',
                  approvalSteps: [
                    { id: 's1', leaveId: 'lv-1', approverRole: 'Parent (Father)', status: 'Approved' },
                    { id: 's2', leaveId: 'lv-1', approverRole: 'Deputy Warden', status: 'Pending' },
                  ],
                }
              : {
                  ...mockLeaves[0],
                  status: 'Approved',
                  approvalSteps: [
                    { id: 's1', leaveId: 'lv-1', approverRole: 'Parent (Father)', status: 'Approved' },
                    { id: 's2', leaveId: 'lv-1', approverRole: 'Deputy Warden', status: 'Approved' },
                  ],
                };
        return new Response(JSON.stringify({ leaves: [leave], session: mockSession }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    render(<App />);
    const checkBtn = await screen.findByRole('button', { name: /check status/i });

    // Step 1: Parent approves
    stage = 1;
    fireEvent.click(checkBtn);
    expect(await screen.findByText('Parent Approved')).toBeInTheDocument();

    // Step 2: Warden approves
    stage = 2;
    fireEvent.click(screen.getByRole('button', { name: /check status/i }));
    expect(await screen.findByText('Warden Approved')).toBeInTheDocument();
  });

  it('compares semantic versions for in-app update banner', () => {
    expect(isNewerVersion('v1.0.1', '1.0.0')).toBe(true);
    expect(isNewerVersion('v1.1.0', '1.0.0')).toBe(true);
    expect(isNewerVersion('v1.0.0', '1.0.0')).toBe(false);
    expect(isNewerVersion('v0.9.9', '1.0.0')).toBe(false);
  });
});
