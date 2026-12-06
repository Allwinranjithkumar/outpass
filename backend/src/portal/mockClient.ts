import type {
  ApprovalStep,
  LeaveApplyInput,
  LeaveRequest,
  PortalSessionInfo,
} from '@hostel-leave/shared';
import { validateLeaveInput } from '@hostel-leave/shared';
import { PortalError, type PortalClient } from './interface.js';

function seedLeaves(nowIso: string): LeaveRequest[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const isoAt = (offsetDays: number, hour: number, minute = 0) => {
    const d = new Date(now + offsetDays * dayMs);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'lv-1042',
      portalLeaveId: 'HMS-2026-1042',
      leaveType: 'IV Year Outing',
      hostelRoom: 'B-Block - 314',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Father',
      hourWise: true,
      isHalfDay: false,
      fromDt: isoAt(1, 16, 0),
      toDt: isoAt(1, 18, 30),
      reason: 'Dental appointment at Peelamedu',
      status: 'Pending',
      lastCallDate: nowIso,
      lastSyncedAt: nowIso,
    },
    {
      id: 'lv-1038',
      portalLeaveId: 'HMS-2026-1038',
      leaveType: 'Weekly Off',
      hostelRoom: 'B-Block - 314',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Mother',
      hourWise: false,
      isHalfDay: false,
      fromDt: isoAt(5, 17, 0),
      toDt: isoAt(7, 20, 0),
      reason: 'Home',
      status: 'Approved',
      lastCallDate: isoAt(-1, 11, 20),
      lastSyncedAt: nowIso,
    },
    {
      id: 'lv-1029',
      portalLeaveId: 'HMS-2026-1029',
      leaveType: 'Festival Holiday',
      hostelRoom: 'B-Block - 314',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Father',
      hourWise: false,
      isHalfDay: false,
      fromDt: isoAt(-14, 9, 0),
      toDt: isoAt(-11, 19, 0),
      reason: 'Family function at hometown',
      status: 'Approved',
      lastCallDate: isoAt(-15, 16, 45),
      lastSyncedAt: nowIso,
    },
    {
      id: 'lv-1015',
      portalLeaveId: 'HMS-2026-1015',
      leaveType: 'Personal Leave',
      hostelRoom: 'B-Block - 314',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Father',
      hourWise: false,
      isHalfDay: true,
      session: 'AfterNoon',
      fromDt: isoAt(-25, 13, 0),
      toDt: isoAt(-25, 18, 0),
      reason: 'Bank KYC update',
      status: 'Rejected',
      lastCallDate: isoAt(-26, 10, 15),
      lastSyncedAt: nowIso,
    },
  ];
}

function seedApprovals(leaves: LeaveRequest[]): Record<string, ApprovalStep[]> {
  const map: Record<string, ApprovalStep[]> = {};
  for (const leave of leaves) {
    if (leave.status === 'Approved') {
      map[leave.id] = [
        {
          id: `${leave.id}-step-1`,
          leaveId: leave.id,
          approverRole: `Parent (${leave.approvalFrom})`,
          status: 'Approved',
          actedAt: leave.lastCallDate,
          remark: 'Confirmed via WhatsApp',
        },
        {
          id: `${leave.id}-step-2`,
          leaveId: leave.id,
          approverRole: 'Deputy Warden',
          status: 'Approved',
          actedAt: leave.lastCallDate,
          remark: 'Approved',
        },
      ];
    } else if (leave.status === 'Rejected') {
      map[leave.id] = [
        {
          id: `${leave.id}-step-1`,
          leaveId: leave.id,
          approverRole: `Parent (${leave.approvalFrom})`,
          status: 'Approved',
          actedAt: leave.lastCallDate,
        },
        {
          id: `${leave.id}-step-2`,
          leaveId: leave.id,
          approverRole: 'Deputy Warden',
          status: 'Rejected',
          actedAt: leave.lastCallDate,
          remark: 'Class hours conflict; apply after 4 PM',
        },
      ];
    } else {
      map[leave.id] = [
        {
          id: `${leave.id}-step-1`,
          leaveId: leave.id,
          approverRole: `Parent (${leave.approvalFrom})`,
          status: 'Pending',
          remark: 'Awaiting WhatsApp confirmation',
        },
        {
          id: `${leave.id}-step-2`,
          leaveId: leave.id,
          approverRole: 'Deputy Warden',
          status: 'Pending',
        },
      ];
    }
  }
  return map;
}

