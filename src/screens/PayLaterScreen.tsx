import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Check } from 'lucide-react';
import type { CurrencyCode, PayLaterItem, WorkspaceData } from '../types';
import { formatDateShort, formatMoney, newId, toIsoDate } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

export const PayLaterScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onSavePayLater: (item: PayLaterItem) => void;
  onDeletePayLater: (id: string) => void;
  onTogglePaid: (id: string) => void;
}> = ({ ws, currency, today, onSavePayLater, onDeletePayLater, onTogglePaid }) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PayLaterItem | null>(null);

  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(toIsoDate(today));
  const [urgent, setUrgent] = useState(false);
  const [linkedAccountId, setLinkedAccountId] = useState('');

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setProvider(currency === 'BHD' ? 'Tabby' : 'Amazon Pay Later');
    setAmount('');
    setDueDate(toIsoDate(today));
    setUrgent(false);
    setLinkedAccountId(ws.accounts[0]?.id ?? '');
    setOpen(true);
  };

  const openEdit = (p: PayLaterItem) => {
    setEditing(p);
    setTitle(p.title);
    setProvider(p.provider);
    setAmount(String(p.amount));
    setDueDate(p.dueDate);
    setUrgent(p.urgent);
    setLinkedAccountId(p.linkedAccountId ?? '');
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSavePayLater({
      id: editing?.id ?? newId('pl'),
      title: title.trim(),
      provider: provider.trim() || 'Pay Later',
      amount: Math.max(0, Number(amount) || 0),
      dueDate,
      urgent,
      paid: editing?.paid ?? false,
      linkedAccountId: linkedAccountId || undefined
    });
    setOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">Pay Later ({currency})</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {currency === 'BHD'
              ? 'Tabby, Tamara, BenefitPay installments and short BNPL dues.'
              : 'Amazon Pay Later, Flipkart Pay Later, Simpl, LazyPay and others.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer shrink-0"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Add due
        </button>
      </div>

      {ws.payLaters.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center border text-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          No {currency} Pay Later dues recorded.
        </div>
      ) : (
        <div className="space-y-2.5">
          {ws.payLaters.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl p-3.5 border space-y-2.5"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                opacity: p.paid ? 0.65 : 1
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold">{p.title}</span>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: 'var(--surface-2)', color: 'var(--accent-bright)' }}
                    >
                      {p.provider}
                    </span>
                    {p.urgent && !p.paid && (
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: 'rgba(239,68,68,0.16)', color: 'var(--danger)' }}
                      >
                        Urgent
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                    Due {formatDateShort(p.dueDate)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePayLater(p.id)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <span className="text-sm font-extrabold tabular">{formatMoney(p.amount, currency)}</span>
                <button
                  type="button"
                  onClick={() => onTogglePaid(p.id)}
                  className="text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 cursor-pointer"
                  style={{
                    background: p.paid ? 'rgba(74,222,128,0.16)' : 'var(--accent)',
                    color: p.paid ? 'var(--accent-bright)' : 'var(--accent-fg)'
                  }}
                >
                  {p.paid ? (
                    <>
                      <Check size={13} /> Paid
                    </>
                  ) : (
                    'Mark paid'
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalSheet
        open={open}
        title={editing ? 'Edit Pay Later Due' : 'Add Pay Later Due'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <Field label="Item / Description">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder="e.g. Headphones"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Provider">
            <input
              className={inputClass}
              style={inputStyle}
              placeholder={currency === 'BHD' ? 'Tabby / Tamara' : 'Amazon Pay Later / Simpl'}
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label={`Amount (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field label="Due Date">
              <input
                required
                type="date"
                className={inputClass}
                style={inputStyle}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Pay From Account (Optional)">
            <select
              className={inputClass}
              style={inputStyle}
              value={linkedAccountId}
              onChange={(e) => setLinkedAccountId(e.target.value)}
            >
              <option value="">Not linked</option>
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-xs font-semibold mb-3 cursor-pointer">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
            Mark as Urgent
          </label>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editing ? 'Save Changes' : 'Add Pay Later'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
