import type {
  ApprovalStep,
  CreatePresetInput,
  LeaveApplyInput,
  LeavePreset,
  LeaveRequest,
  PortalSessionInfo,
} from '@hostel-leave/shared';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: Record<string, string>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
      ...init,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the HostelLeave server or college portal. Check your connection and try again.',
      0,
      'NETWORK_UNREACHABLE'
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.error ?? `Request failed with status ${res.status}`,
      res.status,
      data.code,
      data.details
    );
  }
  return data as T;
}

export const api = {
  getLeaves(): Promise<{ leaves: LeaveRequest[]; session: PortalSessionInfo }> {
    return requestJson('/api/leaves');
  },
  applyLeave(input: LeaveApplyInput): Promise<{ leave: LeaveRequest }> {
    return requestJson('/api/leaves', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  getApprovalDetails(leaveId: string): Promise<{ steps: ApprovalStep[] }> {
    return requestJson(`/api/leaves/${encodeURIComponent(leaveId)}/approval`);
  },
  cancelLeave(leaveId: string): Promise<{ leave: LeaveRequest }> {
    return requestJson(`/api/leaves/${encodeURIComponent(leaveId)}`, {
      method: 'DELETE',
    });
  },
  getPresets(): Promise<{ presets: LeavePreset[] }> {
    return requestJson('/api/presets');
  },
  createPreset(input: CreatePresetInput): Promise<{ preset: LeavePreset }> {
    return requestJson('/api/presets', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  deletePreset(id: string): Promise<void> {
    return requestJson(`/api/presets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
