import React, { useEffect, useState } from 'react';
import { Fingerprint, ShieldCheck } from 'lucide-react';
import { authenticateWithPhoneLock } from '../utils/biometric';

export const LockScreen: React.FC<{
  onUnlocked: () => void;
}> = ({ onUnlocked }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerAuth = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await authenticateWithPhoneLock();
    setBusy(false);
    if (res.ok) {
      onUnlocked();
    } else {
      setError(res.error ?? 'Authentication required to unlock');
    }
  };

  useEffect(() => {
    void triggerAuth();
    // Auto-trigger phone lock prompt once when lock screen mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center"
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
    >
      <div
        className="w-full max-w-sm rounded-3xl p-6 border space-y-5"
        style={{
          background: 'linear-gradient(145deg, var(--hero-from) 0%, var(--hero-to) 100%)',
          borderColor: 'var(--border-strong)',
          color: '#FFFFFF'
        }}
      >
        <div className="flex flex-col items-center gap-3">
          <img src="/icon.svg" alt="Plan My Money" className="w-16 h-16 rounded-2xl shadow-lg" />
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Plan My Money</h1>
            <p className="text-xs text-emerald-200/80 mt-0.5 flex items-center justify-center gap-1">
              <ShieldCheck size={13} /> Protected with your phone lock
            </p>
          </div>
        </div>

        {error && (
          <div
            className="rounded-xl px-3 py-2 text-xs font-medium border"
            style={{
              background: 'rgba(239, 68, 68, 0.16)',
              borderColor: 'rgba(248, 113, 113, 0.4)',
              color: '#FECACA'
            }}
          >
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void triggerAuth()}
          className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition active:scale-95 disabled:opacity-60"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Fingerprint size={18} />
          {busy ? 'Waiting for phone lock…' : 'Unlock with Fingerprint / PIN'}
        </button>
      </div>
    </div>
  );
};
