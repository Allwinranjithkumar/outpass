import { CapacitorHttp } from '@capacitor/core';
import {
  validateLeaveInput,
  type ApprovalFrom,
  type ApprovalStep,
  type CreatePresetInput,
  type LeaveApplyInput,
  type LeavePreset,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
  type ParentCommunication,
  type PortalSessionInfo,
} from '@hostel-leave/shared';

const BASE_URL = 'https://hms.psgitech.ac.in';
const SESSION_KEY = 'outpass_mobile_session_v1';
const PRESETS_KEY = 'outpass_mobile_presets_v1';

interface StoredMobileSession {
  accessToken: string;
  studentSeq: number;
  enterpriseSeq: number;
  rollNumber: string;
  studentName: string;
  department?: string;
  year?: string;
  hostelRoom?: string;
  fatherMobile?: string;
  motherMobile?: string;
  lastSyncedAt?: string;
}

const DEFAULT_LEAVE_TYPE_SEQ: Record<string, number> = {
  'Weekly Off': 1,
  'Study Holiday': 2,
  'Semester Holiday': 3,
  'Festival Holiday': 4,
  'Personal Leave': 5,
  'Sick Leave': 6,
  'Special Permission': 7,
  'On duty': 8,
  'Industrial Visit': 9,
  'Other/Leave': 10,
  'II Year Outing': 11,
  'III Year Outing': 12,
  'IV Year Outing': 13,
  'Outing with Parent': 15,
};

const DEFAULT_PRESETS: LeavePreset[] = [
  {
    id: 'preset-evening-outing',
    name: 'Evening Outing',
    leaveType: 'IV Year Outing',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Father',
    reason: 'Evening outing',
    defaultDurationHours: 2,
    hourWise: true,
    isHalfDay: false,
  },
  {
    id: 'preset-weekend-home',
    name: 'Weekend Home',
    leaveType: 'Weekly Off',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Mother',
    reason: 'Home',
    defaultDurationHours: 48,
    hourWise: false,
    isHalfDay: false,
  },
  {
    id: 'preset-hospital',
    name: 'Hospital Visit',
    leaveType: 'Sick Leave',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Father',
    reason: 'Hospital',
    defaultDurationHours: 3,
    hourWise: true,
    isHalfDay: false,
  },
];

let leaveTypeSeqMap: Record<string, number> = { ...DEFAULT_LEAVE_TYPE_SEQ };
const approvalsCache = new Map<string, ApprovalStep[]>();

function loadStoredSession(): StoredMobileSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredMobileSession) : null;
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredMobileSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

function toSessionInfo(stored: StoredMobileSession | null): PortalSessionInfo {
  if (!stored) {
    return { authenticated: false, mode: 'real' };
  }
  return {
    authenticated: true,
    mode: 'real',
    rollNumber: stored.rollNumber,
    studentName: stored.studentName,
    department: stored.department,
    year: stored.year,
    hostelRoom: stored.hostelRoom,
    defaultApprovalFrom: 'Father',
    defaultParentCommunication: 'WhatsApp',
    lastSyncedAt: stored.lastSyncedAt,
  };
}

function mapCmsStatus(item: Record<string, unknown>): LeaveStatus {
  const code = String(item.StatusMasterCode ?? item.StatusCode ?? item.Status ?? '').toUpperCase();
  if (code === 'APD' || code === 'APPROVED') return 'Approved';
  if (code === 'REJ' || code === 'REJECTED') return 'Rejected';
  if (code === 'CNL' || code === 'CANCELLED' || code === 'CANCELED') return 'Cancelled';
  return 'Pending';
}

function mapStepStatus(status?: string, code?: string): 'Pending' | 'Approved' | 'Rejected' {
  const normalized = (code ?? status ?? '').toUpperCase();
  if (normalized === 'APD' || normalized === 'APPROVED') return 'Approved';
  if (normalized === 'REJ' || normalized === 'REJECTED') return 'Rejected';
  return 'Pending';
}

function mapParentComm(comm?: string): ParentCommunication {
  const upper = (comm ?? '').toUpperCase();
  if (upper === 'SMS') return 'SMS';
  if (upper === 'VC' || upper === 'CALL') return 'Call';
  return 'WhatsApp';
}

function toCmsCommCode(comm: ParentCommunication): { code: string; lseq: number } {
  if (comm === 'Call') return { code: 'VC', lseq: 2402 };
  if (comm === 'SMS') return { code: 'SMS', lseq: 2402 };
  return { code: 'WTSAPP', lseq: 2402 };
}

