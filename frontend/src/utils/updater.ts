import { Capacitor, CapacitorHttp } from '@capacitor/core';

export const APP_VERSION = '1.0.0';
const GITHUB_LATEST_RELEASE_URL =
  'https://api.github.com/repos/Allwinranjithkumar/outpass/releases/latest';

export interface AppUpdateInfo {
  version: string;
  downloadUrl: string;
  notes?: string;
}

export function isNewerVersion(latestRaw: string, currentRaw = APP_VERSION): boolean {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);

  const a = parse(latestRaw);
  const b = parse(currentRaw);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

interface GithubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  body?: string;
  assets?: Array<{
    name?: string;
    browser_download_url?: string;
  }>;
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  try {
    let data: GithubReleaseResponse | null = null;
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.get({
        url: GITHUB_LATEST_RELEASE_URL,
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (res.status < 200 || res.status >= 300) return null;
      data = res.data as GithubReleaseResponse;
    } else {
      const res = await fetch(GITHUB_LATEST_RELEASE_URL, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) return null;
      data = (await res.json()) as GithubReleaseResponse;
    }

    const tag = data?.tag_name?.trim();
    if (!tag || !isNewerVersion(tag, APP_VERSION)) {
      return null;
    }

    const apkAsset = data?.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk'));
    const downloadUrl = apkAsset?.browser_download_url || data?.html_url;
    if (!downloadUrl) return null;

    return {
      version: tag.replace(/^v/i, ''),
      downloadUrl,
      notes: data?.body?.trim() || undefined,
    };
  } catch {
    return null;
  }
}
