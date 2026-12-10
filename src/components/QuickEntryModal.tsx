import React, { useEffect, useState } from 'react';
import type { BankAccount, CurrencyCode, ExpenseCategory, TransactionItem } from '../types';
import { formatMoney, newId, toIsoDate } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from './ModalSheet';

export const CATEGORY_META: { id: ExpenseCategory; emoji: string; short: string }[] = [
  { id: 'Tea & Coffee', emoji: '☕', short: 'Tea' },
  { id: 'Food & Dining', emoji: '🍽️', short: 'Food' },
  { id: 'Entertainment', emoji: '🎬', short: 'Fun' },
  { id: 'Groceries', emoji: '🛒', short: 'Groceries' },
  { id: 'Fuel & Transport', emoji: '⛽', short: 'Fuel' },
  { id: 'Shopping', emoji: '🛍️', short: 'Shopping' },
  { id: 'Bills & Recharge', emoji: '📱', short: 'Bills' },
  { id: 'Health', emoji: '💊', short: 'Health' },
  { id: 'Salary & Income', emoji: '💰', short: 'Income' },
  { id: 'Other', emoji: '📦', short: 'Other' }
];

export function getCategoryEmoji(cat: ExpenseCategory): string {
  return CATEGORY_META.find((c) => c.id === cat)?.emoji ?? '📦';
}

export const QuickEntryModal: React.FC<{
  open: boolean;
  currency: CurrencyCode;
  accounts: BankAccount[];
  today: Date;
  initialCategory?: ExpenseCategory;
  editing?: TransactionItem | null;
  onClose: () => void;
  onSave: (tx: TransactionItem) => void;
}> = ({
  open,
  currency,
  accounts,
  today,
  initialCategory = 'Tea & Coffee',
  editing = null,
  onClose,
  onSave
}) => {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState<ExpenseCategory>(initialCategory);
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(toIsoDate(today));
  const [accountId, setAccountId] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setCategory(editing.category);
      setAmount(String(editing.amount));
      setTitle(editing.title);
      setDate(editing.date);
      setAccountId(editing.accountId ?? '');
    } else {
      const isIncomeInit = initialCategory === 'Salary & Income';
      setType(isIncomeInit ? 'income' : 'expense');
      setCategory(initialCategory);
      setAmount('');
      setTitle('');
      setDate(toIsoDate(today));
      setAccountId(accounts[0]?.id ?? '');
    }
  }, [open, editing, initialCategory, accounts, today]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(0, Number(amount) || 0);
    if (num <= 0) return;

    onSave({
      id: editing?.id ?? newId('tx'),
      type,
      category,
      title: title.trim() || category,
      amount: num,
      date,
      accountId: accountId || undefined
    });
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      title={editing ? `Edit ${currency} Entry` : `Quick ${currency} Entry`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            type="button"
            onClick={() => setType('expense')}
            className="py-2 rounded-xl text-xs font-bold border cursor-pointer"
            style={{
              background: type === 'expense' ? 'rgba(239,68,68,0.18)' : 'var(--surface-2)',
              color: type === 'expense' ? 'var(--danger)' : 'var(--muted)',
              borderColor: type === 'expense' ? 'var(--danger)' : 'var(--border)'
            }}
          >
            Expense (Out)
          </button>
          <button
            type="button"
            onClick={() => {
              setType('income');
              if (category === 'Tea & Coffee') setCategory('Salary & Income');
            }}
            className="py-2 rounded-xl text-xs font-bold border cursor-pointer"
            style={{
              background: type === 'income' ? 'rgba(74,222,128,0.18)' : 'var(--surface-2)',
              color: type === 'income' ? 'var(--accent-bright)' : 'var(--muted)',
              borderColor: type === 'income' ? 'var(--accent-bright)' : 'var(--border)'
            }}
          >
            Income (In)
          </button>
        </div>

        <Field label={`Amount (${currency})`}>
          <input
            required
            autoFocus
            type="number"
            step={currency === 'BHD' ? '0.001' : '1'}
            min="0.001"
            placeholder={currency === 'BHD' ? '0.500' : '50'}
            className={`${inputClass} text-lg font-extrabold tabular`}
            style={inputStyle}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>

        <Field label="Category">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_META.map((c) => {
              const selected = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    if (c.id === 'Salary & Income') setType('income');
                  }}
                  className="px-2.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition"
                  style={{
                    background: selected ? 'var(--accent)' : 'var(--surface-2)',
                    color: selected ? 'var(--accent-fg)' : 'var(--text)',
                    borderColor: selected ? 'transparent' : 'var(--border)'
                  }}
                >
                  {c.emoji} {c.short}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Note / Item (Optional)">
          <input
            className={inputClass}
            style={inputStyle}
            placeholder={`e.g. ${category === 'Tea & Coffee' ? 'Evening Chai' : category}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Date">
            <input
              required
              type="date"
              className={inputClass}
              style={inputStyle}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Bank / Cash">
            <select
              className={inputClass}
              style={inputStyle}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              <option value="">Cash (No bank change)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          </Field>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded-xl font-bold text-sm mt-1 cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          {editing ? 'Save Changes' : type === 'expense' ? 'Save Expense' : 'Save Income'}
        </button>
      </form>
    </ModalSheet>
  );
};
