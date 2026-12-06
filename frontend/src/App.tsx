import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Home, ListChecks, AlertTriangle } from 'lucide-react';
import type {
  CreatePresetInput,
  LeaveApplyInput,
  LeavePreset,
  LeaveRequest,
  PortalSessionInfo,
} from '@hostel-leave/shared';
import { api } from './api/client';
import { formatRelativeSync, toLocalInputValue } from './utils/dates';
import { HomeView } from './components/HomeView';
import { LeaveListView } from './components/LeaveListView';
import { ApplyModal } from './components/ApplyModal';

type Tab = 'home' | 'leaves';

export function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [presets, setPresets] = useState<LeavePreset[]>([]);
  const [session, setSession] = useState<PortalSessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applyInitial, setApplyInitial] = useState<Partial<LeaveApplyInput> | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setSyncing(true);
    else setLoading(true);
    setError(null);
    try {
      const [leavesRes, presetsRes] = await Promise.all([api.getLeaves(), api.getPresets()]);
      setLeaves(leavesRes.leaves);
      setSession(leavesRes.session);
      setPresets(presetsRes.presets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach portal.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenPreset = (preset: LeavePreset) => {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + preset.defaultDurationHours * 60 * 60 * 1000);

    setApplyInitial({
      leaveType: preset.leaveType,
      parentCommunication: preset.parentCommunication,
      approvalFrom: preset.approvalFrom,
      hourWise: preset.hourWise,
      isHalfDay: preset.isHalfDay,
      session: preset.session,
      reason: preset.reason,
      fromDt: toLocalInputValue(start),
      toDt: toLocalInputValue(end),
    });
  };

  const handleRepeatLast = (leave: LeaveRequest) => {
    const durationMs = Math.max(
      60 * 60 * 1000,
      new Date(leave.toDt).getTime() - new Date(leave.fromDt).getTime()
    );
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + durationMs);

    setApplyInitial({
      leaveType: leave.leaveType,
      parentCommunication: leave.parentCommunication,
      approvalFrom: leave.approvalFrom,
      hourWise: leave.hourWise,
      isHalfDay: leave.isHalfDay,
      session: leave.session,
      reason: leave.reason,
      fromDt: toLocalInputValue(start),
      toDt: toLocalInputValue(end),
    });
  };

  const handleApplySubmit = async (input: LeaveApplyInput) => {
    const res = await api.applyLeave(input);
    setLeaves((prev) => [res.leave, ...prev]);
    setSession((prev) => (prev ? { ...prev, lastSyncedAt: res.leave.lastSyncedAt } : prev));
  };

  const handleSavePreset = async (input: CreatePresetInput) => {
    const res = await api.createPreset(input);
    setPresets((prev) => [...prev, res.preset]);
  };

  const handleCancelLeave = async (leaveId: string) => {
    const res = await api.cancelLeave(leaveId);
    setLeaves((prev) => prev.map((l) => (l.id === leaveId ? res.leave : l)));
  };

  return (
    <div className="min-h-screen bg-slate-950 pb-24 text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white">HostelLeave</h1>
              {session?.mode === 'mock' && (
                <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                  Mock Mode
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {session?.studentName ? `${session.studentName} • ` : ''}
              Synced {formatRelativeSync(session?.lastSyncedAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={syncing}
            aria-label="Sync with portal"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-2xl px-4 pt-5">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div className="flex-1">
              <p className="font-medium">Portal Connection Issue</p>
              <p className="mt-0.5 text-xs text-rose-300">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-36 animate-pulse rounded-2xl bg-slate-900" />
            <div className="h-14 animate-pulse rounded-2xl bg-slate-900" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-900" />
          </div>
        ) : tab === 'home' ? (
          <HomeView
            leaves={leaves}
            presets={presets}
            onOpenApply={() => setApplyInitial({})}
            onSelectPreset={handleOpenPreset}
            onRepeatLast={handleRepeatLast}
            onViewAllLeaves={() => setTab('leaves')}
          />
        ) : (
          <LeaveListView leaves={leaves} onCancelLeave={handleCancelLeave} />
        )}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-2">
          <button
            type="button"
            onClick={() => setTab('home')}
            className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs font-medium ${
              tab === 'home' ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Home className="h-5 w-5" aria-hidden="true" />
            Home
          </button>
          <button
            type="button"
            onClick={() => setTab('leaves')}
            className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs font-medium ${
              tab === 'leaves' ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListChecks className="h-5 w-5" aria-hidden="true" />
            My Leaves ({leaves.length})
          </button>
        </div>
      </nav>

      {applyInitial !== null && (
        <ApplyModal
          initialValues={applyInitial}
          onClose={() => setApplyInitial(null)}
          onSubmit={handleApplySubmit}
          onSavePreset={handleSavePreset}
        />
      )}
    </div>
  );
}

export default App;
