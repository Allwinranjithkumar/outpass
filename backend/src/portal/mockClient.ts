import type {
  ApprovalFrom,
  ApprovalStep,
  LeaveApplyInput,
  LeaveRequest,
  ParentCommunication,
  PortalSessionInfo,
  StudentDirectoryEntry,
} from '@hostel-leave/shared';
import { validateLeaveInput } from '@hostel-leave/shared';
import { PortalError, type PortalClient } from './interface.js';

interface MockStudentAccount {
  rollNumber: string;
  password: string;
  studentName: string;
  department: string;
  year: string;
  hostelRoom: string;
  wardenName: string;
  defaultApprovalFrom: ApprovalFrom;
  defaultParentCommunication: ParentCommunication;
  leaves: LeaveRequest[];
  approvals: Record<string, ApprovalStep[]>;
  nextSeq: number;
}

function isoAt(offsetDays: number, hour: number, minute = 0): string {
  const dayMs = 24 * 60 * 60 * 1000;
  const d = new Date(Date.now() + offsetDays * dayMs);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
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
          remark: `Confirmed via ${leave.parentCommunication}`,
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
    } else if (leave.status === 'Cancelled') {
      map[leave.id] = [
        {
          id: `${leave.id}-step-1`,
          leaveId: leave.id,
          approverRole: `Parent (${leave.approvalFrom})`,
          status: 'Pending',
          remark: 'Cancelled by student before approval',
        },
      ];
    } else {
      map[leave.id] = [
        {
          id: `${leave.id}-step-1`,
          leaveId: leave.id,
          approverRole: `Parent (${leave.approvalFrom})`,
          status: 'Pending',
          remark: `Awaiting ${leave.parentCommunication} confirmation`,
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

function createInitialAccounts(nowIso: string): Map<string, MockStudentAccount> {
  const accounts = new Map<string, MockStudentAccount>();

  const allwinLeaves: LeaveRequest[] = [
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

  accounts.set('715523105002', {
    rollNumber: '715523105002',
    password: '*',
    studentName: 'Allwin R',
    department: 'B.E. Computer Science & Engineering',
    year: 'IV Year',
    hostelRoom: 'A3 BLOCK (BOYS) - A3 122',
    wardenName: 'A3 Block Deputy Warden',
    defaultApprovalFrom: 'Father',
    defaultParentCommunication: 'WhatsApp',
    leaves: [
      {
        id: 'lv-5005',
        portalLeaveId: 'HMS-2026-5005',
        leaveType: 'Festival Holiday',
        hostelRoom: 'A3 BLOCK (BOYS) - A3 122',
        parentCommunication: 'WhatsApp',
        approvalFrom: 'Father',
        hourWise: false,
        isHalfDay: false,
        fromDt: '2026-11-28T16:20:00.000Z',
        toDt: '2026-11-30T16:20:00.000Z',
        reason: 'Home',
        status: 'Approved',
        lastCallDate: '2026-11-28T16:22:00.000Z',
        lastSyncedAt: nowIso,
      },
      {
        id: 'lv-5004',
        portalLeaveId: 'HMS-2026-5004',
        leaveType: 'Festival Holiday',
        hostelRoom: 'A3 BLOCK (BOYS) - A3 122',
        parentCommunication: 'WhatsApp',
        approvalFrom: 'Father',
        hourWise: false,
        isHalfDay: false,
        fromDt: '2026-11-24T12:10:00.000Z',
        toDt: '2026-11-25T18:20:00.000Z',
        reason: 'Home',
        status: 'Approved',
        lastCallDate: '2026-11-24T07:24:00.000Z',
        lastSyncedAt: nowIso,
      },
      {
        id: 'lv-5003',
        portalLeaveId: 'HMS-2026-5003',
        leaveType: 'IV Year Outing',
        hostelRoom: 'A3 BLOCK (BOYS) - A3 122',
        parentCommunication: 'WhatsApp',
        approvalFrom: 'Father',
        hourWise: true,
        isHalfDay: false,
        fromDt: '2026-11-22T16:40:00.000Z',
        toDt: '2026-11-22T18:40:00.000Z',
        reason: 'Hospital',
        status: 'Approved',
        lastCallDate: '2026-11-22T16:38:00.000Z',
        lastSyncedAt: nowIso,
      },
      {
        id: 'lv-5002',
        portalLeaveId: 'HMS-2026-5002',
        leaveType: 'IV Year Outing',
        hostelRoom: 'A3 BLOCK (BOYS) - A3 122',
        parentCommunication: 'WhatsApp',
        approvalFrom: 'Father',
        hourWise: true,
        isHalfDay: false,
        fromDt: '2026-11-20T12:45:00.000Z',
        toDt: '2026-11-20T18:25:00.000Z',
        reason: 'Hospital',
        status: 'Approved',
        lastCallDate: '2026-11-20T12:28:00.000Z',
        lastSyncedAt: nowIso,
      },
      {
        id: 'lv-5001',
        portalLeaveId: 'HMS-2026-5001',
        leaveType: 'Semester Holiday',
        hostelRoom: 'A3 BLOCK (BOYS) - A3 122',
        parentCommunication: 'WhatsApp',
        approvalFrom: 'Father',
        hourWise: false,
        isHalfDay: false,
        fromDt: '2026-11-12T15:55:00.000Z',
        toDt: '2026-11-15T15:20:00.000Z',
        reason: 'Home',
        status: 'Approved',
        lastCallDate: '2026-11-12T16:08:00.000Z',
        lastSyncedAt: nowIso,
      },
    ],
    approvals: {},
    nextSeq: 5006,
  });
  const allwinMain = accounts.get('715523105002')!;
  allwinMain.approvals = seedApprovals(allwinMain.leaves);

  accounts.set('22CS001', {
    rollNumber: '22CS001',
    password: 'psg@2026',
    studentName: 'Allwin R',
    department: 'B.E. Computer Science & Engineering',
    year: 'IV Year',
    hostelRoom: 'B-Block - 314',
    wardenName: 'Dr. S. Ramesh (B-Block)',
    defaultApprovalFrom: 'Father',
    defaultParentCommunication: 'WhatsApp',
    leaves: allwinLeaves,
    approvals: seedApprovals(allwinLeaves),
    nextSeq: 1043,
  });

  const priyaLeaves: LeaveRequest[] = [
    {
      id: 'lv-2018',
      portalLeaveId: 'HMS-2026-2018',
      leaveType: 'Weekly Off',
      hostelRoom: 'G-Block - 208',
      parentCommunication: 'Call',
      approvalFrom: 'Mother',
      hourWise: false,
      isHalfDay: false,
      fromDt: isoAt(2, 16, 30),
      toDt: isoAt(4, 19, 0),
      reason: 'Weekend home visit (Erode)',
      status: 'Approved',
      lastCallDate: isoAt(-1, 15, 10),
      lastSyncedAt: nowIso,
    },
    {
      id: 'lv-2011',
      portalLeaveId: 'HMS-2026-2011',
      leaveType: 'On duty',
      hostelRoom: 'G-Block - 208',
      parentCommunication: 'SMS',
      approvalFrom: 'Father',
      hourWise: false,
      isHalfDay: false,
      fromDt: isoAt(-8, 8, 30),
      toDt: isoAt(-8, 18, 0),
      reason: 'IEEE Symposium at PSG Tech',
      status: 'Approved',
      lastCallDate: isoAt(-9, 17, 0),
      lastSyncedAt: nowIso,
    },
  ];

  accounts.set('22EC042', {
    rollNumber: '22EC042',
    password: 'psg@2026',
    studentName: 'Priya S',
    department: 'B.E. Electronics & Communication',
    year: 'IV Year',
    hostelRoom: 'G-Block - 208',
    wardenName: 'Ms. K. Deepa (G-Block)',
    defaultApprovalFrom: 'Mother',
    defaultParentCommunication: 'Call',
    leaves: priyaLeaves,
    approvals: seedApprovals(priyaLeaves),
    nextSeq: 2019,
  });

  const karthikLeaves: LeaveRequest[] = [
    {
      id: 'lv-3005',
      portalLeaveId: 'HMS-2026-3005',
      leaveType: 'III Year Outing',
      hostelRoom: 'A-Block - 112',
      parentCommunication: 'WhatsApp',
      approvalFrom: 'Father',
      hourWise: true,
      isHalfDay: false,
      fromDt: isoAt(0, 17, 0),
      toDt: isoAt(0, 19, 30),
      reason: 'Project components purchase at Gandhipuram',
      status: 'Pending',
      lastCallDate: nowIso,
      lastSyncedAt: nowIso,
    },
  ];

  accounts.set('23IT018', {
    rollNumber: '23IT018',
    password: 'psg@2026',
    studentName: 'Karthik M',
    department: 'B.Tech. Information Technology',
    year: 'III Year',
    hostelRoom: 'A-Block - 112',
    wardenName: 'Mr. V. Anand (A-Block)',
    defaultApprovalFrom: 'Father',
    defaultParentCommunication: 'WhatsApp',
    leaves: karthikLeaves,
    approvals: seedApprovals(karthikLeaves),
    nextSeq: 3006,
  });

  return accounts;
}

/**
 * In-memory mock implementation of PortalClient with per-student college logins.
 */
export class MockPortalClient implements PortalClient {
  private accounts: Map<string, MockStudentAccount>;
  private activeRollNumber: string | null = null;
  private lastSyncedAt = new Date().toISOString();

  constructor() {
    this.accounts = createInitialAccounts(this.lastSyncedAt);
  }

  getDemoStudents(): StudentDirectoryEntry[] {
    return Array.from(this.accounts.values())
      .slice(0, 3)
      .map((acc) => ({
        rollNumber: acc.rollNumber,
        studentName: acc.studentName,
        department: acc.department,
        year: acc.year,
        hostelRoom: acc.hostelRoom,
      }));
  }

  async login(username: string, password: string): Promise<PortalSessionInfo> {
    const normalizedId = username.trim().toUpperCase();
    const trimmedPassword = password.trim();

    if (!normalizedId || !trimmedPassword) {
      throw new PortalError(
        'College Roll No / Login ID and password are required.',
        400,
        'INVALID_CREDENTIALS'
      );
    }

    let account = this.accounts.get(normalizedId);
    if (account) {
      if (account.password !== '*' && account.password !== trimmedPassword) {
        throw new PortalError(
          'Invalid college password. (Demo accounts use psg@2026)',
          401,
          'INVALID_CREDENTIALS'
        );
      }
    } else {
      // Allow any other college-issued roll number in mock mode to create an isolated session
      account = {
        rollNumber: normalizedId,
        password: trimmedPassword,
        studentName: `Student ${normalizedId}`,
        department: 'PSG iTech Hostel Resident',
        year: 'Resident',
        hostelRoom: 'C-Block - 101',
        wardenName: 'Hostel Deputy Warden',
        defaultApprovalFrom: 'Father',
        defaultParentCommunication: 'WhatsApp',
        leaves: [],
        approvals: {},
        nextSeq: 4001,
      };
      this.accounts.set(normalizedId, account);
    }

    this.activeRollNumber = account.rollNumber;
    this.lastSyncedAt = new Date().toISOString();
    return this.getSessionInfo();
  }

  async logout(): Promise<void> {
    this.activeRollNumber = null;
  }

  getSessionInfo(): PortalSessionInfo {
    const account = this.activeRollNumber ? this.accounts.get(this.activeRollNumber) : undefined;
    if (!account) {
      return {
        authenticated: false,
        mode: 'mock',
        lastSyncedAt: this.lastSyncedAt,
      };
    }

    return {
      authenticated: true,
      mode: 'mock',
      rollNumber: account.rollNumber,
      studentName: account.studentName,
      department: account.department,
      year: account.year,
      hostelRoom: account.hostelRoom,
      wardenName: account.wardenName,
      defaultApprovalFrom: account.defaultApprovalFrom,
      defaultParentCommunication: account.defaultParentCommunication,
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  async listLeaves(): Promise<LeaveRequest[]> {
    const account = this.ensureAuthenticated();
    this.lastSyncedAt = new Date().toISOString();
    return account.leaves.map((leave) => ({
      ...leave,
      lastSyncedAt: this.lastSyncedAt,
      approvalSteps: account.approvals[leave.id] ?? [],
    }));
  }

  async applyLeave(input: LeaveApplyInput): Promise<LeaveRequest> {
    const account = this.ensureAuthenticated();
    const validation = validateLeaveInput(input);
    if (!validation.valid) {
      const firstMsg = Object.values(validation.errors)[0] ?? 'Invalid leave payload.';
      throw new PortalError(firstMsg, 400, 'VALIDATION_ERROR');
    }

    const now = new Date().toISOString();
    const seq = account.nextSeq++;
    const id = `lv-${seq}`;
    const newLeave: LeaveRequest = {
      id,
      portalLeaveId: `HMS-2026-${seq}`,
      leaveType: input.leaveType,
      hostelRoom: account.hostelRoom,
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

    account.leaves.unshift(newLeave);
    account.approvals[id] = [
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
    const account = this.ensureAuthenticated();
    const steps = account.approvals[leaveId];
    if (!steps) {
      throw new PortalError(`Leave ${leaveId} not found.`, 404, 'NOT_FOUND');
    }
    return steps;
  }

  async cancelLeave(leaveId: string): Promise<LeaveRequest> {
    const account = this.ensureAuthenticated();
    const leave = account.leaves.find((l) => l.id === leaveId);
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

  async simulateApproval(
    leaveId: string,
    decision: 'Approved' | 'Rejected',
    remark?: string,
    step?: 'parent' | 'warden'
  ): Promise<LeaveRequest> {
    const account = this.ensureAuthenticated();
    const leave = account.leaves.find((l) => l.id === leaveId);
    if (!leave) {
      throw new PortalError(`Leave ${leaveId} not found.`, 404, 'NOT_FOUND');
    }
    if (leave.status !== 'Pending') {
      throw new PortalError('Only pending leaves can be updated.', 400, 'INVALID_STATE');
    }
    const now = new Date().toISOString();
    leave.lastCallDate = now;
    leave.lastSyncedAt = now;

    const existingSteps = account.approvals[leave.id] ?? [
      {
        id: `${leave.id}-step-1`,
        leaveId: leave.id,
        approverRole: `Parent (${leave.approvalFrom})`,
        status: 'Pending' as const,
      },
      {
        id: `${leave.id}-step-2`,
        leaveId: leave.id,
        approverRole: 'Deputy Warden',
        status: 'Pending' as const,
      },
    ];

    if (step === 'parent') {
      existingSteps[0] = {
        ...existingSteps[0],
        status: decision,
        actedAt: now,
        remark:
          remark?.trim() ||
          (decision === 'Approved'
            ? `Confirmed via ${leave.parentCommunication}`
            : `Declined by ${leave.approvalFrom}`),
      };
      if (decision === 'Rejected') {
        leave.status = 'Rejected';
      }
      account.approvals[leave.id] = existingSteps;
      this.lastSyncedAt = now;
      return { ...leave };
    }

    // Warden step (or full approval)
    leave.status = decision;
    existingSteps[0] = {
      ...existingSteps[0],
      status: 'Approved',
      actedAt: existingSteps[0].actedAt ?? now,
      remark: existingSteps[0].remark ?? `Confirmed via ${leave.parentCommunication}`,
    };
    existingSteps[1] = {
      ...existingSteps[1],
      status: decision,
      actedAt: now,
      remark:
        remark?.trim() ||
        (decision === 'Approved' ? 'Approved by Warden' : 'Rejected by Warden'),
    };

    account.approvals[leave.id] = existingSteps;
    this.lastSyncedAt = now;
    return { ...leave };
  }

  async updateProfile(profile: {
    studentName?: string;
    department?: string;
    year?: string;
    hostelRoom?: string;
  }): Promise<PortalSessionInfo> {
    const account = this.ensureAuthenticated();
    if (profile.studentName?.trim()) account.studentName = profile.studentName.trim();
    if (profile.department?.trim()) account.department = profile.department.trim();
    if (profile.year?.trim()) account.year = profile.year.trim();
    if (profile.hostelRoom?.trim()) account.hostelRoom = profile.hostelRoom.trim();
    this.lastSyncedAt = new Date().toISOString();
    return this.getSessionInfo();
  }

  private ensureAuthenticated(): MockStudentAccount {
    const account = this.activeRollNumber ? this.accounts.get(this.activeRollNumber) : undefined;
    if (!account) {
      throw new PortalError(
        'Please sign in with your college hostel login.',
        401,
        'UNAUTHORIZED'
      );
    }
    return account;
  }
}
