import React, { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Download, Upload, Printer, Sparkles, Trash2, Lock, Bell, Copy, ClipboardPaste, Fingerprint, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import type { AppState, CurrencyCode } from '../types';
import { exportBackupJson, parseBackupJson } from '../storage';
import { computeWorkspaceSummary } from '../utils/calculations';
import { formatMoney } from '../utils/format';
import { buildDueReminders, sendTestNotification } from '../utils/notifications';
import { ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

const REMINDER_HOURS = [
  { value: 8, label: '8:00 AM' },
  { value: 9, label: '9:00 AM' },
  { value: 10, label: '10:00 AM' },
  { value: 18, label: '6:00 PM' },
  { value: 20, label: '8:00 PM' }
];

function buildReadableSummary(state: AppState): string {
  const lines: string[] = [
    `PLAN MY MONEY — FINANCIAL SUMMARY (${new Date().toLocaleDateString()})`,
    '===================================================='
  ];
  (['INR', 'BHD'] as CurrencyCode[]).forEach((cur) => {
    const ws = state.workspaces[cur];
    const sum = computeWorkspaceSummary(ws);
    lines.push('', `[${cur === 'BHD' ? 'BAHRAIN · BHD' : 'INDIA · INR'}]`);
    lines.push(`Total Bank Cash: ${formatMoney(sum.totalCash, cur)}`);
    lines.push(`Total Debt Owed: ${formatMoney(sum.totalDebt, cur)}`);
    if (ws.accounts.length > 0) {
      lines.push('Bank Accounts:');
      ws.accounts.forEach((a) => lines.push(`  - ${a.name}: ${formatMoney(a.balance, cur)}`));
    }
    if ((ws.transfers ?? []).length > 0) {
      const accMap = new Map(ws.accounts.map((a) => [a.id, a.name]));
      lines.push(`Self Transfers (${ws.transfers.length}):`);
      ws.transfers.forEach((tr) => {
        const from = accMap.get(tr.fromAccountId) ?? 'Account';
        const to = accMap.get(tr.toAccountId) ?? 'Account';
        lines.push(`  - ${tr.date}: ${from} -> ${to}: ${formatMoney(tr.amount, cur)}${tr.note ? ` (${tr.note})` : ''}`);
      });
    }
    if (ws.loans.length > 0) {
      lines.push('Loans & EMIs:');
      ws.loans.forEach((l) =>
        lines.push(`  - ${l.name} (${l.category}): ${formatMoney(l.balance, cur)} | EMI ${formatMoney(l.emi, cur)} (Due ${l.dueDay})`)
      );
    }
    if (ws.cards.length > 0) {
      lines.push('Credit Cards:');
      ws.cards.forEach((c) =>
        lines.push(`  - ${c.name}: ${formatMoney(c.balance, cur)} / ${formatMoney(c.limit, cur)} (Due ${c.dueDay})`)
      );
    }
    if (ws.chitties.length > 0) {
      lines.push('Chitty & Kuri:');
      ws.chitties.forEach((ch) =>
        lines.push(`  - ${ch.name}: ${ch.paidMonths}/${ch.totalMonths} paid (${formatMoney(ch.installment, cur)}/mo)`)
      );
    }
    if (ws.transactions.length > 0) {
      const spent = ws.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const inc = ws.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      lines.push(`Daily Entries (${ws.transactions.length}): Spent ${formatMoney(spent, cur)} | Income ${formatMoney(inc, cur)}`);
    }
    if (ws.goals.length > 0) {
      lines.push('Goals:');
      ws.goals.forEach((g) =>
        lines.push(`  - ${g.name} [${g.priority}]: ${formatMoney(g.savedAmount, cur)} / ${formatMoney(g.targetAmount, cur)}`)
      );
    }
  });
  return lines.join('\n');
}

function buildCsvExport(state: AppState): string {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows: string[] = ['Workspace,Section,Title,Category,Date,Amount,Notes'];

  (['INR', 'BHD'] as CurrencyCode[]).forEach((cur) => {
    const ws = state.workspaces[cur];
    ws.transactions.forEach((tx) => {
      rows.push(
        [
          esc(cur),
          esc(tx.type === 'income' ? 'Income' : 'Spend'),
          esc(tx.title),
          esc(tx.category),
          esc(tx.date),
          esc(tx.amount),
          esc(tx.notes ?? '')
        ].join(',')
      );
    });
    const accMap = new Map(ws.accounts.map((a) => [a.id, a.name]));
    (ws.transfers ?? []).forEach((tr) => {
      const from = accMap.get(tr.fromAccountId) ?? 'Account';
      const to = accMap.get(tr.toAccountId) ?? 'Account';
      rows.push(
        [
          esc(cur),
          esc('Self Transfer'),
          esc(`${from} -> ${to}`),
          esc('Transfer'),
          esc(tr.date),
          esc(tr.amount),
          esc(tr.note ?? '')
        ].join(',')
      );
    });
    ws.loans.forEach((l) => {
      rows.push([esc(cur), esc('Loan'), esc(l.name), esc(l.category), esc(`Due ${l.dueDay}`), esc(l.balance), esc(l.lender)].join(','));
    });
    ws.cards.forEach((c) => {
      rows.push([esc(cur), esc('Credit Card'), esc(c.name), esc('Card'), esc(`Due ${c.dueDay}`), esc(c.balance), esc(`Limit ${c.limit}`)].join(','));
    });
    (ws.recurringBills ?? []).forEach((b) => {
      rows.push([esc(cur), esc('Recurring Bill'), esc(b.title), esc(b.category), esc(`Due ${b.dueDay}`), esc(b.amount), esc('')].join(','));
    });
    ws.goals.forEach((g) => {
      rows.push([esc(cur), esc('Goal'), esc(g.name), esc(g.category), esc(g.targetDate), esc(g.savedAmount), esc(`Target ${g.targetAmount}`)].join(','));
    });
  });

  return rows.join('\n');
}

export const BackupScreen: React.FC<{
  state: AppState;
  currency: CurrencyCode;
  onBackupDownloaded: () => void;
  onRestoreState: (next: AppState) => void;
  onLoadSampleData: () => void;
  onClearCurrentWorkspace: () => void;
  onUpdateNotificationSettings: (enabled: boolean, dailyCheckins: boolean, hour: number) => void;
  onToggleAppLock: () => void;
  onLockNow: () => void;
  onNotify: (msg: string) => void;
}> = ({
  state,
  currency,
  onBackupDownloaded,
  onRestoreState,
  onLoadSampleData,
  onClearCurrentWorkspace,
  onUpdateNotificationSettings,
  onToggleAppLock,
  onLockNow,
  onNotify
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const upcomingReminders = buildDueReminders(state);

  const handleDownload = async () => {
    const json = exportBackupJson(state);
    const fileName = `plan-my-money-backup-${new Date().toISOString().slice(0, 10)}.json`;

    if (Capacitor.isNativePlatform()) {
      let savedInDocs = false;
      try {
        await Filesystem.writeFile({
          path: `PlanMyMoney/${fileName}`,
          data: json,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
          recursive: true
        });
        savedInDocs = true;
      } catch {
        // Fallback to cache + share sheet if Documents isn't writable on older Android
      }

      try {
        const cached = await Filesystem.writeFile({
          path: fileName,
          data: json,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        });
        onBackupDownloaded();
        await Share.share({
          title: 'Plan My Money Backup',
          files: [cached.uri],
          dialogTitle: 'Save or share your backup JSON'
        });
        onNotify(savedInDocs ? `Saved to Documents/PlanMyMoney & shared` : 'Backup file ready to save');
        return;
      } catch {
        // Share sheet cancelled or failed; check if Documents succeeded
        if (savedInDocs) {
          onBackupDownloaded();
          onNotify(`Saved to Documents/PlanMyMoney/${fileName}`);
          return;
        }
        onNotify('Could not export file—try Copy JSON below');
        return;
      }
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onBackupDownloaded();
    onNotify('Backup downloaded (includes INR + BHD)');
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportBackupJson(state));
      onBackupDownloaded();
      onNotify('Backup JSON copied to clipboard');
    } catch {
      onNotify('Clipboard unavailable—use Download backup');
    }
  };

  const handleSummaryAction = async () => {
    if (!Capacitor.isNativePlatform()) {
      window.print();
      return;
    }
    try {
      const text = buildReadableSummary(state);
      const fileName = `plan-my-money-summary-${new Date().toISOString().slice(0, 10)}.txt`;
      const cached = await Filesystem.writeFile({
        path: fileName,
        data: text,
        directory: Directory.Cache,
        encoding: Encoding.UTF8
      });
      await Share.share({
        title: 'Plan My Money Summary',
        text,
        files: [cached.uri],
        dialogTitle: 'Share or save summary'
      });
    } catch {
      onNotify('Could not export summary');
    }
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

  const handlePasteRestore = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseBackupJson(pasteText.trim());
    if (!parsed) {
      onNotify('Invalid JSON backup text');
      return;
    }
    onRestoreState(parsed);
    setPasteOpen(false);
    setPasteText('');
    onNotify('Backup restored cleanly');
  };

  const handleTestNotification = async () => {
    const res = await sendTestNotification();
    onNotify(res.message);
  };

  const handleExportCsv = async () => {
    const csv = buildCsvExport(state);
    const fileName = `plan-my-money-${new Date().toISOString().slice(0, 10)}.csv`;

    if (Capacitor.isNativePlatform()) {
      try {
        const cached = await Filesystem.writeFile({
          path: fileName,
          data: csv,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        });
        await Share.share({
          title: 'Plan My Money CSV',
          files: [cached.uri],
          dialogTitle: 'Open in Excel / Sheets or save CSV'
        });
        onNotify('CSV exported');
        return;
      } catch {
        onNotify('Could not export CSV');
        return;
      }
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('CSV downloaded');
  };

  const backupStale =
    !state.lastBackupAt ||
    Date.now() - new Date(state.lastBackupAt).getTime() > 7 * 24 * 60 * 60 * 1000;

  const lastBackupLabel = state.lastBackupAt
    ? new Date(state.lastBackupAt).toLocaleString()
    : 'never';

  return (
    <div className="space-y-3">
      {/* App Lock Security Card */}
      <div
        className="rounded-2xl p-4 border space-y-2.5"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Fingerprint size={17} style={{ color: 'var(--accent-bright)' }} />
            <h2 className="text-base font-extrabold">Phone lock & biometric</h2>
          </div>
          <button
            type="button"
            onClick={onToggleAppLock}
            className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition"
            style={{
              background: state.appLockEnabled ? 'var(--accent)' : 'var(--surface-2)',
              color: state.appLockEnabled ? 'var(--accent-fg)' : 'var(--muted)'
            }}
          >
            {state.appLockEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          Protect Plan My Money using the exact same lock as your phone (fingerprint, face unlock, PIN, or pattern).
        </p>
        {state.appLockEnabled && (
          <button
            type="button"
            onClick={onLockNow}
            className="py-1.5 px-3 rounded-xl text-xs font-bold border cursor-pointer"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border-strong)',
              color: 'var(--accent-bright)'
            }}
          >
            Lock app now
          </button>
        )}
      </div>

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
          No login required. Your <strong>India (INR)</strong> and <strong>Bahrain (BHD)</strong> data are saved only in this device storage. Export a backup occasionally before uninstalling or switching phones.
        </p>

        {backupStale && (
          <div
            className="rounded-xl p-2.5 border flex items-center gap-2 text-xs font-semibold"
            style={{ background: 'rgba(251, 191, 36, 0.1)', borderColor: 'rgba(251, 191, 36, 0.35)', color: 'var(--warn)' }}
          >
            <AlertTriangle size={14} className="shrink-0" />
            <span>
              {state.lastBackupAt
                ? 'Last backup was over 7 days ago—save a fresh copy!'
                : 'No backup saved yet—export a copy to stay safe.'}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleDownload()}
          className="w-full py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Download size={16} /> {Capacitor.isNativePlatform() ? 'Save / Share Backup (INR + BHD)' : 'Download backup (INR + BHD)'}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Upload size={14} /> Restore file
          </button>
          <button
            type="button"
            onClick={() => setPasteOpen(true)}
            className="py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <ClipboardPaste size={14} /> Paste JSON
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => void handleCopyJson()}
            className="py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Copy size={13} /> Copy JSON
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <FileSpreadsheet size={13} /> CSV
          </button>
          <button
            type="button"
            onClick={() => void handleSummaryAction()}
            className="py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Printer size={13} /> Summary
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json,text/plain,*/*"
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

      <ModalSheet open={pasteOpen} title="Restore from Backup JSON" onClose={() => setPasteOpen(false)}>
        <form onSubmit={handlePasteRestore} className="space-y-3">
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Paste the backup JSON text you copied earlier:
          </p>
          <textarea
            required
            rows={6}
            className={`${inputClass} text-xs font-mono`}
            style={inputStyle}
            placeholder='{"version":1,"workspaces":{...}}'
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Restore Data
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
