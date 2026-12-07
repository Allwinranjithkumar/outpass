import type { LeaveStatus } from '@hostel-leave/shared';

const STATUS_STYLES: Record<LeaveStatus, string> = {
  Pending: 'bg-[#F3EFEA] text-amber-800 border-amber-300/70',
  Approved: 'bg-[#D8EFE9] text-emerald-900 border-emerald-300/70',
  Rejected: 'bg-rose-100 text-rose-800 border-rose-300/70',
  Cancelled: 'bg-neutral-200/80 text-neutral-600 border-neutral-300',
};

export function StatusBadge({ status }: { status: LeaveStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${STATUS_STYLES[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === 'Approved'
            ? 'bg-emerald-600'
            : status === 'Pending'
              ? 'bg-amber-600'
              : status === 'Rejected'
                ? 'bg-rose-600'
                : 'bg-neutral-500'
        }`}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}
