import React, { useState } from 'react';
import { Plus, Pencil, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { BankAccount, CurrencyCode, WorkspaceData } from '../types';
import { getAccountCoverage } from '../utils/calculations';
import { formatMoney, newId } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

const ACCOUNT_TYPES: BankAccount['accountType'][] = [
  'Savings',
  'Salary',
  'NRE',
  'NRO',
  'Current',
  'Wallet'
];

const COLORS = ['#4ADE80', '#38BDF8', '#FBBF24', '#A78BFA', '#FB7185'];

export const AccountsScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onSaveAccount: (acc: BankAccount) => void;
  onDeleteAccount: (id: string) => void;
}> = ({ ws, currency, today, onSaveAccount, onDeleteAccount }) => {
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountType, setAccountType] = useState<BankAccount['accountType']>('Savings');
  const [balance, setBalance] = useState('0');
  const [last4, setLast4] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  const coverages = getAccountCoverage(ws, today.getFullYear(), today.getMonth(), today);
  const totalCash = ws.accounts.reduce((s, a) => s + a.balance, 0);
  const totalLinkedDues = coverages.reduce((s, c) => s + c.dueThisMonth, 0);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setBankName('');
    setAccountType(currency === 'BHD' ? 'Salary' : 'Savings');
    setBalance('');
    setLast4('');
    setColor(COLORS[ws.accounts.length % COLORS.length]);
    setOpen(true);
  };

  const openEdit = (acc: BankAccount) => {
    setEditing(acc);
    setName(acc.name);
    setBankName(acc.bankName);
    setAccountType(acc.accountType);
    setBalance(String(acc.balance));
    setLast4(acc.last4 ?? '');
    setColor(acc.color);
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveAccount({
      id: editing?.id ?? newId('acc'),
      name: name.trim(),
      bankName: bankName.trim() || name.trim(),
      accountType,
      balance: Math.max(0, Number(balance) || 0),
      last4: last4.trim().slice(0, 4) || undefined,
      color
    });
    setOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">{currency} Bank Accounts</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Manage multiple {currency === 'BHD' ? 'Bahrain' : 'India'} accounts and check EMI coverage.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Add account
        </button>
      </div>

      {/* Summary Banner */}
      <div
        className="rounded-2xl p-3.5 border grid grid-cols-2 gap-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
            Total {currency} Cash
          </div>
          <div className="text-xl font-extrabold tabular mt-0.5" style={{ color: 'var(--accent-bright)' }}>
            {formatMoney(totalCash, currency)}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
            Linked Dues This Month
          </div>
          <div className="text-xl font-extrabold tabular mt-0.5">
            {formatMoney(totalLinkedDues, currency)}
          </div>
        </div>
      </div>

      {ws.accounts.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center border text-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          No {currency} bank accounts added yet. Tap <strong>+ Add account</strong> to start.
        </div>
      ) : (
        <div className="space-y-2.5">
          {coverages.map(({ account, dueThisMonth, remainingAfterDues, shortfall, linkedCount }) => (
            <div
              key={account.id}
              className="rounded-2xl p-3.5 border space-y-2.5"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-3 h-9 rounded-full shrink-0"
                    style={{ background: account.color }}
                  />
                  <div>
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span>{account.name}</span>
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                        style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                      >
                        {account.accountType}
                      </span>
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {account.bankName}
                      {account.last4 ? ` · •••• ${account.last4}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(account)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    title="Edit account"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAccount(account.id)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                    title="Delete account"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div
                className="grid grid-cols-3 gap-2 pt-2.5 border-t text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Balance</div>
                  <div className="font-extrabold tabular">{formatMoney(account.balance, currency)}</div>
                </div>
                <div>
                  <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                    Linked ({linkedCount})
                  </div>
                  <div className="font-bold tabular">{formatMoney(dueThisMonth, currency)}</div>
                </div>
                <div>
                  <div className="text-[10px]" style={{ color: 'var(--muted)' }}>After Dues</div>
                  {shortfall > 0 ? (
                    <div className="font-bold tabular flex items-center gap-1" style={{ color: 'var(--danger)' }}>
                      <AlertTriangle size={12} /> -{formatMoney(shortfall, currency)}
                    </div>
                  ) : (
                    <div className="font-bold tabular flex items-center gap-1" style={{ color: 'var(--accent-bright)' }}>
                      <CheckCircle2 size={12} /> {formatMoney(remainingAfterDues, currency)}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalSheet
        open={open}
        title={editing ? `Edit ${currency} Account` : `Add ${currency} Bank Account`}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <Field label="Account Nickname">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder={currency === 'BHD' ? 'e.g. NBB Salary Account' : 'e.g. HDFC Savings'}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Bank / Institution Name">
            <input
              className={inputClass}
              style={inputStyle}
              placeholder={currency === 'BHD' ? 'e.g. National Bank of Bahrain' : 'e.g. HDFC Bank'}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Account Type">
              <select
                className={inputClass}
                style={inputStyle}
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as BankAccount['accountType'])}
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Last 4 Digits (Optional)">
              <input
                maxLength={4}
                className={inputClass}
                style={inputStyle}
                placeholder="4821"
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
              />
            </Field>
          </div>
          <Field label={`Current Balance (${currency})`}>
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
          <Field label="Tag Color">
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className="w-7 h-7 rounded-full cursor-pointer border-2"
                  style={{
                    background: c,
                    borderColor: color === c ? '#FFFFFF' : 'transparent'
                  }}
                />
              ))}
            </div>
          </Field>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-2 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editing ? 'Save Changes' : 'Add Bank Account'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
