import type {
  ApprovalStep,
  LeaveApplyInput,
  LeaveRequest,
  PortalSessionInfo,
} from '@hostel-leave/shared';

export class PortalError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 502,
    public readonly code: string = 'PORTAL_ERROR'
  ) {
    super(message);
    this.name = 'PortalError';
  }
}

/**
 * Adapter interface isolating all portal-specific logic.
 * Both MockPortalClient and RealPortalClient implement this contract.
 */
export interface PortalClient {
  login(username: string, password: string): Promise<PortalSessionInfo>;
  logout(): Promise<void>;
  getSessionInfo(): PortalSessionInfo;
  listLeaves(): Promise<LeaveRequest[]>;
  applyLeave(input: LeaveApplyInput): Promise<LeaveRequest>;
  getApprovalDetails(leaveId: string): Promise<ApprovalStep[]>;
  cancelLeave(leaveId: string): Promise<LeaveRequest>;
}
