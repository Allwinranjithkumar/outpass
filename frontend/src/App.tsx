import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  Home,
  ListChecks,
  LogOut,
  X,
} from 'lucide-react';
import type {
  ApprovalStep,
  CreatePresetInput,
  LeaveApplyInput,
  LeavePreset,
  LeaveRequest,
  PortalSessionInfo,
} from '@hostel-leave/shared';
import { api } from './api/client';
import { formatRelativeSync, toLocalInputValue } from './utils/dates';
import { checkForAppUpdate, type AppUpdateInfo } from './utils/updater';
import { HomeView } from './components/HomeView';
import { LeaveListView } from './components/LeaveListView';
import { ApplyModal } from './components/ApplyModal';
import { LoginView } from './components/LoginView';

type Tab = 'home' | 'leaves';

interface AppNotification {
  id: string;
  title: string;
  message: string;
  tone: 'success' | 'info' | 'error';
  createdAt: string;
  read: boolean;
}

export function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [presets, setPresets] = useState<LeavePreset[]>([]);
  const [session, setSession] = useState<PortalSessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [pollIntervalSeconds, setPollIntervalSeconds] = useState(300);
  const [error, setError] = useState<string | null>(null);
  const [applyInitial, setApplyInitial] = useState<Partial<LeaveApplyInput> | null>(null);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const previousLeavesRef = useRef<LeaveRequest[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const lastRefreshAtRef = useRef<number>(0);

  const pushNotification = useCallback(
    (title: string, message: string, tone: AppNotification['tone'] = 'info') => {
      const item: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        message,
        tone,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 15));
      setActiveToast(item);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setActiveToast(null);
      }, 5000);

      if (Capacitor.isNativePlatform()) {
        void LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Date.now() % 2147483647),
              title,
              body: message,
              schedule: { at: new Date(Date.now() + 200) },
            },
          ],
        }).catch(() => {});
      } else if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(title, { body: message });
      }
    },
    []
  );

  const loadAuthenticatedData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        lastRefreshAtRef.current = Date.now();
        setCheckingStatus(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const [leavesRes, presetsRes] = await Promise.all([api.getLeaves(), api.getPresets()]);

        if (isRefresh && previousLeavesRef.current.length > 0) {
          for (const nextLeave of leavesRes.leaves) {
            const prevLeave = previousLeavesRef.current.find((l) => l.id === nextLeave.id);
            if (!prevLeave) continue;

            const prevSteps = prevLeave.approvalSteps ?? [];
            const nextSteps = nextLeave.approvalSteps ?? [];

            const prevParentApproved = prevSteps.some(
              (s) => s.approverRole.toLowerCase().includes('parent') && s.status === 'Approved'
            );
            const nextParentApproved = nextSteps.some(
              (s) => s.approverRole.toLowerCase().includes('parent') && s.status === 'Approved'
            );

            const prevWardenApproved =
              prevLeave.status === 'Approved' ||
              prevSteps.some(
                (s) => !s.approverRole.toLowerCase().includes('parent') && s.status === 'Approved'
              );
            const nextWardenApproved =
              nextLeave.status === 'Approved' ||
              nextSteps.some(
                (s) => !s.approverRole.toLowerCase().includes('parent') && s.status === 'Approved'
              );

            if (!prevParentApproved && nextParentApproved && !nextWardenApproved) {
              pushNotification(
                'Parent Approved',
                `Parent approved your ${nextLeave.leaveType} (${nextLeave.portalLeaveId}). Waiting for Warden.`,
                'info'
              );
            } else if (!prevWardenApproved && nextWardenApproved) {
              pushNotification(
                'Warden Approved',
                `Warden approved your ${nextLeave.leaveType} (${nextLeave.portalLeaveId}). Your leave is approved!`,
                'success'
              );
            } else if (prevLeave.status === 'Pending' && nextLeave.status === 'Rejected') {
              pushNotification(
                'Leave Rejected',
                `${nextLeave.leaveType} (${nextLeave.portalLeaveId}) was rejected.`,
                'error'
              );
            }
          }
        }

        previousLeavesRef.current = leavesRes.leaves;
        setLeaves(leavesRes.leaves);
        setSession(leavesRes.session);
        setPresets(presetsRes.presets);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reach portal.');
      } finally {
        setLoading(false);
        setCheckingStatus(false);
      }
    },
    [pushNotification]
  );

  const bootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const status = await api.getAuthStatus();
      setSession(status);
      if (status.authenticated) {
        await loadAuthenticatedData(false);
      } else {
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach portal.');
      setLoading(false);
    }
  }, [loadAuthenticatedData]);

  useEffect(() => {
    void bootstrap();
    if (Capacitor.isNativePlatform()) {
      void LocalNotifications.requestPermissions().catch(() => {});
    }
    void checkForAppUpdate().then((info) => {
      if (info) setUpdateInfo(info);
    });
    api
      .getHealth()
      .then((h) => {
        if (h.minPollIntervalSeconds >= 300) {
          setPollIntervalSeconds(h.minPollIntervalSeconds);
        }
      })
      .catch(() => {});
  }, [bootstrap]);

  // Polite background polling + instant refresh on app resume when any leave is Pending
  useEffect(() => {
    if (!session?.authenticated) return;
    const hasPending = leaves.some((l) => l.status === 'Pending');
    if (!hasPending) return;

    const timer = window.setInterval(() => {
      void loadAuthenticatedData(true);
    }, pollIntervalSeconds * 1000);

    const refreshOnResume = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastRefreshAtRef.current < 5000) return;
      void loadAuthenticatedData(true);
    };

    window.addEventListener('focus', refreshOnResume);
    document.addEventListener('visibilitychange', refreshOnResume);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshOnResume);
      document.removeEventListener('visibilitychange', refreshOnResume);
    };
  }, [session?.authenticated, leaves, pollIntervalSeconds, loadAuthenticatedData]);

  const handleLogin = async (username: string, password: string) => {
    const newSession = await api.login(username, password);
    setSession(newSession);
    setTab('home');
    await loadAuthenticatedData(false);
  };

  const handleLogout = async () => {
    const nextSession = await api.logout();
    setSession(nextSession);
    setLeaves([]);
    previousLeavesRef.current = [];
    setNotifications([]);
    setActiveToast(null);
    setNotifOpen(false);
    setApplyInitial(null);
  };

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
    setLeaves((prev) => {
      const next = [res.leave, ...prev];
      previousLeavesRef.current = next;
      return next;
    });
    setSession((prev) => (prev ? { ...prev, lastSyncedAt: res.leave.lastSyncedAt } : prev));
    pushNotification(
      'Leave Submitted',
      `Sent to Parent (${res.leave.approvalFrom}) for first permission.`,
      'info'
    );
  };

  const handleSavePreset = async (input: CreatePresetInput) => {
    const res = await api.createPreset(input);
    setPresets((prev) => [...prev, res.preset]);
  };

  const handleCancelLeave = async (leaveId: string) => {
    const res = await api.cancelLeave(leaveId);
    setLeaves((prev) => {
      // In real mode, deleted leaves are removed; in mock mode they stay with status Cancelled
      const next =
        session?.mode === 'real' && res.leave.reason === ''
          ? prev.filter((l) => l.id !== leaveId)
          : prev.map((l) => (l.id === leaveId ? res.leave : l));
      previousLeavesRef.current = next;
      return next;
    });
  };

  const handleSimulateApproval = async (
    leaveId: string,
    decision: 'Approved' | 'Rejected',
    step: 'parent' | 'warden'
  ): Promise<ApprovalStep[]> => {
    const res = await api.simulateApproval(leaveId, decision, undefined, step);
    setLeaves((prev) => {
      const next = prev.map((l) => (l.id === leaveId ? res.leave : l));
      previousLeavesRef.current = next;
      return next;
    });

    if (decision === 'Approved' && step === 'parent') {
      pushNotification(
        'Parent Permission Completed',
        `${res.leave.leaveType} (${res.leave.portalLeaveId}) approved by Parent. Waiting for Warden.`,
        'info'
      );
    } else if (decision === 'Approved' && step === 'warden') {
      pushNotification(
        'Warden Permission Completed',
        `${res.leave.leaveType} (${res.leave.portalLeaveId}) is now fully Approved!`,
        'success'
      );
    } else {
      pushNotification(
        'Leave Rejected',
        `${res.leave.leaveType} (${res.leave.portalLeaveId}) was rejected by ${
          step === 'parent' ? 'Parent' : 'Warden'
        }.`,
        'error'
      );
    }

    return res.steps;
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleToggleNotif = () => {
    setNotifOpen((prev) => {
      const next = !prev;
      if (next) {
        setNotifications((items) => items.map((n) => ({ ...n, read: true })));
      }
      return next;
    });
  };

  const canEnableBrowserAlerts =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'default';

  if (!loading && session && !session.authenticated) {
    return <LoginView onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3] pb-24 text-neutral-950">
      {/* Floating Dynamic Island Header */}
      <header className="sticky top-0 z-30 mx-auto max-w-md px-4 pt-3">
        <div className="flex items-center justify-between gap-2.5 rounded-full bg-[#0B0B0D] px-3.5 py-2 text-white shadow-[0_16px_40px_-12px_rgba(11,11,13,0.45)]">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-xs font-extrabold tracking-tight text-white">
              OP
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-sm font-extrabold leading-tight tracking-tight text-white">
                Outpass.
              </h1>
              <p className="truncate text-[10px] font-medium text-neutral-400">
                Synced {formatRelativeSync(session?.lastSyncedAt)}
              </p>
            </div>
          </div>

          <div className="relative flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleNotif}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E5DFF7] px-1 text-[10px] font-bold text-neutral-950">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className="flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Notification center"
                className="absolute right-0 top-12 z-40 w-80 rounded-3xl border border-neutral-200 bg-white p-3.5 text-neutral-950 shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
                  <span className="text-xs font-bold text-neutral-950">Permission Updates</span>
                  {canEnableBrowserAlerts && (
                    <button
                      type="button"
                      onClick={() => void Notification.requestPermission()}
                      className="text-[11px] font-semibold text-neutral-900 underline"
                    >
                      Enable Alerts
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-neutral-500">
                    No permission notifications yet.
                  </p>
                ) : (
                  <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {notifications.map((n) => (
                      <li
                        key={n.id}
                        className="rounded-2xl bg-[#F7F6F3] p-2.5 text-xs"
                      >
                        <p className="font-semibold text-neutral-950">{n.title}</p>
                        <p className="mt-0.5 text-neutral-600">{n.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Live Toast Notification */}
      {activeToast && (
        <div role="status" className="mx-auto mt-3 max-w-2xl px-4">
          <div className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-[#0B0B0D] p-3.5 text-white shadow-lg">
            <CheckCircle2
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                activeToast.tone === 'error'
                  ? 'text-rose-400'
                  : activeToast.tone === 'success'
                    ? 'text-[#D8EFE9]'
                    : 'text-[#E5DFF7]'
              }`}
              aria-hidden="true"
            />
            <div className="flex-1 text-xs">
              <p className="font-semibold">{activeToast.title}</p>
              <p className="mt-0.5 text-neutral-300">{activeToast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              aria-label="Dismiss notification"
              className="text-neutral-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-2xl px-4 pt-5">
        {updateInfo && (
          <div
            role="status"
            className="mb-4 flex items-center justify-between gap-3 rounded-3xl border border-[#D6CEF0] bg-[#E5DFF7] px-4 py-3 text-neutral-950"
          >
            <div className="min-w-0 flex-1 text-xs">
              <p className="font-bold">Update Available (v{updateInfo.version})</p>
              <p className="truncate text-neutral-700">
                A newer Outpass release is ready to install.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <a
                href={updateInfo.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#0B0B0D] px-3.5 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Update
              </a>
              <button
                type="button"
                onClick={() => setUpdateInfo(null)}
                aria-label="Dismiss update banner"
                className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-600 hover:bg-black/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="flex-1">
              <p className="font-semibold">Portal Connection Issue</p>
              <p className="mt-0.5 text-xs text-rose-700">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-20 animate-pulse rounded-3xl bg-neutral-200/70" />
            <div className="h-40 animate-pulse rounded-3xl bg-neutral-200/70" />
            <div className="h-14 animate-pulse rounded-full bg-neutral-200/70" />
          </div>
        ) : tab === 'home' ? (
          <HomeView
            session={session}
            leaves={leaves}
            presets={presets}
            checkingStatus={checkingStatus}
            onOpenApply={() =>
              setApplyInitial({
                approvalFrom: session?.defaultApprovalFrom,
                parentCommunication: session?.defaultParentCommunication,
              })
            }
            onSelectPreset={handleOpenPreset}
            onRepeatLast={handleRepeatLast}
            onViewAllLeaves={() => setTab('leaves')}
            onCheckStatus={() => loadAuthenticatedData(true)}
          />
        ) : (
          <LeaveListView
            leaves={leaves}
            mode={session?.mode}
            onCancelLeave={handleCancelLeave}
            onSimulateApproval={handleSimulateApproval}
          />
        )}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200/80 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-2 px-2 py-1">
          <button
            type="button"
            onClick={() => setTab('home')}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition ${
              tab === 'home' ? 'text-neutral-950' : 'text-neutral-400 hover:text-neutral-700'
            }`}
          >
            <Home className={`h-5 w-5 ${tab === 'home' ? 'stroke-[2.25]' : ''}`} aria-hidden="true" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('leaves');
              if (leaves.some((l) => l.status === 'Pending') && Date.now() - lastRefreshAtRef.current >= 5000) {
                void loadAuthenticatedData(true);
              }
            }}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition ${
              tab === 'leaves' ? 'text-neutral-950' : 'text-neutral-400 hover:text-neutral-700'
            }`}
          >
            <ListChecks className={`h-5 w-5 ${tab === 'leaves' ? 'stroke-[2.25]' : ''}`} aria-hidden="true" />
            <span>My Leaves ({leaves.length})</span>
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
