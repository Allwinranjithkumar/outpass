import type {
  ApprovalFrom,
  ApprovalStep,
  LeaveApplyInput,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  ParentCommunication,
  PortalSessionInfo,
} from '@hostel-leave/shared';
import { validateLeaveInput } from '@hostel-leave/shared';
import { PortalError, type PortalClient } from './interface.js';

interface TokenResponse {
  access_token?: string;
  token_type?: string;
  userName?: string;
  id?: string;
  error?: string;
  error_description?: string;
}

interface UserInfoResponse {
  FullName?: string;
  UserName?: string;
  StudentId?: number;
  Department?: string;
  RegisterNumber?: string;
}

interface HostelODataResponseItem {
  Student_Seq?: number;
  Name?: string;
  RollNumber?: string;
  Batch?: string;
  Department?: string;
  Enterprise_Seq?: number;
  ParentMobileNo?: string;
  MotherMobileNumber?: string;
}

interface LeaveTypeOption {
  Hostel_Leave_Type_Seq: number;
  LeaveTypeName: string;
  CommunicationType?: string;
  Communication_Type_LSeq?: number;
}

interface CmsApprovalStatus {
  Stu_Hst_Leave_Approve_Seq?: number;
  ApprovalStatus?: string;
  StatusCode?: string;
  StaffName?: string;
  Role?: string;
  SortOrder?: number;
  IsParentApproval?: boolean;
  CreatedDateTime?: string;
  Remark?: string;
}

interface CmsLeaveRecord {
  Hostel_Student_Leave_Seq: number;
  Hostel_Leave_Type_Seq?: number;
  LeaveType: string;
  LeaveFromDate: string;
  LeaveToDate: string;
  IsHalfDay?: boolean;
  IsHourly?: boolean;
  LeaveReason?: string;
  RequestDate?: string;
  Status?: string;
  StatusCode?: string;
  StatusMasterCode?: string;
  CommunicationType?: string;
  MobileNumber?: string;
  HostelName?: string;
  RoomName?: string;
  ApprovalStatuses?: CmsApprovalStatus[];
  CallDeliveryStatus?: Array<{ CallDateTime?: string }>;
}

