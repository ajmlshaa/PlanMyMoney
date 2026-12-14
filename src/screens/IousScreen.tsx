import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Check } from 'lucide-react';
import type { CurrencyCode, LentBorrowedItem, WorkspaceData } from '../types';
import { formatDateShort, formatMoney, newId, toIsoDate } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

export const IousScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onSaveIou: (item: LentBorrowedItem, syncAccountNow: boolean) => void;
  onDeleteIou: (id: string) => void;
  onToggleSettled: (id: string) => void;
  onPartialPayIou: (id: string, amount: number, accountId?: string) => void;
}> = ({ ws, currency, today, onSaveIou, onDeleteIou, onToggleSettled, onPartialPayIou }) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LentBorrowedItem | null>(null);
  const [partialIou, setPartialIou] = useState<LentBorrowedItem | null>(null);
  const [partialAmt, setPartialAmt] = useState('');
  const [partialAccId, setPartialAccId] = useState('');

  const [direction, setDirection] = useState<'lent' | 'borrowed'>('borrowed');
  const [person, setPerson] = useState('');
  const [originalAmount, setOriginalAmount] = useState('');
  const [balance, setBalance] = useState('');
  const [dueDate, setDueDate] = useState(toIsoDate(today));
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [syncAccountNow, setSyncAccountNow] = useState(true);

  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));

  const openAdd = () => {
    setEditing(null);
    setDirection('borrowed');
    setPerson('');
    setOriginalAmount('');
    setBalance('');
    setDueDate(toIsoDate(today));
    const defaultAcc = ws.accounts[0]?.id ?? '';
    setLinkedAccountId(defaultAcc);
    setSyncAccountNow(Boolean(defaultAcc));
    setOpen(true);
  };

  const openEdit = (item: LentBorrowedItem) => {
    setEditing(item);
    setDirection(item.direction);
    setPerson(item.person);
    setOriginalAmount(String(item.originalAmount));
    setBalance(String(item.balance));
    setDueDate(item.dueDate);
    setLinkedAccountId(item.linkedAccountId ?? '');
    setSyncAccountNow(Boolean(item.syncedAccountId));
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!person.trim()) return;
    const orig = Math.max(0, Number(originalAmount) || 0);
    const bal = balance === '' ? orig : Math.max(0, Number(balance) || 0);
    onSaveIou(
      {
        id: editing?.id ?? newId('iou'),
        direction,
        person: person.trim(),
        originalAmount: orig,
        balance: bal,
        createdDate: editing?.createdDate ?? toIsoDate(today),
        dueDate,
        settled: bal <= 0 ? true : editing?.settled ?? false,
        linkedAccountId: linkedAccountId || undefined,
        syncedAccountId: editing?.syncedAccountId,
        syncedDelta: editing?.syncedDelta
      },
      Boolean(linkedAccountId) && syncAccountNow
    );
    setOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">Lent & Borrowed ({currency})</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Money you lent to people, and money you borrowed from them.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer shrink-0"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Add entry
        </button>
      </div>

      {ws.ious.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center border text-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          No {currency} lent or borrowed records yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {ws.ious.map((item) => {
            const isLent = item.direction === 'lent';
            return (
              <div
                key={item.id}
                className="rounded-2xl p-3.5 border space-y-2.5"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  opacity: item.settled ? 0.65 : 1
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold">{item.person}</span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: isLent ? 'rgba(74,222,128,0.16)' : 'rgba(239,68,68,0.16)',
                          color: isLent ? 'var(--accent-bright)' : 'var(--danger)'
                        }}
                      >
                        {isLent ? 'I lent' : 'I borrowed'}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                      Added {formatDateShort(item.createdDate)} · Due {formatDateShort(item.dueDate)}
                      {item.linkedAccountId && accountMap.get(item.linkedAccountId)
                        ? ` · ${accountMap.get(item.linkedAccountId)!.name}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteIou(item.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex gap-4 text-xs">
                    <div>
                      <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Original</div>
                      <div className="font-bold tabular">{formatMoney(item.originalAmount, currency)}</div>
                    </div>
                    <div>
                      <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Balance</div>
                      <div className="font-extrabold tabular">{formatMoney(item.balance, currency)}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!item.settled && item.balance > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPartialIou(item);
                          setPartialAmt(
                            currency === 'BHD' ? item.balance.toFixed(3) : String(Math.round(item.balance))
                          );
                          setPartialAccId(item.linkedAccountId ?? ws.accounts[0]?.id ?? '');
                        }}
                        className="text-xs font-bold px-2.5 py-1.5 rounded-xl border cursor-pointer"
                        style={{
                          background: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--accent-bright)'
                        }}
                      >
                        + Partial
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleSettled(item.id)}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 cursor-pointer"
                      style={{
                        background: item.settled ? 'rgba(74,222,128,0.16)' : 'var(--accent)',
                        color: item.settled ? 'var(--accent-bright)' : 'var(--accent-fg)'
                      }}
                    >
                      {item.settled ? (
                        <>
                          <Check size={13} /> Settled
                        </>
                      ) : (
                        'Mark settled'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={open}
        title={editing ? 'Edit Entry' : `Add ${currency} Lent / Borrowed`}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <button
              type="button"
              onClick={() => setDirection('borrowed')}
              className="py-2 rounded-xl text-xs font-bold border cursor-pointer"
              style={{
                background: direction === 'borrowed' ? 'rgba(239,68,68,0.2)' : 'var(--surface-2)',
                color: direction === 'borrowed' ? 'var(--danger)' : 'var(--muted)',
                borderColor: direction === 'borrowed' ? 'var(--danger)' : 'var(--border)'
              }}
            >
              I borrowed
            </button>
            <button
              type="button"
              onClick={() => setDirection('lent')}
              className="py-2 rounded-xl text-xs font-bold border cursor-pointer"
              style={{
                background: direction === 'lent' ? 'rgba(74,222,128,0.18)' : 'var(--surface-2)',
                color: direction === 'lent' ? 'var(--accent-bright)' : 'var(--muted)',
                borderColor: direction === 'lent' ? 'var(--accent-bright)' : 'var(--border)'
              }}
            >
              I lent
            </button>
          </div>
          <Field label="Person Name">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder="e.g. Uncle or Rahul"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label={`Original Amount (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={originalAmount}
                onChange={(e) => setOriginalAmount(e.target.value)}
              />
            </Field>
            <Field label={`Remaining Balance (${currency})`}>
              <input
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                placeholder="Same as original"
                className={inputClass}
                style={inputStyle}
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
              />
            </Field>
          </div>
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
          <Field
            label={
              direction === 'lent'
                ? 'Paid From Bank Account'
                : 'Received In Bank Account'
            }
          >
            <select
              className={inputClass}
              style={inputStyle}
              value={linkedAccountId}
              onChange={(e) => {
                const nextId = e.target.value;
                setLinkedAccountId(nextId);
                if (!editing && nextId && !linkedAccountId) {
                  setSyncAccountNow(true);
                }
              }}
            >
              <option value="">Cash / Not linked (IOU only)</option>
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          </Field>
          {linkedAccountId && (
            <label className="flex items-start gap-2 text-xs mb-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={syncAccountNow}
                onChange={(e) => setSyncAccountNow(e.target.checked)}
              />
              <span>
                {(() => {
                  const origNum = Math.max(0, Number(originalAmount) || 0);
                  const balNum = balance === '' ? origNum : Math.max(0, Number(balance) || 0);
                  const amtLabel = formatMoney(
                    editing?.syncedAccountId ? origNum : balNum > 0 ? balNum : origNum,
                    currency
                  );
                  return direction === 'lent'
                    ? `Deduct ${amtLabel} from selected bank account`
                    : `Add ${amtLabel} to selected bank account`;
                })()}
              </span>
            </label>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-2 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editing ? 'Save Changes' : 'Add Entry'}
          </button>
        </form>
      </ModalSheet>

      <ModalSheet
        open={Boolean(partialIou)}
        title={
          partialIou
            ? partialIou.direction === 'lent'
              ? `Received from ${partialIou.person}`
              : `Repaid to ${partialIou.person}`
            : 'Partial Payment'
        }
        onClose={() => setPartialIou(null)}
      >
        {partialIou && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Math.max(0, Number(partialAmt) || 0);
              if (amt <= 0) return;
              onPartialPayIou(partialIou.id, amt, partialAccId || undefined);
              setPartialIou(null);
            }}
          >
            <Field label={`Amount (${currency}) · Remaining: ${formatMoney(partialIou.balance, currency)}`}>
              <input
                required
                autoFocus
                type="number"
                inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
                step={currency === 'BHD' ? '0.001' : '1'}
                min={currency === 'BHD' ? '0.001' : '1'}
                className={`${inputClass} text-lg font-extrabold tabular`}
                style={inputStyle}
                value={partialAmt}
                onChange={(e) => setPartialAmt(e.target.value)}
              />
            </Field>
            <Field
              label={
                partialIou.direction === 'lent'
                  ? 'Add to Bank Account (Optional)'
                  : 'Deduct From Bank Account (Optional)'
              }
            >
              <select
                className={inputClass}
                style={inputStyle}
                value={partialAccId}
                onChange={(e) => setPartialAccId(e.target.value)}
              >
                <option value="">Update IOU balance only</option>
                {ws.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatMoney(a.balance, currency)})
                  </option>
                ))}
              </select>
            </Field>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl font-bold text-sm mt-1 cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Save Partial Payment
            </button>
          </form>
        )}
      </ModalSheet>
    </div>
  );
};
