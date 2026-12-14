import React from 'react';
import { X } from 'lucide-react';

export const ModalSheet: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;

  const handleFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
      window.setTimeout(() => {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 250);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl p-4 max-h-[92%] overflow-y-auto overscroll-contain"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border-strong)',
          color: 'var(--text)'
        }}
        onClick={(e) => e.stopPropagation()}
        onFocusCapture={handleFocusCapture}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
            style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
          >
            <X size={15} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const Field: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <label className="block mb-3">
    <span className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--muted)' }}>
      {label}
    </span>
    {children}
  </label>
);

export const inputClass =
  'w-full rounded-xl px-3 py-2 text-sm outline-none transition border focus:border-emerald-400';

export const inputStyle: React.CSSProperties = {
  background: 'var(--surface-2)',
  borderColor: 'var(--border)',
  color: 'var(--text)'
};
