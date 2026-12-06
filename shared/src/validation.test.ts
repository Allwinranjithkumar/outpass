import { describe, expect, it } from 'vitest';
import { formatPortalDate, validateLeaveInput } from './validation.js';

describe('formatPortalDate', () => {
  it('formats date as dd/MM/yyyy', () => {
    expect(formatPortalDate('2026-12-06T16:00:00')).toBe('06/12/2026');
  });

  it('formats date with time when includeTime is true', () => {
    expect(formatPortalDate('2026-12-06T16:30:00', true)).toBe('06/12/2026 16:30');
  });

  it('throws on invalid date', () => {
    expect(() => formatPortalDate('not-a-date')).toThrow();
  });
});

describe('validateLeaveInput', () => {
  const validPayload = {
    leaveType: 'IV Year Outing' as const,
    parentCommunication: 'WhatsApp' as const,
    approvalFrom: 'Father' as const,
    hourWise: true,
    isHalfDay: false,
    fromDt: '2026-12-06T16:00',
    toDt: '2026-12-06T18:00',
    reason: 'Local outing',
  };

  it('accepts a valid hour-wise leave', () => {
    const res = validateLeaveInput(validPayload);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
  });

  it('requires session when isHalfDay is true', () => {
    const res = validateLeaveInput({
      ...validPayload,
      hourWise: false,
      isHalfDay: true,
      session: undefined,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.session).toBeDefined();
  });

  it('accepts half-day when session is provided', () => {
    const res = validateLeaveInput({
      ...validPayload,
      hourWise: false,
      isHalfDay: true,
      session: 'AfterNoon',
      fromDt: '2026-12-06T13:00',
      toDt: '2026-12-06T13:00',
    });
    expect(res.valid).toBe(true);
  });

  it('rejects when both hourWise and isHalfDay are checked', () => {
    const res = validateLeaveInput({
      ...validPayload,
      hourWise: true,
      isHalfDay: true,
      session: 'ForeNoon',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.isHalfDay).toBeDefined();
  });

  it('rejects when toDt is not after fromDt for non-half-day leaves', () => {
    const res = validateLeaveInput({
      ...validPayload,
      fromDt: '2026-12-06T18:00',
      toDt: '2026-12-06T16:00',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.toDt).toBeDefined();
  });

  it('rejects missing reason and approvalFrom', () => {
    const res = validateLeaveInput({
      ...validPayload,
      reason: '   ',
      approvalFrom: undefined,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.reason).toBeDefined();
    expect(res.errors.approvalFrom).toBeDefined();
  });
});