interface StudentLeaveCreateResponse {
  IsSuccess?: boolean;
  ErrorMessages?: string[];
  WarningMessages?: string[];
  Result?: number;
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

function mapCmsStatus(item: CmsLeaveRecord): LeaveStatus {
  const code = (item.StatusMasterCode ?? item.StatusCode ?? item.Status ?? '').toUpperCase();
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

/**
 * Live adapter for PSG iTech Hostel Management System (Aveon Infotech CMS).
 */
export class RealPortalClient implements PortalClient {
  private accessToken: string | null = null;
  private cookieHeader: string | null = null;
  private studentSeq: number | null = null;
  private enterpriseSeq = 2;
  private rollNumber?: string;
  private studentName?: string;
  private department?: string;
  private year?: string;
  private hostelRoom?: string;
  private fatherMobile?: string;
  private motherMobile?: string;
  private lastSyncedAt?: string;
  private leaveTypeSeqMap: Record<string, number> = { ...DEFAULT_LEAVE_TYPE_SEQ };
  private approvalsByLeaveId = new Map<string, ApprovalStep[]>();

  constructor(
    private readonly baseUrl: string,
    private readonly fetchFn: typeof fetch = fetch
  ) {}

  async login(username: string, password: string): Promise<PortalSessionInfo> {
    const trimmedUser = username.trim();
    const trimmedPass = password.trim();
    if (!trimmedUser || !trimmedPass) {
      throw new PortalError(
        'College Roll No / Login ID and password are required.',
        400,
        'INVALID_CREDENTIALS'
      );
    }

    const base = this.baseUrl.replace(/\/+$/, '');
    const body = new URLSearchParams({
      username: trimmedUser,
      password: trimmedPass,
      grant_type: 'password',
    });

    const tokenRes = await this.safeFetch(`${base}/Hostel/Token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json, text/plain, */*',
      },
      body: body.toString(),
    });

    const tokenData = (await tokenRes.json().catch(() => ({}))) as TokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new PortalError(
        tokenData.error_description || tokenData.error || 'Invalid college login credentials.',
        tokenRes.status === 400 ? 401 : tokenRes.status || 401,
        'INVALID_CREDENTIALS'
      );
    }

    this.accessToken = tokenData.access_token;
    const setCookie = tokenRes.headers.get('set-cookie');
    if (setCookie) {
      const aspCookie = setCookie
        .split(/,(?=[^;]+=[^;]+)/)
        .map((part) => part.split(';')[0]?.trim())
        .filter(Boolean)
        .join('; ');
      this.cookieHeader = aspCookie || null;
    }

    const userInfo = await this.authedJson<UserInfoResponse>(
      `${base}/Hostel/api/user/account/userinfo?isParent=false&mobileNumber=null`
    );

    if (!userInfo.StudentId) {
      throw new PortalError('Student profile ID was not returned by portal.', 502, 'PORTAL_ERROR');
    }

    this.studentSeq = Math.round(userInfo.StudentId);
    this.studentName = userInfo.FullName ?? userInfo.UserName ?? trimmedUser;
    this.rollNumber = userInfo.RegisterNumber ?? tokenData.userName ?? trimmedUser;
    this.department = userInfo.Department;

    const odataUrl = `${base}/Hostel/api/admission/student/hostel-odata?$top=15&$filter=(Student_Seq%20eq%20${this.studentSeq})%20and%20Hosteler%20eq%20true`;
    const odataItems = await this.authedJson<HostelODataResponseItem[]>(odataUrl).catch(() => []);
    const profile = odataItems[0];
    if (profile) {
      this.enterpriseSeq = Math.round(profile.Enterprise_Seq ?? 2);
      this.fatherMobile = profile.ParentMobileNo;
      this.motherMobile = profile.MotherMobileNumber;
      this.year = profile.Batch;
      if (!this.department && profile.Department) {
        this.department = profile.Department;
      }
    }

    const leaveTypes = await this.authedJson<LeaveTypeOption[]>(
      `${base}/Hostel/api/hostel-security/leave-type?isActive=true`
    ).catch(() => []);
    for (const lt of leaveTypes) {
      if (lt.LeaveTypeName && lt.Hostel_Leave_Type_Seq) {
        this.leaveTypeSeqMap[lt.LeaveTypeName] = Math.round(lt.Hostel_Leave_Type_Seq);
      }
    }

    await this.listLeaves().catch(() => []);
    this.lastSyncedAt = new Date().toISOString();
    return this.getSessionInfo();
  }

  async logout(): Promise<void> {
    this.accessToken = null;
    this.cookieHeader = null;
    this.studentSeq = null;
    this.rollNumber = undefined;
    this.studentName = undefined;
    this.department = undefined;
    this.year = undefined;
    this.hostelRoom = undefined;
    this.fatherMobile = undefined;
    this.motherMobile = undefined;
    this.approvalsByLeaveId.clear();
  }

  getSessionInfo(): PortalSessionInfo {
    if (!this.accessToken || !this.studentSeq) {
      return {
        authenticated: false,
        mode: 'real',
        lastSyncedAt: this.lastSyncedAt,
      };
    }

    return {
      authenticated: true,
      mode: 'real',
      rollNumber: this.rollNumber,
      studentName: this.studentName,
      department: this.department,
      year: this.year,
      hostelRoom: this.hostelRoom,
      defaultApprovalFrom: 'Father',
      defaultParentCommunication: 'WhatsApp',
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  async listLeaves(): Promise<LeaveRequest[]> {
    const studentId = this.ensureAuthenticated();
    const base = this.baseUrl.replace(/\/+$/, '');
    const url = `${base}/Hostel/api/hostel-security/student-leave/student/${studentId}?id=${studentId}&maxRows=25`;
    const records = await this.authedJson<CmsLeaveRecord[]>(url);
    const nowIso = new Date().toISOString();
    this.lastSyncedAt = nowIso;

    const mapped: LeaveRequest[] = [];
    for (const item of records) {
      const leaveId = String(Math.round(item.Hostel_Student_Leave_Seq));
      const hostelRoom =
        item.HostelName && item.RoomName
          ? `${item.HostelName} - ${item.RoomName}`
          : item.HostelName ?? item.RoomName ?? 'Hostel';

      if (!this.hostelRoom && hostelRoom !== 'Hostel') {
        this.hostelRoom = hostelRoom;
      }

      const approvalFrom: ApprovalFrom =
        item.MobileNumber && this.motherMobile && item.MobileNumber === this.motherMobile
          ? 'Mother'
          : 'Father';

      const steps: ApprovalStep[] = [...(item.ApprovalStatuses ?? [])]
        .sort((a, b) => (a.SortOrder ?? 99) - (b.SortOrder ?? 99))
        .map((st, idx) => ({
          id: String(st.Stu_Hst_Leave_Approve_Seq ?? `${leaveId}-step-${idx}`),
          leaveId,
          approverRole: st.StaffName ? `${st.Role ?? 'Approver'} (${st.StaffName})` : st.Role ?? 'Approver',
          status: mapStepStatus(st.ApprovalStatus, st.StatusCode),
          actedAt: st.CreatedDateTime,
          remark: st.Remark,
        }));
      this.approvalsByLeaveId.set(leaveId, steps);

      mapped.push({
        id: leaveId,
        portalLeaveId: leaveId,
        leaveType: (item.LeaveType as LeaveType) ?? 'Other/Leave',
        hostelRoom,
        parentCommunication: mapParentComm(item.CommunicationType),
        approvalFrom,
        hourWise: Boolean(item.IsHourly),
        isHalfDay: Boolean(item.IsHalfDay),
        fromDt: item.LeaveFromDate,
        toDt: item.LeaveToDate,
        reason: item.LeaveReason ?? '',
        status: mapCmsStatus(item),
        lastCallDate: item.CallDeliveryStatus?.[0]?.CallDateTime ?? item.RequestDate ?? nowIso,
        lastSyncedAt: nowIso,
        approvalSteps: steps,
      });
    }

    return mapped;
  }

  async applyLeave(input: LeaveApplyInput): Promise<LeaveRequest> {
    const studentId = this.ensureAuthenticated();
    const validation = validateLeaveInput(input);
    if (!validation.valid) {
      const firstMsg = Object.values(validation.errors)[0] ?? 'Invalid leave payload.';
      throw new PortalError(firstMsg, 400, 'VALIDATION_ERROR');
    }

    const base = this.baseUrl.replace(/\/+$/, '');
    const leaveTypeSeq = this.leaveTypeSeqMap[input.leaveType] ?? 1;
    const comm = toCmsCommCode(input.parentCommunication);
    const mobileNumber =
      input.approvalFrom === 'Mother'
        ? this.motherMobile || this.fatherMobile || ''
        : this.fatherMobile || this.motherMobile || '';

    const requestDate = new Date().toISOString();
    const basePayload = {
      RequestDate: requestDate,
      MobileNumber: mobileNumber,
      Hostel_Leave_Type_Seq: leaveTypeSeq,
      CommunicationType: comm.code,
      Communication_Type_LSeq: comm.lseq,
      Enterprise_Seq: this.enterpriseSeq,
      Hostel_Student_Leave_Seq: null as number | null,
      LeaveFromDate: new Date(input.fromDt).toISOString(),
      LeaveToDate: new Date(input.toDt).toISOString(),
      LeaveReason: input.reason.trim(),
      LeaveType: input.leaveType,
      StudentName: this.studentName ?? '',
      Student_Seq: studentId,
      IsHourly: input.hourWise,
      IsHalfDay: input.isHalfDay,
    };

    const created = await this.authedJson<StudentLeaveCreateResponse>(
      `${base}/Hostel/api/hostel-security/student-leave`,
      {
        method: 'POST',
        body: JSON.stringify(basePayload),
      }
    );

    if (!created.IsSuccess || !created.Result) {
      throw new PortalError(
        created.ErrorMessages?.join(', ') || 'Portal rejected the leave request.',
        400,
        'PORTAL_VALIDATION_ERROR'
      );
    }

    const createdLeaveSeq = Math.round(created.Result);

    // Trigger the parent WhatsApp / Call approval notification
    await this.authedFetch(`${base}/Hostel/api/hostel-security/student-leave/parent-approval-request`, {
      method: 'POST',
      body: JSON.stringify({
        ...basePayload,
        Hostel_Student_Leave_Seq: createdLeaveSeq,
      }),
    });

    const refreshed = await this.listLeaves().catch(() => []);
    const found = refreshed.find((l) => l.id === String(createdLeaveSeq));
    if (found) return found;

    return {
      id: String(createdLeaveSeq),
      portalLeaveId: String(createdLeaveSeq),
      leaveType: input.leaveType,
      hostelRoom: this.hostelRoom ?? 'Hostel',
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
    };
  }

  async getApprovalDetails(leaveId: string): Promise<ApprovalStep[]> {
    this.ensureAuthenticated();
    const cached = this.approvalsByLeaveId.get(leaveId);
    if (cached) return cached;
    await this.listLeaves();
    return this.approvalsByLeaveId.get(leaveId) ?? [];
  }

  async cancelLeave(leaveId: string): Promise<LeaveRequest> {
    this.ensureAuthenticated();
    const base = this.baseUrl.replace(/\/+$/, '');
    let res = await this.authedFetch(
      `${base}/Hostel/api/hostel-security/student-leave/${encodeURIComponent(leaveId)}?id=${encodeURIComponent(leaveId)}`,
      { method: 'DELETE' }
    );
    if (res.status === 404 || res.status === 405) {
      res = await this.authedFetch(
        `${base}/Hostel/api/hostel-security/student-leave/${encodeURIComponent(leaveId)}`,
        { method: 'DELETE' }
      );
    }
    if (!res.ok) {
      throw new PortalError(
        `Unable to cancel leave ${leaveId} on portal (status ${res.status}).`,
        res.status,
        'CANCEL_FAILED'
      );
    }
    const leaves = await this.listLeaves().catch(() => []);
    const updated = leaves.find((l) => l.id === leaveId);
    if (updated) return updated;

    const nowIso = new Date().toISOString();
    return {
      id: leaveId,
      portalLeaveId: leaveId,
      leaveType: 'Other/Leave',
      hostelRoom: this.hostelRoom ?? 'Hostel',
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
    };
  }

  private ensureAuthenticated(): number {
    if (!this.accessToken || !this.studentSeq) {
      throw new PortalError('Please sign in with your college hostel login.', 401, 'UNAUTHORIZED');
    }
    return this.studentSeq;
  }

  private async safeFetch(url: string, init?: RequestInit): Promise<Response> {
    try {
      return await this.fetchFn(url, init);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      throw new PortalError(`Unable to reach college portal (${msg}).`, 502, 'PORTAL_UNREACHABLE');
    }
  }

  private async authedFetch(url: string, init?: RequestInit): Promise<Response> {
    if (!this.accessToken) {
      throw new PortalError('Please sign in with your college hostel login.', 401, 'UNAUTHORIZED');
    }
    const headers: Record<string, string> = {
      Accept: 'application/json, text/plain, */*',
      Authorization: `Bearer ${this.accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json;charset=UTF-8' } : {}),
      ...(this.cookieHeader ? { Cookie: this.cookieHeader } : {}),
      ...((init?.headers as Record<string, string>) ?? {}),
    };

    const res = await this.safeFetch(url, { ...init, headers });
    if (res.status === 401) {
      this.accessToken = null;
      throw new PortalError('College portal session expired. Please sign in again.', 401, 'UNAUTHORIZED');
    }
    return res;
  }

  private async authedJson<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await this.authedFetch(url, init);
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new PortalError(
        text || `College portal returned status ${res.status}.`,
        res.status >= 400 && res.status < 600 ? res.status : 502,
        'PORTAL_ERROR'
      );
    }
    return (await res.json()) as T;
  }
}
