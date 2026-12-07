import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ApprovalStep, LeaveRequest, LeaveStatus } from '@hostel-leave/shared';
import { api } from '../api/client';
import { formatDisplayDateTime } from '../utils/dates';
import { StatusBadge } from './StatusBadge';

interface LeaveListViewProps {
  leaves: LeaveRequest[];
  mode?: 'mock' | 'real';
  onCancelLeave: (leaveId: string) => Promise<void>;
  onSimulateApproval?: (
    leaveId: string,
    decision: 'Approved' | 'Rejected',
    step: 'parent' | 'warden'
  ) => Promise<ApprovalStep[]>;
}

const STATUS_FILTERS: Array<'All' | LeaveStatus> = [
  'All',
  'Pending',
  'Approved',
  'Rejected',
  'Cancelled',
];

export function LeaveListView({
  leaves,
  mode = 'mock',
  onCancelLeave,
  onSimulateApproval,
}: LeaveListViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [stepsByLeave, setStepsByLeave] = useState<Record<string, ApprovalStep[]>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [simulatingId, setSimulatingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | LeaveStatus>('All');
  const [query, setQuery] = useState('');

  const filteredLeaves = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leaves.filter((leave) => {
      if (statusFilter !== 'All' && leave.status !== statusFilter) return false;
      if (!q) return true;
      return (
        leave.leaveType.toLowerCase().includes(q) ||
        leave.reason.toLowerCase().includes(q) ||
        leave.portalLeaveId.toLowerCase().includes(q)
      );
    });
  }, [leaves, query, statusFilter]);

  const toggleTimeline = async (leaveId: string, existingSteps?: ApprovalStep[]) => {
    if (expandedId === leaveId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(leaveId);
    if (!existingSteps?.length && !stepsByLeave[leaveId]) {
      setLoadingId(leaveId);
      try {
        const res = await api.getApprovalDetails(leaveId);
        setStepsByLeave((prev) => ({ ...prev, [leaveId]: res.steps }));
      } finally {
        setLoadingId(null);
      }
    }
  };

  const handleCancel = async (leaveId: string) => {
    setCancelError(null);
    setCancellingId(leaveId);
    try {
      await onCancelLeave(leaveId);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Unable to cancel leave.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleSimulate = async (
    leaveId: string,
    decision: 'Approved' | 'Rejected',
    step: 'parent' | 'warden'
  ) => {
    if (!onSimulateApproval) return;
    setSimulatingId(leaveId);
    try {
      const updatedSteps = await onSimulateApproval(leaveId, decision, step);
      setStepsByLeave((prev) => ({ ...prev, [leaveId]: updatedSteps }));
    } finally {
      setSimulatingId(null);
    }
  };

  if (leaves.length === 0) {
    return (
      <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
        No leave history yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {cancelError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
        >
          {cancelError}
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search leaves"
            placeholder="Search by reason, leave type, or ID..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-[44px] w-full rounded-2xl border border-neutral-200 bg-white pl-10 pr-3 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter leaves by status">
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0B0B0D] text-white'
                    : 'border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {filteredLeaves.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">
          No leaves match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLeaves.map((leave) => {
            const isExpanded = expandedId === leave.id;
            const steps =
              leave.approvalSteps && leave.approvalSteps.length > 0
                ? leave.approvalSteps
                : stepsByLeave[leave.id];
            const parentStep = steps?.[0];
            const nextStep: 'parent' | 'warden' =
              parentStep && parentStep.status === 'Approved' ? 'warden' : 'parent';

            return (
              <article
                key={leave.id}
                className="rounded-3xl border border-neutral-200/80 bg-white p-4 shadow-[0_6px_20px_-12px_rgba(11,11,13,0.08)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-neutral-950">{leave.leaveType}</h3>
                      <span className="font-mono text-xs text-neutral-400">{leave.portalLeaveId}</span>
                    </div>
                    <p className="mt-1 text-sm text-neutral-600">{leave.reason}</p>
                  </div>
                  <StatusBadge status={leave.status} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-neutral-800" aria-hidden="true" />
                    {formatDisplayDateTime(leave.fromDt)} → {formatDisplayDateTime(leave.toDt)}
                  </span>
                  <span>{leave.hostelRoom}</span>
                  {leave.isHalfDay && leave.session && <span>Half Day ({leave.session})</span>}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                  <button
                    type="button"
                    onClick={() => void toggleTimeline(leave.id, leave.approvalSteps)}
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-neutral-900 hover:underline"
                  >
                    {isExpanded ? (
                      <>
                        Hide Permissions <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Approval Permissions <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  {leave.status === 'Pending' && (
                    <button
                      type="button"
                      disabled={cancellingId === leave.id}
                      onClick={() => void handleCancel(leave.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {cancellingId === leave.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="mt-3 space-y-3 rounded-2xl bg-[#F7F6F3] p-3.5">
                    {loadingId === leave.id ? (
                      <p className="text-xs text-neutral-500">Loading permissions...</p>
                    ) : steps && steps.length > 0 ? (
                      <ol className="space-y-2.5">
                        {steps.map((step, idx) => (
                          <li key={step.id} className="flex items-start justify-between gap-2 text-xs">
                            <div>
                              <p className="font-semibold text-neutral-900">
                                {idx + 1}. {step.approverRole}
                              </p>
                              {step.remark && <p className="text-neutral-500">{step.remark}</p>}
                            </div>
                            <StatusBadge status={step.status} />
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-xs text-neutral-500">No approval steps recorded yet.</p>
                    )}

                    {mode === 'mock' && leave.status === 'Pending' && onSimulateApproval && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-2.5">
                        <span className="text-[11px] font-medium text-neutral-500">
                          {nextStep === 'parent' ? 'Step 1 (Parent):' : 'Step 2 (Warden):'}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={simulatingId === leave.id}
                            onClick={() => void handleSimulate(leave.id, 'Approved', nextStep)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[#0B0B0D] px-3 text-[11px] font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {nextStep === 'parent' ? 'Parent Approve' : 'Warden Approve'}
                          </button>
                          <button
                            type="button"
                            disabled={simulatingId === leave.id}
                            onClick={() => void handleSimulate(leave.id, 'Rejected', nextStep)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
