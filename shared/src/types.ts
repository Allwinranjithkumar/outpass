/** Leave types observed in the PSG iTech Hostel CMS (v7.1.9.0) dropdown. */
export const LEAVE_TYPES = [
  'Weekly Off',
  'Study Holiday',
  'Semester Holiday',
  'Festival Holiday',
  'Personal Leave',
  'Sick Leave',
  'Special Permission',
  'On duty',
  'Industrial Visit',
  'Other/Leave',
  'II Year Outing',
  'III Year Outing',
  'IV Year Outing',
  'Outing with Parent',
] as const;

export type LeaveType = (typeof LEAVE_TYPES)[number];

/** Session options enabled when "Is Half Day?" is checked. */
export const SESSION_OPTIONS = ['ForeNoon', 'AfterNoon'] as const;
export type SessionOption = (typeof SESSION_OPTIONS)[number];

/** Parent communication channels observed on the portal form. */
export const PARENT_COMMUNICATIONS = ['WhatsApp', 'SMS', 'Call'] as const;
export type ParentCommunication = (typeof PARENT_COMMUNICATIONS)[number];

/** Approving parent options observed on the portal form. */
export const APPROVAL_FROM_OPTIONS = ['Father', 'Mother'] as const;
export type ApprovalFrom = (typeof APPROVAL_FROM_OPTIONS)[number];

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface LeaveApplyInput {
  leaveType: LeaveType;
  parentCommunication: ParentCommunication;
  approvalFrom: ApprovalFrom;
  hourWise: boolean;
  isHalfDay: boolean;
  session?: SessionOption;
  /** ISO datetime or YYYY-MM-DDTHH:mm string */
  fromDt: string;
  /** ISO datetime or YYYY-MM-DDTHH:mm string */
  toDt: string;
  reason: string;
}

export interface LeaveRequest {
  id: string;
  portalLeaveId: string;
  leaveType: LeaveType;
  hostelRoom: string;
  parentCommunication: ParentCommunication;
  approvalFrom: ApprovalFrom;
  hourWise: boolean;
  isHalfDay: boolean;
  session?: SessionOption;
  fromDt: string;
  toDt: string;
  reason: string;
  status: LeaveStatus;
  lastCallDate: string;
  lastSyncedAt: string;
  approvalSteps?: ApprovalStep[];
}

export interface ApprovalStep {
  id: string;
  leaveId: string;
  approverRole: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  actedAt?: string;
  remark?: string;
}

export interface LeavePreset {
  id: string;
  name: string;
  leaveType: LeaveType;
  parentCommunication: ParentCommunication;
  approvalFrom: ApprovalFrom;
  reason: string;
  defaultDurationHours: number;
  hourWise: boolean;
  isHalfDay: boolean;
  session?: SessionOption;
}

export interface CreatePresetInput {
  name: string;
  leaveType: LeaveType;
  parentCommunication: ParentCommunication;
  approvalFrom: ApprovalFrom;
  reason: string;
  defaultDurationHours: number;
  hourWise: boolean;
  isHalfDay: boolean;
  session?: SessionOption;
}

export interface PortalSessionInfo {
  authenticated: boolean;
  mode: 'mock' | 'real';
  rollNumber?: string;
  studentName?: string;
  department?: string;
  year?: string;
  hostelRoom?: string;
  wardenName?: string;
  defaultApprovalFrom?: ApprovalFrom;
  defaultParentCommunication?: ParentCommunication;
  lastSyncedAt?: string;
}

export interface StudentDirectoryEntry {
  rollNumber: string;
  studentName: string;
  department: string;
  year: string;
  hostelRoom: string;
}