async function nativeJson<T>(
  url: string,
  method: 'GET' | 'POST' | 'DELETE',
  token?: string,
  body?: unknown,
  contentType = 'application/json;charset=UTF-8'
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = contentType;

  const res = await CapacitorHttp.request({
    url,
    method,
    headers,
    data: body,
  });

  if (res.status === 401) {
    saveStoredSession(null);
    throw new Error('College portal session expired. Please sign in again.');
  }
  if (res.status < 200 || res.status >= 300) {
    const errMsg =
      (typeof res.data === 'object' && res.data && (res.data.error_description || res.data.error)) ||
      `Portal request failed (${res.status}).`;
    throw new Error(String(errMsg));
  }
  return res.data as T;
}

export const mobilePortalApi = {
  async getAuthStatus(): Promise<PortalSessionInfo> {
    return toSessionInfo(loadStoredSession());
  },

  async login(username: string, password: string): Promise<PortalSessionInfo> {
    const u = username.trim();
    const p = password.trim();
    if (!u || !p) {
      throw new Error('College Roll No / Login ID and password are required.');
    }

    const formBody = new URLSearchParams({
      username: u,
      password: p,
      grant_type: 'password',
    }).toString();

    const tokenRes = await nativeJson<{ access_token?: string; userName?: string }>(
      `${BASE_URL}/Hostel/Token`,
      'POST',
      undefined,
      formBody,
      'application/x-www-form-urlencoded'
    );

    if (!tokenRes.access_token) {
      throw new Error('Invalid college login credentials.');
    }

    const token = tokenRes.access_token;
    const userInfo = await nativeJson<{
      StudentId?: number;
      FullName?: string;
      UserName?: string;
      Department?: string;
      RegisterNumber?: string;
    }>(`${BASE_URL}/Hostel/api/user/account/userinfo?isParent=false&mobileNumber=null`, 'GET', token);

    if (!userInfo.StudentId) {
      throw new Error('Student profile ID was not returned by portal.');
    }

    const studentSeq = Math.round(userInfo.StudentId);
    const odata = await nativeJson<
      Array<{
        Batch?: string;
        Enterprise_Seq?: number;
        ParentMobileNo?: string;
        MotherMobileNumber?: string;
      }>
    >(
      `${BASE_URL}/Hostel/api/admission/student/hostel-odata?$top=15&$filter=(Student_Seq%20eq%20${studentSeq})%20and%20Hosteler%20eq%20true`,
      'GET',
      token
    ).catch(() => []);

    const leaveTypes = await nativeJson<Array<{ Hostel_Leave_Type_Seq: number; LeaveTypeName: string }>>(
      `${BASE_URL}/Hostel/api/hostel-security/leave-type?isActive=true`,
      'GET',
      token
    ).catch(() => []);

    for (const lt of leaveTypes) {
      if (lt.LeaveTypeName && lt.Hostel_Leave_Type_Seq) {
        leaveTypeSeqMap[lt.LeaveTypeName] = Math.round(lt.Hostel_Leave_Type_Seq);
      }
    }

    const profile = odata[0];
    const stored: StoredMobileSession = {
      accessToken: token,
      studentSeq,
      enterpriseSeq: Math.round(profile?.Enterprise_Seq ?? 2),
      rollNumber: userInfo.RegisterNumber ?? tokenRes.userName ?? u,
      studentName: userInfo.FullName ?? userInfo.UserName ?? u,
      department: userInfo.Department,
      year: profile?.Batch,
      fatherMobile: profile?.ParentMobileNo,
      motherMobile: profile?.MotherMobileNumber,
      lastSyncedAt: new Date().toISOString(),
    };
    saveStoredSession(stored);

    await this.getLeaves().catch(() => {});
    return toSessionInfo(loadStoredSession());
  },

  async logout(): Promise<PortalSessionInfo> {
    saveStoredSession(null);
    approvalsCache.clear();
    return { authenticated: false, mode: 'real' };
  },

  async getLeaves(): Promise<{ leaves: LeaveRequest[]; session: PortalSessionInfo }> {
    const stored = loadStoredSession();
    if (!stored) {
      throw new Error('Please sign in with your college hostel login.');
    }

    const records = await nativeJson<Array<Record<string, unknown>>>(
      `${BASE_URL}/Hostel/api/hostel-security/student-leave/student/${stored.studentSeq}?id=${stored.studentSeq}&maxRows=25`,
      'GET',
      stored.accessToken
    );

    const nowIso = new Date().toISOString();
    stored.lastSyncedAt = nowIso;

    const leaves: LeaveRequest[] = records.map((item) => {
      const leaveId = String(Math.round(Number(item.Hostel_Student_Leave_Seq ?? 0)));
      const hostelName = typeof item.HostelName === 'string' ? item.HostelName : '';
      const roomName = typeof item.RoomName === 'string' ? item.RoomName : '';
      const hostelRoom = hostelName && roomName ? `${hostelName} - ${roomName}` : hostelName || roomName || 'Hostel';

      if (!stored.hostelRoom && hostelRoom !== 'Hostel') {
        stored.hostelRoom = hostelRoom;
      }

      const rawSteps = Array.isArray(item.ApprovalStatuses) ? (item.ApprovalStatuses as Array<Record<string, unknown>>) : [];
      const steps: ApprovalStep[] = [...rawSteps]
        .sort((a, b) => Number(a.SortOrder ?? 99) - Number(b.SortOrder ?? 99))
        .map((st, idx) => ({
          id: String(st.Stu_Hst_Leave_Approve_Seq ?? `${leaveId}-step-${idx}`),
          leaveId,
          approverRole: st.StaffName
            ? `${String(st.Role ?? 'Approver')} (${String(st.StaffName)})`
            : String(st.Role ?? 'Approver'),
          status: mapStepStatus(
            typeof st.ApprovalStatus === 'string' ? st.ApprovalStatus : undefined,
            typeof st.StatusCode === 'string' ? st.StatusCode : undefined
          ),
          actedAt: typeof st.CreatedDateTime === 'string' ? st.CreatedDateTime : undefined,
          remark: typeof st.Remark === 'string' ? st.Remark : undefined,
        }));
      approvalsCache.set(leaveId, steps);

      const mobile = typeof item.MobileNumber === 'string' ? item.MobileNumber : '';
      const approvalFrom: ApprovalFrom =
        mobile && stored.motherMobile && mobile === stored.motherMobile ? 'Mother' : 'Father';

      const calls = Array.isArray(item.CallDeliveryStatus)
        ? (item.CallDeliveryStatus as Array<Record<string, unknown>>)
        : [];

      return {
        id: leaveId,
        portalLeaveId: leaveId,
        leaveType: (item.LeaveType as LeaveType) ?? 'Other/Leave',
        hostelRoom,
        parentCommunication: mapParentComm(
          typeof item.CommunicationType === 'string' ? item.CommunicationType : undefined
        ),
        approvalFrom,
        hourWise: Boolean(item.IsHourly),
        isHalfDay: Boolean(item.IsHalfDay),
        fromDt: String(item.LeaveFromDate ?? nowIso),
        toDt: String(item.LeaveToDate ?? nowIso),
        reason: String(item.LeaveReason ?? ''),
        status: mapCmsStatus(item),
        lastCallDate: String(calls[0]?.CallDateTime ?? item.RequestDate ?? nowIso),
        lastSyncedAt: nowIso,
        approvalSteps: steps,
      };
    });

    saveStoredSession(stored);
    return { leaves, session: toSessionInfo(stored) };
  },

  async applyLeave(input: LeaveApplyInput): Promise<{ leave: LeaveRequest }> {
    const stored = loadStoredSession();
    if (!stored) throw new Error('Please sign in with your college hostel login.');

    const validation = validateLeaveInput(input);
    if (!validation.valid) {
      throw new Error(Object.values(validation.errors)[0] ?? 'Invalid leave payload.');
    }

    const leaveTypeSeq = leaveTypeSeqMap[input.leaveType] ?? 1;
    const comm = toCmsCommCode(input.parentCommunication);
    const mobileNumber =
      input.approvalFrom === 'Mother'
        ? stored.motherMobile || stored.fatherMobile || ''
        : stored.fatherMobile || stored.motherMobile || '';

    const requestDate = new Date().toISOString();
    const basePayload = {
      RequestDate: requestDate,
      MobileNumber: mobileNumber,
      Hostel_Leave_Type_Seq: leaveTypeSeq,
      CommunicationType: comm.code,
      Communication_Type_LSeq: comm.lseq,
      Enterprise_Seq: stored.enterpriseSeq,
      Hostel_Student_Leave_Seq: null as number | null,
      LeaveFromDate: new Date(input.fromDt).toISOString(),
      LeaveToDate: new Date(input.toDt).toISOString(),
      LeaveReason: input.reason.trim(),
      LeaveType: input.leaveType,
      StudentName: stored.studentName,
      Student_Seq: stored.studentSeq,
      IsHourly: input.hourWise,
      IsHalfDay: input.isHalfDay,
    };

    const created = await nativeJson<{ IsSuccess?: boolean; ErrorMessages?: string[]; Result?: number }>(
      `${BASE_URL}/Hostel/api/hostel-security/student-leave`,
      'POST',
      stored.accessToken,
      basePayload
    );

    if (!created.IsSuccess || !created.Result) {
      throw new Error(created.ErrorMessages?.join(', ') || 'Portal rejected the leave request.');
    }

    const createdSeq = Math.round(created.Result);
    await nativeJson<unknown>(
      `${BASE_URL}/Hostel/api/hostel-security/student-leave/parent-approval-request`,
      'POST',
      stored.accessToken,
      { ...basePayload, Hostel_Student_Leave_Seq: createdSeq }
    );

    const { leaves } = await this.getLeaves().catch(() => ({ leaves: [] as LeaveRequest[] }));
    const found = leaves.find((l) => l.id === String(createdSeq));
    if (found) return { leave: found };

    return {
      leave: {
        id: String(createdSeq),
        portalLeaveId: String(createdSeq),
        leaveType: input.leaveType,
        hostelRoom: stored.hostelRoom ?? 'Hostel',
        parentCommunication: input.parentCommunication,
        approvalFrom: input.approvalFrom,
        hourWise: input.hourWise,
        isHalfDay: input.isHalfDay,
        session: input.session,
        fromDt: basePayload.LeaveFromDate,
        toDt: basePayload.LeaveToDate,
        reason: basePayload.LeaveReason,
        status: 'Pending',
        lastCallDate: requestDate,
        lastSyncedAt: requestDate,
      },
    };
  },

  async getApprovalDetails(leaveId: string): Promise<{ steps: ApprovalStep[] }> {
    const cached = approvalsCache.get(leaveId);
    if (cached) return { steps: cached };
    await this.getLeaves();
    return { steps: approvalsCache.get(leaveId) ?? [] };
  },

  async cancelLeave(leaveId: string): Promise<{ leave: LeaveRequest }> {
    const stored = loadStoredSession();
    if (!stored) throw new Error('Please sign in with your college hostel login.');

    try {
      await nativeJson<unknown>(
        `${BASE_URL}/Hostel/api/hostel-security/student-leave/${encodeURIComponent(leaveId)}?id=${encodeURIComponent(leaveId)}`,
        'DELETE',
        stored.accessToken
      );
    } catch {
      await nativeJson<unknown>(
        `${BASE_URL}/Hostel/api/hostel-security/student-leave/${encodeURIComponent(leaveId)}`,
        'DELETE',
        stored.accessToken
      );
    }

    const { leaves } = await this.getLeaves().catch(() => ({ leaves: [] as LeaveRequest[] }));
    const updated = leaves.find((l) => l.id === leaveId);
    if (updated) return { leave: updated };

    // Portal deleted the record from recent leaves
    const nowIso = new Date().toISOString();
    return {
      leave: {
        id: leaveId,
        portalLeaveId: leaveId,
        leaveType: 'Other/Leave',
        hostelRoom: stored.hostelRoom ?? 'Hostel',
        parentCommunication: 'WhatsApp',
        approvalFrom: 'Father',
        hourWise: false,
        isHalfDay: false,
        fromDt: nowIso,
        toDt: nowIso,
        reason: '',
        status: 'Cancelled',
        lastCallDate: nowIso,
        lastSyncedAt: nowIso,
      },
    };
  },

  async getPresets(): Promise<{ presets: LeavePreset[] }> {
    try {
      const raw = localStorage.getItem(PRESETS_KEY);
      if (raw) return { presets: JSON.parse(raw) as LeavePreset[] };
    } catch {
      // ignore storage errors
    }
    localStorage.setItem(PRESETS_KEY, JSON.stringify(DEFAULT_PRESETS));
    return { presets: DEFAULT_PRESETS };
  },

  async createPreset(input: CreatePresetInput): Promise<{ preset: LeavePreset }> {
    const { presets } = await this.getPresets();
    const preset: LeavePreset = {
      ...input,
      id: `preset-${Date.now()}`,
    };
    const next = [...presets, preset];
    localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
    return { preset };
  },

  async deletePreset(id: string): Promise<void> {
    const { presets } = await this.getPresets();
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets.filter((p) => p.id !== id)));
  },
};
