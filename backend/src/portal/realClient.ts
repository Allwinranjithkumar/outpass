import type {
  ApprovalStep,
  LeaveApplyInput,
  LeaveRequest,
  PortalSessionInfo,
} from '@hostel-leave/shared';
import { PortalError, type PortalClient } from './interface.js';

/**
 * Placeholder for the real PSG iTech CMS portal integration.
 * Intentionally unimplemented until redacted DevTools Network captures are provided (Step 5).
 */
export class RealPortalClient implements PortalClient {
  constructor(private readonly baseUrl: string) {}

  async login(): Promise<PortalSessionInfo> {
    throw this.notConfiguredError();
  }

  async logout(): Promise<void> {
    throw this.notConfiguredError();
  }

  getSessionInfo(): PortalSessionInfo {
    return {
      authenticated: false,
      mode: 'real',
    };
  }

  async listLeaves(): Promise<LeaveRequest[]> {
    throw this.notConfiguredError();
  }

  async applyLeave(_input: LeaveApplyInput): Promise<LeaveRequest> {
    throw this.notConfiguredError();
  }

  async getApprovalDetails(_leaveId: string): Promise<ApprovalStep[]> {
    throw this.notConfiguredError();
  }

  async cancelLeave(_leaveId: string): Promise<LeaveRequest> {
    throw this.notConfiguredError();
  }

  private notConfiguredError(): PortalError {
    return new PortalError(
      `RealPortalClient for ${this.baseUrl} is not yet configured. Share redacted DevTools Network captures to enable real mode, or set PORTAL_MODE=mock.`,
      501,
      'REAL_PORTAL_NOT_CONFIGURED'
    );
  }
}
