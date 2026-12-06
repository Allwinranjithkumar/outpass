import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { CreatePresetInput, LeavePreset } from '@hostel-leave/shared';

const DEFAULT_PRESETS: LeavePreset[] = [
  {
    id: 'preset-evening-outing',
    name: 'Evening Outing',
    leaveType: 'IV Year Outing',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Father',
    reason: 'Evening outing',
    defaultDurationHours: 2,
    hourWise: true,
    isHalfDay: false,
  },
  {
    id: 'preset-weekend-home',
    name: 'Weekend Home',
    leaveType: 'Weekly Off',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Mother',
    reason: 'Home',
    defaultDurationHours: 48,
    hourWise: false,
    isHalfDay: false,
  },
  {
    id: 'preset-hospital',
    name: 'Hospital Visit',
    leaveType: 'Sick Leave',
    parentCommunication: 'WhatsApp',
    approvalFrom: 'Father',
    reason: 'Hospital',
    defaultDurationHours: 3,
    hourWise: true,
    isHalfDay: false,
  },
];

/**
 * Lightweight local JSON store for saved presets (no database required).
 */
export class JsonPresetStore {
  constructor(private readonly filePath: string) {}

  async list(): Promise<LeavePreset[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as LeavePreset[];
      return Array.isArray(parsed) ? parsed : [...DEFAULT_PRESETS];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        await this.save(DEFAULT_PRESETS);
        return [...DEFAULT_PRESETS];
      }
      throw err;
    }
  }

  async create(input: CreatePresetInput): Promise<LeavePreset> {
    const presets = await this.list();
    const created: LeavePreset = {
      id: `preset-${crypto.randomUUID().slice(0, 8)}`,
      ...input,
      session: input.isHalfDay ? input.session : undefined,
    };
    presets.push(created);
    await this.save(presets);
    return created;
  }

  async remove(id: string): Promise<boolean> {
    const presets = await this.list();
    const next = presets.filter((p) => p.id !== id);
    if (next.length === presets.length) {
      return false;
    }
    await this.save(next);
    return true;
  }

  private async save(presets: LeavePreset[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, JSON.stringify(presets, null, 2), 'utf-8');
  }
}