/**
 * In-memory mock implementation of PortalClient for safe, fast local development and testing.
 */
export class MockPortalClient implements PortalClient {
  private authenticated = true;
  private studentName = 'Allwin R';
  private hostelRoom = 'B-Block - 314';
  private lastSyncedAt = new Date().toISOString();
  private leaves: LeaveRequest[];
  private approvals: Record<string, ApprovalStep[]>;
  private nextSeq = 1043;

  constructor() {
    this.leaves = seedLeaves(this.lastSyncedAt);
    this.approvals = seedApprovals(this.leaves);
  }

  async login(username: string, password: string): Promise<PortalSessionInfo> {
    if (!username.trim() || !password.trim()) {
      throw new PortalError('Username and password are required.', 400, 'INVALID_CREDENTIALS');
    }
    this.authenticated = true;
    this.studentName = username.trim();
    this.lastSyncedAt = new Date().toISOString();
    return this.getSessionInfo();
  }

  async logout(): Promise<void> {
    this.authenticated = false;
  }

  getSessionInfo(): PortalSessionInfo {
    return {
      authenticated: this.authenticated,
      mode: 'mock',
      studentName: this.authenticated ? this.studentName : undefined,
      hostelRoom: this.authenticated ? this.hostelRoom : undefined,
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  async listLeaves(): Promise<LeaveRequest[]> {
    this.ensureAuthenticated();
    this.lastSyncedAt = new Date().toISOString();
    return this.leaves.map((leave) => ({
      ...leave,
      lastSyncedAt: this.lastSyncedAt,
    }));
  }

  async applyLeave(input: LeaveApplyInput): Promise<LeaveRequest> {
    this.ensureAuthenticated();
    const validation = validateLeaveInput(input);
    if (!validation.valid) {
      const firstMsg = Object.values(validation.errors)[0] ?? 'Invalid leave payload.';
      throw new PortalError(firstMsg, 400, 'VALIDATION_ERROR');
    }

    const now = new Date().toISOString();
    const seq = this.nextSeq++;
    const id = `lv-${seq}`;
    const newLeave: LeaveRequest = {
      id,
      portalLeaveId: `HMS-2026-${seq}`,
      leaveType: input.leaveType,
      hostelRoom: this.hostelRoom,
      parentCommunication: input.parentCommunication,
      approvalFrom: input.approvalFrom,
      hourWise: input.hourWise,
      isHalfDay: input.isHalfDay,
      session: input.isHalfDay ? input.session : undefined,
      fromDt: new Date(input.fromDt).toISOString(),
      toDt: new Date(input.toDt).toISOString(),
      reason: input.reason.trim(),
      status: 'Pending',
      lastCallDate: now,
      lastSyncedAt: now,
    };

    this.leaves.unshift(newLeave);
    this.approvals[id] = [
      {
        id: `${id}-step-1`,
        leaveId: id,
        approverRole: `Parent (${newLeave.approvalFrom})`,
        status: 'Pending',
        remark: `Notification sent via ${newLeave.parentCommunication}`,
      },
      {
        id: `${id}-step-2`,
        leaveId: id,
        approverRole: 'Deputy Warden',
        status: 'Pending',
      },
    ];
    this.lastSyncedAt = now;
    return newLeave;
  }

  async getApprovalDetails(leaveId: string): Promise<ApprovalStep[]> {
    this.ensureAuthenticated();
    const steps = this.approvals[leaveId];
    if (!steps) {
      throw new PortalError(`Leave ${leaveId} not found.`, 404, 'NOT_FOUND');
    }
    return steps;
  }

  async cancelLeave(leaveId: string): Promise<LeaveRequest> {
    this.ensureAuthenticated();
    const leave = this.leaves.find((l) => l.id === leaveId);
    if (!leave) {
      throw new PortalError(`Leave ${leaveId} not found.`, 404, 'NOT_FOUND');
    }
    if (leave.status === 'Cancelled') {
      throw new PortalError('Leave is already cancelled.', 400, 'ALREADY_CANCELLED');
    }
    const now = new Date().toISOString();
    leave.status = 'Cancelled';
    leave.lastCallDate = now;
    leave.lastSyncedAt = now;
    return { ...leave };
  }

  private ensureAuthenticated(): void {
    if (!this.authenticated) {
      throw new PortalError('Not signed in to mock portal.', 401, 'UNAUTHORIZED');
    }
  }
}
