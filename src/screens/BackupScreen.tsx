import React, { useRef } from 'react';
import { Download, Upload, Printer, Sparkles, Trash2, Lock, Bell } from 'lucide-react';
import type { AppState, CurrencyCode } from '../types';
import { exportBackupJson, parseBackupJson } from '../storage';
import { buildDueReminders, sendTestNotification } from '../utils/notifications';
import { inputClass, inputStyle } from '../components/ModalSheet';

const REMINDER_HOURS = [
  { value: 8, label: '8:00 AM' },
  { value: 9, label: '9:00 AM' },
  { value: 10, label: '10:00 AM' },
  { value: 18, label: '6:00 PM' },
  { value: 20, label: '8:00 PM' }
];

export const BackupScreen: React.FC<{
  state: AppState;
  currency: CurrencyCode;
  onBackupDownloaded: () => void;
  onRestoreState: (next: AppState) => void;
  onLoadSampleData: () => void;
  onClearCurrentWorkspace: () => void;
  onUpdateNotificationSettings: (enabled: boolean, dailyCheckins: boolean, hour: number) => void;
  onNotify: (msg: string) => void;
}> = ({
  state,
  currency,
  onBackupDownloaded,
  onRestoreState,
  onLoadSampleData,
  onClearCurrentWorkspace,
  onUpdateNotificationSettings,
  onNotify
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const upcomingReminders = buildDueReminders(state);

  const handleDownload = () => {
    const json = exportBackupJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plan-my-money-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onBackupDownloaded();
    onNotify('Backup downloaded (includes INR + BHD)');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseBackupJson(text);
    if (!parsed) {
      onNotify('Invalid backup file');
      return;
    }
    onRestoreState(parsed);
    onNotify('Backup restored cleanly');
    e.target.value = '';
  };

  const handleTestNotification = async () => {
    const res = await sendTestNotification();
    onNotify(res.message);
  };

  const lastBackupLabel = state.lastBackupAt
    ? new Date(state.lastBackupAt).toLocaleString()
    : 'never';

  return (
    <div className="space-y-3">
      {/* Due-Date Notifications Card */}
      <div
        className="rounded-2xl p-4 border space-y-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell size={16} style={{ color: 'var(--accent-bright)' }} />
            <h2 className="text-base font-extrabold">Due-date reminders</h2>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateNotificationSettings(
                !state.notificationsEnabled,
                state.dailyCheckinsEnabled,
                state.reminderHour
              )
            }
            className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition"
            style={{
              background: state.notificationsEnabled ? 'var(--accent)' : 'var(--surface-2)',
              color: state.notificationsEnabled ? 'var(--accent-fg)' : 'var(--muted)'
            }}
          >
            {state.notificationsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          Offline alerts across <strong>INR</strong> & <strong>BHD</strong> 1 day before and on each due date (plus 7 days before Gold Loan renewals). Marking an item paid cancels its reminder.
        </p>

        <div
          className="rounded-xl p-2.5 border flex items-center justify-between gap-2"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          <div>
            <div className="text-xs font-bold">Daily check-ins (10:00 AM & 8:00 PM)</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Fun emoji nudges asking if you forgot any update 👀💸
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateNotificationSettings(
                state.notificationsEnabled,
                !state.dailyCheckinsEnabled,
                state.reminderHour
              )
            }
            className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer shrink-0 transition"
            style={{
              background: state.dailyCheckinsEnabled ? 'var(--accent)' : 'var(--surface)',
              color: state.dailyCheckinsEnabled ? 'var(--accent-fg)' : 'var(--muted)'
            }}
          >
            {state.dailyCheckinsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 items-end">
          <div>
            <span className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--muted)' }}>
              Due-date alert time
            </span>
            <select
              className={inputClass}
              style={inputStyle}
              value={state.reminderHour}
              onChange={(e) =>
                onUpdateNotificationSettings(
                  state.notificationsEnabled,
                  state.dailyCheckinsEnabled,
                  Number(e.target.value)
                )
              }
            >
              {REMINDER_HOURS.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleTestNotification}
            className="py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-strong)',
              color: 'var(--accent-bright)'
            }}
          >
            Test alert (5s)
          </button>
        </div>

        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
          {state.notificationsEnabled
            ? `${upcomingReminders.length} due-date alerts queued`
            : 'Due-date alerts off'}
          {' · '}
          {state.dailyCheckinsEnabled ? '2 daily check-ins active (10 AM & 8 PM)' : 'Daily check-ins off'}
        </div>
      </div>

      {/* Main Backup Card */}
      <div
        className="rounded-2xl p-4 border space-y-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <Lock size={16} style={{ color: 'var(--accent-bright)' }} />
          <h2 className="text-base font-extrabold">Backup & restore</h2>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          No login required. Your <strong>India (INR)</strong> and <strong>Bahrain (BHD)</strong> data are saved only in this device storage. Download a backup occasionally, especially before uninstalling or changing phones.
        </p>

        <button
          type="button"
          onClick={handleDownload}
          className="w-full py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Download size={16} /> Download backup (INR + BHD)
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Upload size={14} /> Restore backup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Printer size={14} /> Print summary
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
          Last backup: <strong>{lastBackupLabel}</strong>
        </div>
      </div>

      {/* Sample Data & Reset Card */}
      <div
        className="rounded-2xl p-4 border space-y-2.5"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <Sparkles size={15} style={{ color: 'var(--accent-bright)' }} />
          <h3 className="text-sm font-bold">Try it with sample data</h3>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          Load realistic examples in both India (INR) and Bahrain (BHD) workspaces—multiple bank accounts, car/gold/personal loans, credit cards, KSFE chitty, and IOUs—to test everything immediately.
        </p>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onLoadSampleData();
              onNotify('Sample data loaded for INR & BHD');
            }}
            className="py-2 rounded-xl text-xs font-bold border cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-strong)', color: 'var(--accent-bright)' }}
          >
            Load sample data
          </button>
          <button
            type="button"
            onClick={() => {
              onClearCurrentWorkspace();
              onNotify(`Cleared ${currency} workspace`);
            }}
            className="py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'rgba(239,68,68,0.35)', color: 'var(--danger)' }}
          >
            <Trash2 size={13} /> Clear {currency} data
          </button>
        </div>
      </div>
    </div>
  );
};
