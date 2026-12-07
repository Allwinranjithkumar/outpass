import { Clock, Plus, Repeat, Sparkles } from 'lucide-react';
import type { LeavePreset, LeaveRequest, PortalSessionInfo } from '@hostel-leave/shared';
import { StatusBadge } from './StatusBadge';
import { formatDisplayDateTime, getLeaveCountdownLabel } from '../utils/dates';

interface HomeViewProps {
  session?: PortalSessionInfo | null;
  leaves: LeaveRequest[];
  presets: LeavePreset[];
  checkingStatus?: boolean;
  onOpenApply: () => void;
  onSelectPreset: (preset: LeavePreset) => void;
  onRepeatLast: (leave: LeaveRequest) => void;
  onViewAllLeaves: () => void;
  onCheckStatus?: () => Promise<void>;
}

const PRESET_PASTELS = [
  'bg-[#F3EFEA] border-[#E5DFD7] hover:border-neutral-400',
  'bg-[#E5DFF7] border-[#D6CEF0] hover:border-neutral-400',
  'bg-[#D8EFE9] border-[#C3E3DA] hover:border-neutral-400',
];

export function HomeView({
  session,
  leaves,
  presets,
  checkingStatus = false,
  onOpenApply,
  onSelectPreset,
  onRepeatLast,
  onViewAllLeaves,
  onCheckStatus,
}: HomeViewProps) {
  const upcomingOrActive =
    leaves.find((l) => l.status === 'Pending' || l.status === 'Approved') ?? leaves[0];
  const lastLeave = leaves[0];

  const countdown = upcomingOrActive
    ? getLeaveCountdownLabel(upcomingOrActive.fromDt, upcomingOrActive.toDt, upcomingOrActive.status)
    : null;

  return (
    <div className="space-y-6">
      {/* Student College ID Card (compact, clean) */}
      {session?.rollNumber && (
        <section
          aria-label="Student profile"
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-neutral-200/80 bg-white px-5 py-4 shadow-[0_8px_24px_-12px_rgba(11,11,13,0.08)]"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              College ID
            </p>
            <p className="font-mono text-sm font-bold text-neutral-950">{session.rollNumber}</p>
            <p className="mt-0.5 text-sm font-semibold text-neutral-800">
              {session.studentName ?? `Student ${session.rollNumber}`}
            </p>
          </div>

          <div className="rounded-2xl bg-[#F7F6F3] px-3.5 py-2 text-right text-xs">
            <p className="font-semibold text-neutral-900">{session.hostelRoom ?? 'Hostel Room'}</p>
            {session.year && <p className="text-neutral-500">{session.year}</p>}
          </div>
        </section>
      )}

      {/* Next / Current Leave Card */}
      <section
        aria-labelledby="next-leave-heading"
        className="rounded-3xl border border-neutral-200/80 bg-white p-5 shadow-[0_12px_32px_-16px_rgba(11,11,13,0.1)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="next-leave-heading"
              className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500"
            >
              Next / Current Leave
            </h2>
            {countdown && (
              <span className="rounded-full bg-[#E5DFF7] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-neutral-900">
                {countdown}
              </span>
            )}
          </div>
          {upcomingOrActive && <StatusBadge status={upcomingOrActive.status} />}
        </div>

        {upcomingOrActive ? (
          <div className="mt-3.5 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xl font-bold tracking-tight text-neutral-950">
                {upcomingOrActive.leaveType}
              </p>
              <span className="font-mono text-xs text-neutral-400">
                {upcomingOrActive.portalLeaveId}
              </span>
            </div>
            <p className="text-sm text-neutral-600">{upcomingOrActive.reason}</p>
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <Clock className="h-3.5 w-3.5 shrink-0 text-neutral-900" aria-hidden="true" />
              <span className="tabular-nums">
                {formatDisplayDateTime(upcomingOrActive.fromDt)} →{' '}
                {formatDisplayDateTime(upcomingOrActive.toDt)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-neutral-500">
                {(() => {
                  const steps = upcomingOrActive.approvalSteps ?? [];
                  const parentStep = steps.find((s) =>
                    s.approverRole.toLowerCase().includes('parent')
                  );
                  const wardenDone =
                    upcomingOrActive.status === 'Approved' ||
                    steps.some(
                      (s) =>
                        !s.approverRole.toLowerCase().includes('parent') &&
                        s.status === 'Approved'
                    );
                  const parentLabel = parentStep?.status ?? (wardenDone ? 'Approved' : 'Pending');
                  const wardenLabel = wardenDone
                    ? 'Approved'
                    : upcomingOrActive.status === 'Rejected'
                      ? 'Rejected'
                      : 'Pending';
                  return `Parent: ${parentLabel} → Warden: ${wardenLabel}`;
                })()}
              </span>
              <div className="flex items-center gap-3">
                {upcomingOrActive.status === 'Pending' && onCheckStatus && (
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void onCheckStatus()}
                    className="inline-flex min-h-[36px] items-center font-semibold text-neutral-700 hover:text-neutral-950 disabled:opacity-50"
                  >
                    {checkingStatus ? 'Checking...' : 'Check status'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onViewAllLeaves}
                  className="inline-flex min-h-[36px] items-center font-semibold text-neutral-950 hover:underline"
                >
                  View approval status →
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-neutral-500">
            No leaves recorded yet. Tap Apply Leave to get started.
          </p>
        )}
      </section>

      {/* Primary Actions */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenApply}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#0B0B0D] px-5 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-neutral-800 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-neutral-950 focus:ring-offset-2 focus:ring-offset-[#F7F6F3]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Apply Leave
        </button>

        {lastLeave && (
          <button
            type="button"
            onClick={() => onRepeatLast(lastLeave)}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3.5 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-100 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-neutral-950"
          >
            <Repeat className="h-4 w-4 text-neutral-700" aria-hidden="true" />
            Repeat Last Leave
          </button>
        )}
      </section>

      {/* One-Tap Pastel Presets */}
      <section aria-labelledby="presets-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="presets-heading" className="flex items-center gap-2 text-sm font-bold text-neutral-900">
            <Sparkles className="h-4 w-4 text-neutral-700" aria-hidden="true" />
            Quick Presets
          </h2>
          <span className="text-xs text-neutral-500">Tap to prefill</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {presets.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`flex min-h-[96px] w-full flex-col justify-between rounded-3xl border p-4 text-left transition active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-neutral-950 ${
                PRESET_PASTELS[idx % PRESET_PASTELS.length]
              }`}
            >
              <div>
                <p className="font-bold text-neutral-950">{preset.name}</p>
                <p className="mt-0.5 text-xs font-medium text-neutral-600">{preset.leaveType}</p>
              </div>
              <p className="mt-2 truncate text-xs text-neutral-600">
                {preset.reason} • {preset.defaultDurationHours}h
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
