import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from './App';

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
    status: 'Pending',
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

describe('HostelLeave App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/leaves')) {
        return new Response(
          JSON.stringify({
            leaves: mockLeaves,
            session: {
              authenticated: true,
              mode: 'mock',
              studentName: 'Allwin R',
              lastSyncedAt: new Date().toISOString(),
            },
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

  it('renders home screen with next leave and preset cards', async () => {
    render(<App />);
    expect(await screen.findByText('Dental visit')).toBeInTheDocument();
    expect(screen.getByText('Evening Outing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /apply leave/i })).toBeInTheDocument();
  });

  it('opens pre-filled apply modal when tapping a preset card', async () => {
    render(<App />);
    const presetBtn = await screen.findByRole('button', { name: /evening outing/i });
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
});
