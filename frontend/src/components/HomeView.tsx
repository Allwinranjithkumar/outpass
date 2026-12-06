import { Plus, Repeat, Sparkles, Clock } from 'lucide-react';
import type { LeavePreset, LeaveRequest } from '@hostel-leave/shared';
import { StatusBadge } from './StatusBadge';
import { formatDisplayDateTime } from '../utils/dates';

interface HomeViewProps {
  leaves: LeaveRequest[];
  presets: LeavePreset[];
  onOpenApply: () => void;
  onSelectPreset: (preset: LeavePreset) => void;
  onRepeatLast: (leave: LeaveRequest) => void;
  onViewAllLeaves: () => void;
}

export function HomeView({
  leaves,
  presets,
  onOpenApply,
  onSelectPreset,
  onRepeatLast,
  onViewAllLeaves,
}: HomeViewProps) {
  const upcomingOrActive =
    leaves.find((l) => l.status === 'Pending' || l.status === 'Approved') ?? leaves[0];
  const lastLeave = leaves[0];

  return (
    <div className="space-y-6">
      {/* Next / Current Leave Card */}
      <section aria-labelledby="next-leave-heading" className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 id="next-leave-heading" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Next / Current Leave
          </h2>
          {upcomingOrActive && <StatusBadge status={upcomingOrActive.status} />}
        </div>

        {upcomingOrActive ? (
          <div className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-lg font-semibold text-white">{upcomingOrActive.leaveType}</p>
              <span className="text-xs text-slate-400">{upcomingOrActive.portalLeaveId}</span>
            </div>
            <p className="text-sm text-slate-300">{upcomingOrActive.reason}</p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-400" aria-hidden="true" />
              <span>
                {formatDisplayDateTime(upcomingOrActive.fromDt)} →{' '}
                {formatDisplayDateTime(upcomingOrActive.toDt)}
              </span>
            </div>
            <button
              type="button"
              onClick={onViewAllLeaves}
              className="mt-2 inline-flex min-h-[40px] items-center text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              View approval timeline & all leaves →
            </button>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-400">No leaves found yet. Tap Apply Leave to get started.</p>
        )}
      </section>

      {/* Primary Actions */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenApply}
          className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-indigo-600 px-5 py-3.5 text-base font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-500 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-950"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          Apply Leave
        </button>

        {lastLeave && (
          <button
            type="button"
            onClick={() => onRepeatLast(lastLeave)}
            className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-700 bg-slate-900 px-5 py-3.5 text-base font-medium text-slate-100 transition hover:border-slate-600 hover:bg-slate-800 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <Repeat className="h-5 w-5 text-indigo-400" aria-hidden="true" />
            Repeat Last Leave
          </button>
        )}
      </section>

      {/* One-Tap Presets */}
      <section aria-labelledby="presets-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="presets-heading" className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <Sparkles className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            Quick Presets
          </h2>
          <span className="text-xs text-slate-400">Tap to pre-fill</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className="flex min-h-[84px] flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-indigo-500/50 hover:bg-slate-900 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              <div>
                <p className="font-semibold text-white">{preset.name}</p>
                <p className="mt-0.5 text-xs text-indigo-300">{preset.leaveType}</p>
              </div>
              <p className="mt-2 truncate text-xs text-slate-400">
                {preset.reason} • {preset.defaultDurationHours}h
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
