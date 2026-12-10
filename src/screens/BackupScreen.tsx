import React, { useRef } from 'react';
import { Download, Upload, Printer, Sparkles, Trash2, Lock } from 'lucide-react';
import type { AppState, CurrencyCode } from '../types';
import { exportBackupJson, parseBackupJson } from '../storage';

export const BackupScreen: React.FC<{
  state: AppState;
  currency: CurrencyCode;
  onBackupDownloaded: () => void;
  onRestoreState: (next: AppState) => void;
  onLoadSampleData: () => void;
  onClearCurrentWorkspace: () => void;
  onNotify: (msg: string) => void;
}> = ({
  state,
  currency,
  onBackupDownloaded,
  onRestoreState,
  onLoadSampleData,
  onClearCurrentWorkspace,
  onNotify
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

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

  const lastBackupLabel = state.lastBackupAt
    ? new Date(state.lastBackupAt).toLocaleString()
    : 'never';

  return (
    <div className="space-y-3">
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
          No login required. Your <strong>India (INR)</strong> and <strong>Bahrain (BHD)</strong> data are saved only in this browser on this device. Download a backup occasionally, especially before clearing browser data or switching phones.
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
