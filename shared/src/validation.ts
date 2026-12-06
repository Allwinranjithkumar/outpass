import type { LeaveApplyInput } from './types.js';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Formats an ISO date/datetime string into the portal's `dd/MM/yyyy` (or `dd/MM/yyyy HH:mm`) format.
 */
export function formatPortalDate(isoOrLocal: string, includeTime = false): string {
  const date = new Date(isoOrLocal);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date value: ${isoOrLocal}`);
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();

  if (!includeTime) {
    return `${dd}/${mm}/${yyyy}`;
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/**
 * Validates a leave application payload according to portal rules:
 * - Required fields: leaveType, approvalFrom, fromDt, toDt, reason
 * - Half-day requires a Session (ForeNoon / AfterNoon) and cannot be combined with Hour Wise
 * - `fromDt` must be strictly before `toDt` (or same day when half-day)
 */
export function validateLeaveInput(input: Partial<LeaveApplyInput>): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.leaveType) {
    errors.leaveType = 'Leave type is required.';
  }
  if (!input.approvalFrom) {
    errors.approvalFrom = 'Approval From (Father/Mother) is required.';
  }
  if (!input.reason || input.reason.trim().length === 0) {
    errors.reason = 'Leave reason is required.';
  } else if (input.reason.trim().length > 250) {
    errors.reason = 'Leave reason must be 250 characters or fewer.';
  }

  if (input.hourWise && input.isHalfDay) {
    errors.isHalfDay = 'Cannot enable both Hour Wise and Is Half Day.';
  }

  if (input.isHalfDay && !input.session) {
    errors.session = 'Session (ForeNoon or AfterNoon) is required for half-day leave.';
  }

  if (!input.fromDt) {
    errors.fromDt = 'From Date is required.';
  }
  if (!input.toDt) {
    errors.toDt = 'To Date is required.';
  }

  if (input.fromDt && input.toDt) {
    const fromTime = new Date(input.fromDt).getTime();
    const toTime = new Date(input.toDt).getTime();

    if (Number.isNaN(fromTime)) {
      errors.fromDt = 'From Date is invalid.';
    }
    if (Number.isNaN(toTime)) {
      errors.toDt = 'To Date is invalid.';
    }

    if (!Number.isNaN(fromTime) && !Number.isNaN(toTime)) {
      if (input.isHalfDay) {
        if (toTime < fromTime) {
          errors.toDt = 'To Date cannot be before From Date.';
        }
      } else if (toTime <= fromTime) {
        errors.toDt = 'To Date/Time must be after From Date/Time.';
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
