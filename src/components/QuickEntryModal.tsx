import React, { useEffect, useState } from 'react';
import type {
  BankAccount,
  CreditCardItem,
  CurrencyCode,
  ExpenseCategory,
  TransactionItem
} from '../types';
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
  cards: CreditCardItem[];
  today: Date;
  initialCategory?: ExpenseCategory;
  editing?: TransactionItem | null;
  onClose: () => void;
  onSave: (tx: TransactionItem) => void;
}> = ({
  open,
  currency,
  accounts,
  cards,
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
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(toIsoDate(today));
  const [paymentMethod, setPaymentMethod] = useState<'bank' | 'card' | 'cash'>('bank');
  const [accountId, setAccountId] = useState('');
  const [cardId, setCardId] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setCategory(editing.category);
      setAmount(String(editing.amount));
      setTitle(editing.title);
      setNotes(editing.notes ?? '');
      setDate(editing.date);
      const pm =
        editing.paymentMethod ??
        (editing.cardId ? 'card' : editing.accountId ? 'bank' : 'cash');
      setPaymentMethod(pm);
      setAccountId(editing.accountId ?? accounts[0]?.id ?? '');
      setCardId(editing.cardId ?? cards[0]?.id ?? '');
    } else {
      const isIncomeInit = initialCategory === 'Salary & Income';
      setType(isIncomeInit ? 'income' : 'expense');
      setCategory(initialCategory);
      setAmount('');
      setTitle('');
      setNotes('');
      setDate(toIsoDate(today));
      setPaymentMethod(accounts.length > 0 ? 'bank' : 'cash');
      setAccountId(accounts[0]?.id ?? '');
      setCardId(cards[0]?.id ?? '');
    }
  }, [open, editing, initialCategory, accounts, cards, today]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(0, Number(amount) || 0);
    if (num <= 0) return;

    const finalMethod =
      type === 'income' && paymentMethod === 'card' ? 'bank' : paymentMethod;

    onSave({
      id: editing?.id ?? newId('tx'),
      type,
      category,
      title: title.trim() || category,
      amount: num,
      date,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
      paymentMethod: finalMethod,
      accountId: finalMethod === 'bank' && accountId ? accountId : undefined,
      cardId: finalMethod === 'card' && cardId ? cardId : undefined,
      notes: notes.trim() || undefined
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
              if (paymentMethod === 'card') setPaymentMethod(accounts.length > 0 ? 'bank' : 'cash');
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
            inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
            step={currency === 'BHD' ? '0.001' : '1'}
            min={currency === 'BHD' ? '0.001' : '1'}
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
                    if (c.id === 'Salary & Income') {
                      setType('income');
                      if (paymentMethod === 'card') setPaymentMethod(accounts.length > 0 ? 'bank' : 'cash');
                    }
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

        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Item / Title (Optional)">
            <input
              className={inputClass}
              style={inputStyle}
              placeholder={category === 'Tea & Coffee' ? 'Evening Chai' : category}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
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
        </div>

        <Field label={type === 'expense' ? 'Paid Using' : 'Received Into'}>
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('bank')}
              className="py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
              style={{
                background: paymentMethod === 'bank' ? 'var(--accent)' : 'var(--surface-2)',
                color: paymentMethod === 'bank' ? 'var(--accent-fg)' : 'var(--muted)',
                borderColor: paymentMethod === 'bank' ? 'transparent' : 'var(--border)'
              }}
            >
              Bank
            </button>
            {type === 'expense' && (
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className="py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                style={{
                  background: paymentMethod === 'card' ? 'var(--accent)' : 'var(--surface-2)',
                  color: paymentMethod === 'card' ? 'var(--accent-fg)' : 'var(--muted)',
                  borderColor: paymentMethod === 'card' ? 'transparent' : 'var(--border)'
                }}
              >
                Credit Card
              </button>
            )}
            <button
              type="button"
              onClick={() => setPaymentMethod('cash')}
              className="py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
              style={{
                background: paymentMethod === 'cash' ? 'var(--accent)' : 'var(--surface-2)',
                color: paymentMethod === 'cash' ? 'var(--accent-fg)' : 'var(--muted)',
                borderColor: paymentMethod === 'cash' ? 'transparent' : 'var(--border)'
              }}
            >
              Cash
            </button>
          </div>

          {paymentMethod === 'bank' && (
            <select
              className={inputClass}
              style={inputStyle}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              <option value="">No bank selected (Cash only)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          )}

          {paymentMethod === 'card' && type === 'expense' && (
            <select
              className={inputClass}
              style={inputStyle}
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
            >
              <option value="">No card selected</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Bill {formatMoney(c.balance, currency)})
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Place / Extra Details (Optional)">
          <input
            className={inputClass}
            style={inputStyle}
            placeholder="e.g. Lulu, Cafe, Friends, UPI"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>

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
