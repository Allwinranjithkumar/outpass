import { useState, type FormEvent } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import {
  APPROVAL_FROM_OPTIONS,
  LEAVE_TYPES,
  PARENT_COMMUNICATIONS,
  SESSION_OPTIONS,
  validateLeaveInput,
  type ApprovalFrom,
  type CreatePresetInput,
  type LeaveApplyInput,
  type LeaveType,
  type ParentCommunication,
  type SessionOption,
} from '@hostel-leave/shared';
import { getQuickDateRanges, toLocalInputValue } from '../utils/dates';

interface ApplyModalProps {
  initialValues?: Partial<LeaveApplyInput>;
  onClose: () => void;
  onSubmit: (input: LeaveApplyInput) => Promise<void>;
  onSavePreset?: (preset: CreatePresetInput) => Promise<void>;
}

function defaultFromTo(): { fromDt: string; toDt: string } {
  const from = new Date();
  from.setHours(16, 0, 0, 0);
  const to = new Date(from.getTime() + 2 * 60 * 60 * 1000);
  return {
    fromDt: toLocalInputValue(from),
    toDt: toLocalInputValue(to),
  };
}

export function ApplyModal({ initialValues, onClose, onSubmit, onSavePreset }: ApplyModalProps) {
  const defaults = defaultFromTo();
  const quickRanges = getQuickDateRanges();

  const [leaveType, setLeaveType] = useState<LeaveType>(initialValues?.leaveType ?? 'IV Year Outing');
  const [parentCommunication, setParentCommunication] = useState<ParentCommunication>(
    initialValues?.parentCommunication ?? 'WhatsApp'
  );
  const [approvalFrom, setApprovalFrom] = useState<ApprovalFrom>(
    initialValues?.approvalFrom ?? 'Father'
  );
  const [hourWise, setHourWise] = useState<boolean>(initialValues?.hourWise ?? true);
  const [isHalfDay, setIsHalfDay] = useState<boolean>(initialValues?.isHalfDay ?? false);
  const [session, setSession] = useState<SessionOption | ''>(initialValues?.session ?? '');
  const [fromDt, setFromDt] = useState<string>(initialValues?.fromDt ?? defaults.fromDt);
  const [toDt, setToDt] = useState<string>(initialValues?.toDt ?? defaults.toDt);
  const [reason, setReason] = useState<string>(initialValues?.reason ?? '');
  const [saveAsPresetName, setSaveAsPresetName] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleToggleHourWise = (checked: boolean) => {
    setHourWise(checked);
    if (checked) {
      setIsHalfDay(false);
      setSession('');
    }
  };

  const handleToggleHalfDay = (checked: boolean) => {
    setIsHalfDay(checked);
    if (checked) {
      setHourWise(false);
      if (!session) setSession('ForeNoon');
    } else {
      setSession('');
    }
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const payload: LeaveApplyInput = {
      leaveType,
      parentCommunication,
      approvalFrom,
      hourWise,
      isHalfDay,
      session: isHalfDay && session ? session : undefined,
      fromDt,
      toDt,
      reason: reason.trim(),
    };

    const validation = validateLeaveInput(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit(payload);
      if (onSavePreset && saveAsPresetName.trim()) {
        const diffHours = Math.max(
          1,
          Math.round((new Date(toDt).getTime() - new Date(fromDt).getTime()) / (1000 * 60 * 60))
        );
        await onSavePreset({
          name: saveAsPresetName.trim(),
          leaveType,
          parentCommunication,
          approvalFrom,
          reason: reason.trim(),
          defaultDurationHours: diffHours,
          hourWise,
          isHalfDay,
          session: payload.session,
        });
      }
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit leave.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 id="apply-modal-title" className="text-lg font-semibold text-white">
            Apply Hostel Leave
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leave form"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick date/time chips */}
        <div className="mt-4">
          <p className="text-xs font-medium text-slate-400">Quick Date & Time</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {quickRanges.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setFromDt(chip.fromDt);
                  setToDt(chip.toDt);
                  handleToggleHourWise(chip.hourWise);
                }}
                className="min-h-[38px] rounded-full border border-slate-700 bg-slate-800/80 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4" noValidate>
          {submitError && (
            <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="leave-type" className="block text-xs font-medium text-slate-300">
              Leave Type *
            </label>
            <select
              id="leave-type"
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {LEAVE_TYPES.map((lt) => (
                <option key={lt} value={lt}>
                  {lt}
                </option>
              ))}
            </select>
            {errors.leaveType && <p className="mt-1 text-xs text-rose-400">{errors.leaveType}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="parent-comm" className="block text-xs font-medium text-slate-300">
                Parent Communication
              </label>
              <select
                id="parent-comm"
                value={parentCommunication}
                onChange={(e) => setParentCommunication(e.target.value as ParentCommunication)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {PARENT_COMMUNICATIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="approval-from" className="block text-xs font-medium text-slate-300">
                Approval From *
              </label>
              <select
                id="approval-from"
                value={approvalFrom}
                onChange={(e) => setApprovalFrom(e.target.value as ApprovalFrom)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {APPROVAL_FROM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {errors.approvalFrom && <p className="mt-1 text-xs text-rose-400">{errors.approvalFrom}</p>}
            </div>
          </div>

          {/* Checkboxes + Session */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={hourWise}
                onChange={(e) => handleToggleHourWise(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-500 focus:ring-indigo-500"
              />
              Hour Wise?
            </label>

            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={isHalfDay}
                onChange={(e) => handleToggleHalfDay(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-500 focus:ring-indigo-500"
              />
              Is Half Day?
            </label>

            <div className="min-w-[140px] flex-1">
              <label htmlFor="half-day-session" className="sr-only">
                Session
              </label>
              <select
                id="half-day-session"
                disabled={!isHalfDay}
                value={session}
                onChange={(e) => setSession(e.target.value as SessionOption)}
                className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-sm text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <option value="">-- select session --</option>
                {SESSION_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(errors.isHalfDay || errors.session) && (
            <p className="text-xs text-rose-400">{errors.isHalfDay ?? errors.session}</p>
          )}

          {/* From & To Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="from-dt" className="block text-xs font-medium text-slate-300">
                From Date & Time *
              </label>
              <input
                id="from-dt"
                type="datetime-local"
                value={fromDt}
                onChange={(e) => setFromDt(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
              {errors.fromDt && <p className="mt-1 text-xs text-rose-400">{errors.fromDt}</p>}
            </div>

            <div>
              <label htmlFor="to-dt" className="block text-xs font-medium text-slate-300">
                To Date & Time *
              </label>
              <input
                id="to-dt"
                type="datetime-local"
                value={toDt}
                onChange={(e) => setToDt(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
              {errors.toDt && <p className="mt-1 text-xs text-rose-400">{errors.toDt}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="leave-reason" className="block text-xs font-medium text-slate-300">
              Leave Reason *
            </label>
            <input
              id="leave-reason"
              type="text"
              placeholder="e.g. Home, Hospital, Outing"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {errors.reason && <p className="mt-1 text-xs text-rose-400">{errors.reason}</p>}
          </div>

          {onSavePreset && (
            <div>
              <label htmlFor="save-preset-name" className="block text-xs font-medium text-slate-400">
                Save as Preset (optional)
              </label>
              <input
                id="save-preset-name"
                type="text"
                placeholder="e.g. Friday Home"
                value={saveAsPresetName}
                onChange={(e) => setSaveAsPresetName(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 text-sm text-white placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] flex-[2] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Submitting...' : 'Submit Leave'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
