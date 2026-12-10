import React, { useState } from 'react';
import { Plus, Pencil, Trash2, CalendarClock } from 'lucide-react';
import type { CurrencyCode, LoanCategory, LoanItem, WorkspaceData } from '../types';
import { addMonthsLabel, formatDateShort, formatMoney, newId } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

const LOAN_CATEGORIES: LoanCategory[] = [
  'Car Loan',
  'Personal Loan',
  'Gold Loan',
  'Home Loan',
  'Appliance EMI',
  'Other'
];

export const LoansScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onSaveLoan: (loan: LoanItem) => void;
  onDeleteLoan: (id: string) => void;
}> = ({ ws, currency, today, onSaveLoan, onDeleteLoan }) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LoanItem | null>(null);

  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [category, setCategory] = useState<LoanCategory>('Personal Loan');
  const [balance, setBalance] = useState('');
  const [emi, setEmi] = useState('');
  const [interestRate, setInterestRate] = useState('10');
  const [dueDay, setDueDay] = useState('5');
  const [renewalDate, setRenewalDate] = useState('');
  const [linkedAccountId, setLinkedAccountId] = useState('');

  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));

  const openAdd = () => {
    setEditing(null);
    setName('');
    setLender('');
    setCategory('Personal Loan');
    setBalance('');
    setEmi('');
    setInterestRate('10');
    setDueDay('5');
    setRenewalDate('');
    setLinkedAccountId(ws.accounts[0]?.id ?? '');
    setOpen(true);
  };

  const openEdit = (l: LoanItem) => {
    setEditing(l);
    setName(l.name);
    setLender(l.lender);
    setCategory(l.category);
    setBalance(String(l.balance));
    setEmi(String(l.emi));
    setInterestRate(String(l.interestRate));
    setDueDay(String(l.dueDay));
    setRenewalDate(l.renewalDate ?? '');
    setLinkedAccountId(l.linkedAccountId ?? '');
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveLoan({
      id: editing?.id ?? newId('loan'),
      name: name.trim(),
      lender: lender.trim() || 'Bank',
      category,
      balance: Math.max(0, Number(balance) || 0),
      emi: Math.max(0, Number(emi) || 0),
      interestRate: Math.max(0, Number(interestRate) || 0),
      dueDay: Math.max(1, Math.min(31, Number(dueDay) || 1)),
      renewalDate: category === 'Gold Loan' && renewalDate ? renewalDate : undefined,
      linkedAccountId: linkedAccountId || undefined,
      paidPeriods: editing?.paidPeriods ?? []
    });
    setOpen(false);
  };

  const estimateMonthsLeft = (l: LoanItem) => {
    if (l.balance <= 0 || l.emi <= 0) return 0;
    const r = l.interestRate / 12 / 100;
    if (r === 0) return Math.ceil(l.balance / l.emi);
    if (l.emi <= l.balance * r) return Math.ceil(l.balance / l.emi);
    return Math.ceil(-Math.log(1 - (l.balance * r) / l.emi) / Math.log(1 + r));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">Loans & EMIs ({currency})</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Car, personal, gold loans (with renewal dates), and 0% EMIs.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Add loan
        </button>
      </div>

      {ws.loans.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center border text-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          No {currency} loans or EMIs added yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {ws.loans.map((l) => {
            const isGold = l.category === 'Gold Loan';
            const monthsLeft = estimateMonthsLeft(l);
            const acc = l.linkedAccountId ? accountMap.get(l.linkedAccountId) : undefined;

            return (
              <div
                key={l.id}
                className="rounded-2xl p-3.5 border space-y-2.5"
                style={{
                  background: 'var(--surface)',
                  borderColor: isGold ? 'rgba(251, 191, 36, 0.45)' : 'var(--border)'
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold">{l.name}</span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: isGold ? 'rgba(251,191,36,0.16)' : 'rgba(74,222,128,0.14)',
                          color: isGold ? 'var(--warn)' : 'var(--accent-bright)'
                        }}
                      >
                        {l.category}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                      {l.lender}
                      {acc ? ` · Pay from ${acc.name}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(l)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLoan(l.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Balance</div>
                    <div className="font-extrabold tabular">{formatMoney(l.balance, currency)}</div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>EMI</div>
                    <div className="font-bold tabular">{formatMoney(l.emi, currency)}</div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Interest</div>
                    <div className="font-bold tabular">{l.interestRate}%</div>
                  </div>
                </div>

                <div
                  className="pt-2 border-t flex items-center justify-between text-[11px]"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span style={{ color: 'var(--muted)' }}>Due on {l.dueDay}</span>
                  {isGold && l.renewalDate ? (
                    <span className="font-bold flex items-center gap-1" style={{ color: 'var(--warn)' }}>
                      <CalendarClock size={12} /> Renew / close by {formatDateShort(l.renewalDate)}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--muted)' }}>
                      About {monthsLeft} EMIs left · Ends {addMonthsLabel(today, monthsLeft)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={open}
        title={editing ? 'Edit Loan / EMI' : `Add ${currency} Loan / EMI`}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <Field label="Loan / EMI Name">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder="e.g. Car Loan or iPhone EMI"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Category">
              <select
                className={inputClass}
                style={inputStyle}
                value={category}
                onChange={(e) => setCategory(e.target.value as LoanCategory)}
              >
                {LOAN_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Lender">
              <input
                className={inputClass}
                style={inputStyle}
                placeholder="e.g. HDFC / Muthoot"
                value={lender}
                onChange={(e) => setLender(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label={`Balance (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
              />
            </Field>
            <Field label={`Monthly EMI (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={emi}
                onChange={(e) => setEmi(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Interest Rate (% p.a.)">
              <input
                type="number"
                step="0.1"
                min="0"
                className={inputClass}
                style={inputStyle}
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
              />
            </Field>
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
          </div>
          {category === 'Gold Loan' && (
            <Field label="Gold Loan Renewal / Close Date">
              <input
                type="date"
                className={inputClass}
                style={inputStyle}
                value={renewalDate}
                onChange={(e) => setRenewalDate(e.target.value)}
              />
            </Field>
          )}
          <Field label="Pay From Bank Account (Optional)">
            <select
              className={inputClass}
              style={inputStyle}
              value={linkedAccountId}
              onChange={(e) => setLinkedAccountId(e.target.value)}
            >
              <option value="">Not linked</option>
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          </Field>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-2 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editing ? 'Save Changes' : 'Add Loan / EMI'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
