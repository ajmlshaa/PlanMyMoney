import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Check, Repeat } from 'lucide-react';
import type {
  CurrencyCode,
  PayLaterItem,
  RecurringBillCategory,
  RecurringBillItem,
  WorkspaceData
} from '../types';
import { formatDateShort, formatMoney, getMonthKey, newId, toIsoDate } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

const BILL_CATEGORIES: RecurringBillCategory[] = [
  'Rent',
  'Utilities',
  'Internet & Mobile',
  'Subscription',
  'SIP / Investment',
  'Other'
];

export const PayLaterScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onSavePayLater: (item: PayLaterItem) => void;
  onDeletePayLater: (id: string) => void;
  onTogglePaid: (id: string) => void;
  onSaveBill: (bill: RecurringBillItem) => void;
  onDeleteBill: (id: string) => void;
  onToggleBillPaid: (id: string) => void;
}> = ({
  ws,
  currency,
  today,
  onSavePayLater,
  onDeletePayLater,
  onTogglePaid,
  onSaveBill,
  onDeleteBill,
  onToggleBillPaid
}) => {
  const [subTab, setSubTab] = useState<'paylater' | 'bills'>('paylater');

  // Pay Later modal
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PayLaterItem | null>(null);
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(toIsoDate(today));
  const [urgent, setUrgent] = useState(false);
  const [linkedAccountId, setLinkedAccountId] = useState('');

  // Recurring Bill modal
  const [billOpen, setBillOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBillItem | null>(null);
  const [billTitle, setBillTitle] = useState('');
  const [billCat, setBillCat] = useState<RecurringBillCategory>('Internet & Mobile');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('10');
  const [billAccountId, setBillAccountId] = useState('');

  const currentMonthKey = getMonthKey(today.getFullYear(), today.getMonth());
  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));

  const openAddPl = () => {
    setEditing(null);
    setTitle('');
    setProvider(currency === 'BHD' ? 'Tabby' : 'Amazon Pay Later');
    setAmount('');
    setDueDate(toIsoDate(today));
    setUrgent(false);
    setLinkedAccountId(ws.accounts[0]?.id ?? '');
    setOpen(true);
  };

  const openEditPl = (p: PayLaterItem) => {
    setEditing(p);
    setTitle(p.title);
    setProvider(p.provider);
    setAmount(String(p.amount));
    setDueDate(p.dueDate);
    setUrgent(p.urgent);
    setLinkedAccountId(p.linkedAccountId ?? '');
    setOpen(true);
  };

  const handleSubmitPl = (e: React.FormEvent) => {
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

  const openAddBill = () => {
    setEditingBill(null);
    setBillTitle('');
    setBillCat('Internet & Mobile');
    setBillAmount('');
    setBillDueDay('10');
    setBillAccountId(ws.accounts[0]?.id ?? '');
    setBillOpen(true);
  };

  const openEditBill = (b: RecurringBillItem) => {
    setEditingBill(b);
    setBillTitle(b.title);
    setBillCat(b.category);
    setBillAmount(String(b.amount));
    setBillDueDay(String(b.dueDay));
    setBillAccountId(b.linkedAccountId ?? '');
    setBillOpen(true);
  };

  const handleSubmitBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billTitle.trim()) return;
    onSaveBill({
      id: editingBill?.id ?? newId('bill'),
      title: billTitle.trim(),
      category: billCat,
      amount: Math.max(0, Number(billAmount) || 0),
      dueDay: Math.max(1, Math.min(31, Number(billDueDay) || 1)),
      linkedAccountId: billAccountId || undefined,
      paidPeriods: editingBill?.paidPeriods ?? []
    });
    setBillOpen(false);
  };

  const bills = ws.recurringBills ?? [];

  return (
    <div className="space-y-3">
      {/* Segmented Sub-Tab */}
      <div
        className="grid grid-cols-2 p-1 rounded-xl border text-xs font-bold"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={() => setSubTab('paylater')}
          className="py-2 rounded-lg cursor-pointer transition"
          style={{
            background: subTab === 'paylater' ? 'var(--accent)' : 'transparent',
            color: subTab === 'paylater' ? 'var(--accent-fg)' : 'var(--muted)'
          }}
        >
          Pay Later ({ws.payLaters.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bills')}
          className="py-2 rounded-lg cursor-pointer transition"
          style={{
            background: subTab === 'bills' ? 'var(--accent)' : 'transparent',
            color: subTab === 'bills' ? 'var(--accent-fg)' : 'var(--muted)'
          }}
        >
          Recurring Bills ({bills.length})
        </button>
      </div>

      {subTab === 'paylater' ? (
        <>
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
              onClick={openAddPl}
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
                        {p.linkedAccountId && accountMap.get(p.linkedAccountId)
                          ? ` · ${accountMap.get(p.linkedAccountId)!.name}`
                          : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditPl(p)}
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
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold">Recurring Bills ({currency})</h2>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Rent, Wi-Fi, utilities, Netflix, gym, SIPs & monthly subscriptions.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddBill}
              className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer shrink-0"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus size={14} /> Add bill
            </button>
          </div>

          {bills.length === 0 ? (
            <div
              className="rounded-2xl p-6 text-center border text-xs"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              No recurring {currency} bills added yet. Tap <strong>+ Add bill</strong> to track Rent, Wi-Fi, or SIPs.
            </div>
          ) : (
            <div className="space-y-2.5">
              {bills.map((b) => {
                const isPaid = b.paidPeriods.includes(currentMonthKey);
                const acc = b.linkedAccountId ? accountMap.get(b.linkedAccountId) : undefined;
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl p-3.5 border space-y-2.5"
                    style={{
                      background: 'var(--surface)',
                      borderColor: 'var(--border)',
                      opacity: isPaid ? 0.72 : 1
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Repeat size={13} style={{ color: 'var(--accent-bright)' }} />
                          <span className="text-sm font-bold">{b.title}</span>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ background: 'var(--surface-2)', color: 'var(--accent-bright)' }}
                          >
                            {b.category}
                          </span>
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                          Every month on day {b.dueDay}
                          {acc ? ` · ${acc.name}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditBill(b)}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBill(b.id)}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                      <span className="text-sm font-extrabold tabular">{formatMoney(b.amount, currency)}</span>
                      <button
                        type="button"
                        onClick={() => onToggleBillPaid(b.id)}
                        className="text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 cursor-pointer"
                        style={{
                          background: isPaid ? 'rgba(74,222,128,0.16)' : 'var(--accent)',
                          color: isPaid ? 'var(--accent-bright)' : 'var(--accent-fg)'
                        }}
                      >
                        {isPaid ? (
                          <>
                            <Check size={13} /> Paid this mo
                          </>
                        ) : (
                          'Mark paid'
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Pay Later Modal */}
      <ModalSheet
        open={open}
        title={editing ? 'Edit Pay Later Due' : 'Add Pay Later Due'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmitPl}>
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

      {/* Recurring Bill Modal */}
      <ModalSheet
        open={billOpen}
        title={editingBill ? 'Edit Recurring Bill' : `Add ${currency} Recurring Bill`}
        onClose={() => setBillOpen(false)}
      >
        <form onSubmit={handleSubmitBill}>
          <Field label="Bill / Subscription Name">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder={currency === 'BHD' ? 'e.g. Flat Rent or Batelco' : 'e.g. Fiber Wi-Fi or SIP'}
              value={billTitle}
              onChange={(e) => setBillTitle(e.target.value)}
            />
          </Field>
          <Field label="Category">
            <select
              className={inputClass}
              style={inputStyle}
              value={billCat}
              onChange={(e) => setBillCat(e.target.value as RecurringBillCategory)}
            >
              {BILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label={`Monthly Amount (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
              />
            </Field>
            <Field label="Due Day (1–31)">
              <input
                required
                type="number"
                min="1"
                max="31"
                className={inputClass}
                style={inputStyle}
                value={billDueDay}
                onChange={(e) => setBillDueDay(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Pay From Account (Optional)">
            <select
              className={inputClass}
              style={inputStyle}
              value={billAccountId}
              onChange={(e) => setBillAccountId(e.target.value)}
            >
              <option value="">Not linked</option>
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-2 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editingBill ? 'Save Changes' : 'Add Recurring Bill'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
