import React, { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import type { ChittyItem, CurrencyCode, WorkspaceData } from '../types';
import { formatMoney, newId } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

export const ChittyScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  onSaveChitty: (chitty: ChittyItem) => void;
  onDeleteChitty: (id: string) => void;
}> = ({ ws, currency, onSaveChitty, onDeleteChitty }) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ChittyItem | null>(null);

  const [name, setName] = useState('');
  const [provider, setProvider] = useState('');
  const [installment, setInstallment] = useState('');
  const [totalMonths, setTotalMonths] = useState('40');
  const [paidMonths, setPaidMonths] = useState('0');
  const [prizeAmount, setPrizeAmount] = useState('');
  const [dueDay, setDueDay] = useState('10');
  const [linkedAccountId, setLinkedAccountId] = useState('');

  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));

  const openAdd = () => {
    setEditing(null);
    setName('');
    setProvider(currency === 'BHD' ? 'Committee' : 'KSFE');
    setInstallment('');
    setTotalMonths(currency === 'BHD' ? '20' : '40');
    setPaidMonths('0');
    setPrizeAmount('');
    setDueDay('10');
    setLinkedAccountId(ws.accounts[0]?.id ?? '');
    setOpen(true);
  };

  const openEdit = (ch: ChittyItem) => {
    setEditing(ch);
    setName(ch.name);
    setProvider(ch.provider);
    setInstallment(String(ch.installment));
    setTotalMonths(String(ch.totalMonths));
    setPaidMonths(String(ch.paidMonths));
    setPrizeAmount(String(ch.prizeAmount));
    setDueDay(String(ch.dueDay));
    setLinkedAccountId(ch.linkedAccountId ?? '');
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const tot = Math.max(1, Number(totalMonths) || 1);
    const paid = Math.max(0, Math.min(tot, Number(paidMonths) || 0));
    onSaveChitty({
      id: editing?.id ?? newId('chit'),
      name: name.trim(),
      provider: provider.trim() || 'Chitty',
      installment: Math.max(0, Number(installment) || 0),
      totalMonths: tot,
      paidMonths: paid,
      prizeAmount: Math.max(0, Number(prizeAmount) || 0),
      dueDay: Math.max(1, Math.min(31, Number(dueDay) || 10)),
      linkedAccountId: linkedAccountId || undefined,
      paidPeriods: editing?.paidPeriods ?? []
    });
    setOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">
            {currency === 'BHD' ? 'Jamia & Chitty' : 'Chitty & Kuri'}
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {currency === 'BHD'
              ? 'Group savings committees: monthly contribution, months paid and pool amount.'
              : 'KSFE, private chitty and kuri: monthly installments, months paid and prize amount.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer shrink-0"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Add chitty
        </button>
      </div>

      {ws.chitties.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center border text-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          No {currency} chitty or committee entries yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {ws.chitties.map((ch) => {
            const stillToPay = Math.max(0, (ch.totalMonths - ch.paidMonths) * ch.installment);
            const pct = ch.totalMonths > 0 ? Math.round((ch.paidMonths / ch.totalMonths) * 100) : 0;
            const acc = ch.linkedAccountId ? accountMap.get(ch.linkedAccountId) : undefined;

            return (
              <div
                key={ch.id}
                className="rounded-2xl p-3.5 border space-y-2.5"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">{ch.name}</div>
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {ch.provider} · Prize {formatMoney(ch.prizeAmount, currency)}
                      {acc ? ` · ${acc.name}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(ch)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteChitty(ch.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Installment</div>
                    <div className="font-bold tabular">{formatMoney(ch.installment, currency)}</div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Still to pay</div>
                    <div className="font-extrabold tabular">{formatMoney(stillToPay, currency)}</div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Due date</div>
                    <div className="font-bold">Due on {ch.dueDay}</div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-bold" style={{ color: 'var(--accent-bright)' }}>
                      {ch.paidMonths} of {ch.totalMonths} paid
                    </span>
                    <span style={{ color: 'var(--muted)' }}>{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: 'var(--accent-bright)' }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={open}
        title={editing ? 'Edit Chitty / Committee' : 'Add Chitty / Committee'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <Field label="Title">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder={currency === 'BHD' ? 'e.g. Office Jamia' : 'e.g. KSFE 2 lakh chitty'}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Provider / Organizer">
              <input
                className={inputClass}
                style={inputStyle}
                placeholder="KSFE / Group"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
              />
            </Field>
            <Field label={`Prize / Pool (${currency})`}>
              <input
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={prizeAmount}
                onChange={(e) => setPrizeAmount(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Field label={`Installment (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={installment}
                onChange={(e) => setInstallment(e.target.value)}
              />
            </Field>
            <Field label="Total Mos">
              <input
                required
                type="number"
                min="1"
                className={inputClass}
                style={inputStyle}
                value={totalMonths}
                onChange={(e) => setTotalMonths(e.target.value)}
              />
            </Field>
            <Field label="Paid Mos">
              <input
                required
                type="number"
                min="0"
                className={inputClass}
                style={inputStyle}
                value={paidMonths}
                onChange={(e) => setPaidMonths(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Due Day (1–31)">
              <input
                type="number"
                min="1"
                max="31"
                className={inputClass}
                style={inputStyle}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
              />
            </Field>
            <Field label="Pay From Account">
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
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-2 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editing ? 'Save Changes' : 'Add Chitty'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
