import path from 'node:path';

export interface AppConfig {
  port: number;
  portalMode: 'mock' | 'real';
  portalBaseUrl: string;
  minPollIntervalSeconds: number;
  presetsFile: string;
}

export function loadConfig(): AppConfig {
  const rawPoll = Number(process.env.MIN_POLL_INTERVAL_SECONDS ?? '300');
  // Enforce polite minimum of 5 minutes (300 seconds)
  const minPollIntervalSeconds = Number.isFinite(rawPoll) && rawPoll >= 300 ? rawPoll : 300;
  const portalMode = process.env.PORTAL_MODE === 'real' ? 'real' : 'mock';

  return {
    port: Number(process.env.PORT ?? '4000'),
    portalMode,
    portalBaseUrl: process.env.PORTAL_BASE_URL ?? 'https://hms.psgitech.ac.in',
    minPollIntervalSeconds,
    presetsFile: path.resolve(process.cwd(), process.env.PRESETS_FILE ?? './data/presets.json'),
  };
}
