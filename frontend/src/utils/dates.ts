export interface QuickDateRange {
  label: string;
  fromDt: string;
  toDt: string;
  hourWise: boolean;
}

/** Formats a Date as `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">`. */
export function toLocalInputValue(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/** Builds quick date/time chip ranges relative to `now`. */
export function getQuickDateRanges(now = new Date()): QuickDateRange[] {
  const todayStart = new Date(now);
  todayStart.setHours(16, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(18, 0, 0, 0);

  const tomorrowStart = new Date(now);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  tomorrowStart.setHours(8, 0, 0, 0);
  const tomorrowEnd = new Date(tomorrowStart);
  tomorrowEnd.setHours(18, 0, 0, 0);

  // Upcoming (or current) Friday 17:00 to Sunday 20:00
  const day = now.getDay(); // 0=Sun..6=Sat
  const daysUntilFri = (5 - day + 7) % 7;
  const fri = new Date(now);
  fri.setDate(fri.getDate() + daysUntilFri);
  fri.setHours(17, 0, 0, 0);

  const sun = new Date(fri);
  sun.setDate(sun.getDate() + 2);
  sun.setHours(20, 0, 0, 0);

  return [
    {
      label: 'Today 4–6 PM',
      fromDt: toLocalInputValue(todayStart),
      toDt: toLocalInputValue(todayEnd),
      hourWise: true,
    },
    {
      label: 'Tomorrow',
      fromDt: toLocalInputValue(tomorrowStart),
      toDt: toLocalInputValue(tomorrowEnd),
      hourWise: false,
    },
    {
      label: 'This weekend',
      fromDt: toLocalInputValue(fri),
      toDt: toLocalInputValue(sun),
      hourWise: false,
    },
  ];
}

export function formatDisplayDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatRelativeSync(iso?: string): string {
  if (!iso) return 'Never synced';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}
