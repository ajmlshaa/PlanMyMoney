import type { AppState } from './types';
import { createEmptyWorkspace, createSampleAppState } from './data/sampleData';

const STORAGE_KEY = 'plan_my_money_state_v1';

function normalizeWorkspace(raw?: Partial<AppState['workspaces']['INR']>) {
  const base = createEmptyWorkspace();
  return {
    ...base,
    ...raw,
    transfers: Array.isArray(raw?.transfers) ? raw.transfers : base.transfers,
    accountEvents: Array.isArray(raw?.accountEvents) ? raw.accountEvents : base.accountEvents,
    cardEvents: Array.isArray(raw?.cardEvents) ? raw.cardEvents : base.cardEvents
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSampleAppState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || parsed.version !== 1 || !parsed.workspaces) {
      return createSampleAppState();
    }
    return {
      version: 1,
      activeWorkspace: parsed.activeWorkspace === 'BHD' ? 'BHD' : 'INR',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      lastBackupAt: parsed.lastBackupAt ?? null,
      notificationsEnabled: parsed.notificationsEnabled ?? true,
      dailyCheckinsEnabled: parsed.dailyCheckinsEnabled ?? true,
      reminderHour: typeof parsed.reminderHour === 'number' ? parsed.reminderHour : 9,
      appLockEnabled: Boolean(parsed.appLockEnabled),
      workspaces: {
        INR: normalizeWorkspace(parsed.workspaces.INR),
        BHD: normalizeWorkspace(parsed.workspaces.BHD)
      }
    };
  } catch {
    return createSampleAppState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function exportBackupJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseBackupJson(jsonText: string): AppState | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<AppState>;
    if (!parsed || parsed.version !== 1 || !parsed.workspaces?.INR || !parsed.workspaces?.BHD) {
      return null;
    }
    return {
      version: 1,
      activeWorkspace: parsed.activeWorkspace === 'BHD' ? 'BHD' : 'INR',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      lastBackupAt: new Date().toISOString(),
      notificationsEnabled: parsed.notificationsEnabled ?? true,
      dailyCheckinsEnabled: parsed.dailyCheckinsEnabled ?? true,
      reminderHour: typeof parsed.reminderHour === 'number' ? parsed.reminderHour : 9,
      appLockEnabled: Boolean(parsed.appLockEnabled),
      workspaces: {
        INR: normalizeWorkspace(parsed.workspaces.INR),
        BHD: normalizeWorkspace(parsed.workspaces.BHD)
      }
    };
  } catch {
    return null;
  }
}
