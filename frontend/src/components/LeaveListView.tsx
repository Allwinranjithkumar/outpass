import { useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Trash2 } from 'lucide-react';
import type { ApprovalStep, LeaveRequest } from '@hostel-leave/shared';
import { api } from '../api/client';
import { formatDisplayDateTime } from '../utils/dates';
import { StatusBadge } from './StatusBadge';

interface LeaveListViewProps {
  leaves: LeaveRequest[];
  onCancelLeave: (leaveId: string) => Promise<void>;
}

export function LeaveListView({ leaves, onCancelLeave }: LeaveListViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [stepsByLeave, setStepsByLeave] = useState<Record<string, ApprovalStep[]>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const toggleTimeline = async (leaveId: string) => {
    if (expandedId === leaveId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(leaveId);
    if (!stepsByLeave[leaveId]) {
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
    setCancellingId(leaveId);
    try {
      await onCancelLeave(leaveId);
    } finally {
      setCancellingId(null);
    }
  };

  if (leaves.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
        No leave history yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {leaves.map((leave) => {
        const isExpanded = expandedId === leave.id;
        const steps = stepsByLeave[leave.id];

        return (
          <article
            key={leave.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-white">{leave.leaveType}</h3>
                  <span className="text-xs text-slate-500">{leave.portalLeaveId}</span>
                </div>
                <p className="mt-1 text-sm text-slate-300">{leave.reason}</p>
              </div>
              <StatusBadge status={leave.status} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                {formatDisplayDateTime(leave.fromDt)} → {formatDisplayDateTime(leave.toDt)}
              </span>
              <span>{leave.hostelRoom}</span>
              {leave.isHalfDay && leave.session && <span>Half Day ({leave.session})</span>}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3">
              <button
                type="button"
                onClick={() => void toggleTimeline(leave.id)}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                {isExpanded ? (
                  <>
                    Hide Approval Details <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    Approval Details <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>

              {leave.status === 'Pending' && (
                <button
                  type="button"
                  disabled={cancellingId === leave.id}
                  onClick={() => void handleCancel(leave.id)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {cancellingId === leave.id ? 'Cancelling...' : 'Cancel'}
                </button>
              )}
            </div>

            {isExpanded && (
              <div className="mt-3 space-y-2 rounded-xl bg-slate-950/70 p-3">
                {loadingId === leave.id ? (
                  <p className="text-xs text-slate-400">Loading approval timeline...</p>
                ) : steps && steps.length > 0 ? (
                  <ol className="space-y-2">
                    {steps.map((step) => (
                      <li key={step.id} className="flex items-start justify-between gap-2 text-xs">
                        <div>
                          <p className="font-medium text-slate-200">{step.approverRole}</p>
                          {step.remark && <p className="text-slate-400">{step.remark}</p>}
                        </div>
                        <StatusBadge status={step.status} />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-xs text-slate-400">No approval steps recorded yet.</p>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
