import { Capacitor } from '@capacitor/core';
import type {
  ApprovalStep,
  CreatePresetInput,
  LeaveApplyInput,
  LeavePreset,
  LeaveRequest,
  PortalSessionInfo,
  StudentDirectoryEntry,
} from '@hostel-leave/shared';
import { mobilePortalApi } from './mobilePortal';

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

const isNative = (): boolean => Capacitor.isNativePlatform();

export const api = {
  getHealth(): Promise<{ ok: boolean; mode: string; minPollIntervalSeconds: number }> {
    if (isNative()) {
      return Promise.resolve({ ok: true, mode: 'real', minPollIntervalSeconds: 300 });
    }
    return requestJson('/api/health');
  },
  getAuthStatus(): Promise<PortalSessionInfo> {
    if (isNative()) return mobilePortalApi.getAuthStatus();
    return requestJson('/api/auth/status');
  },
  getDemoStudents(): Promise<{ students: StudentDirectoryEntry[] }> {
    if (isNative()) return Promise.resolve({ students: [] });
    return requestJson('/api/auth/demo-students');
  },
  login(username: string, password: string): Promise<PortalSessionInfo> {
    if (isNative()) return mobilePortalApi.login(username, password);
    return requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  logout(): Promise<PortalSessionInfo> {
    if (isNative()) return mobilePortalApi.logout();
    return requestJson('/api/auth/logout', {
      method: 'POST',
    });
  },
  updateProfile(profile: {
    studentName?: string;
    department?: string;
    year?: string;
    hostelRoom?: string;
  }): Promise<PortalSessionInfo> {
    if (isNative()) return mobilePortalApi.getAuthStatus();
    return requestJson('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(profile),
    });
  },
  getLeaves(): Promise<{ leaves: LeaveRequest[]; session: PortalSessionInfo }> {
    if (isNative()) return mobilePortalApi.getLeaves();
    return requestJson('/api/leaves');
  },
  applyLeave(input: LeaveApplyInput): Promise<{ leave: LeaveRequest }> {
    if (isNative()) return mobilePortalApi.applyLeave(input);
    return requestJson('/api/leaves', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  getApprovalDetails(leaveId: string): Promise<{ steps: ApprovalStep[] }> {
    if (isNative()) return mobilePortalApi.getApprovalDetails(leaveId);
    return requestJson(`/api/leaves/${encodeURIComponent(leaveId)}/approval`);
  },
  cancelLeave(leaveId: string): Promise<{ leave: LeaveRequest }> {
    if (isNative()) return mobilePortalApi.cancelLeave(leaveId);
    return requestJson(`/api/leaves/${encodeURIComponent(leaveId)}`, {
      method: 'DELETE',
    });
  },
  simulateApproval(
    leaveId: string,
    decision: 'Approved' | 'Rejected',
    remark?: string,
    step?: 'parent' | 'warden'
  ): Promise<{ leave: LeaveRequest; steps: ApprovalStep[] }> {
    return requestJson(`/api/leaves/${encodeURIComponent(leaveId)}/simulate-approval`, {
      method: 'POST',
      body: JSON.stringify({ decision, remark, step }),
    });
  },
  getPresets(): Promise<{ presets: LeavePreset[] }> {
    if (isNative()) return mobilePortalApi.getPresets();
    return requestJson('/api/presets');
  },
  createPreset(input: CreatePresetInput): Promise<{ preset: LeavePreset }> {
    if (isNative()) return mobilePortalApi.createPreset(input);
    return requestJson('/api/presets', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  deletePreset(id: string): Promise<void> {
    if (isNative()) return mobilePortalApi.deletePreset(id);
    return requestJson(`/api/presets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
