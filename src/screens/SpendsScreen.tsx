import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2 } from 'lucide-react';
import type { CurrencyCode, ExpenseCategory, TransactionItem, WorkspaceData } from '../types';
import { formatDateShort, formatMoney, parseIsoDate, toIsoDate } from '../utils/format';
import { QuickEntryModal, getCategoryEmoji } from '../components/QuickEntryModal';

export const SpendsScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onSaveTransaction: (tx: TransactionItem) => void;
  onDeleteTransaction: (id: string) => void;
}> = ({ ws, currency, today, onSaveTransaction, onDeleteTransaction }) => {
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [filter, setFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [initCat, setInitCat] = useState<ExpenseCategory>('Tea & Coffee');
  const [editing, setEditing] = useState<TransactionItem | null>(null);

  const year = cursor.getFullYear();
  const monthIndex = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));
  const cardMap = new Map(ws.cards.map((c) => [c.id, c]));

  const todayIso = toIsoDate(today);
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  const yesterdayIso = toIsoDate(yest);

  const monthlyTx = ws.transactions
    .filter((tx) => {
      const d = parseIsoDate(tx.date);
      return d && d.getFullYear() === year && d.getMonth() === monthIndex;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const todaySpent = ws.transactions
    .filter((t) => t.type === 'expense' && t.date === todayIso)
    .reduce((s, t) => s + t.amount, 0);
  const totalSpent = monthlyTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const totalIncome = monthlyTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  const catTotals = new Map<ExpenseCategory, number>();
  for (const tx of monthlyTx) {
    if (tx.type !== 'expense') continue;
    catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + tx.amount);
  }
  const sortedCats = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1]);

  const filteredTx = monthlyTx.filter((t) => (filter === 'all' ? true : t.type === filter));

  // Group by date
  const grouped = new Map<string, TransactionItem[]>();
  for (const tx of filteredTx) {
    const arr = grouped.get(tx.date) ?? [];
    arr.push(tx);
    grouped.set(tx.date, arr);
  }

  const formatGroupDate = (iso: string) => {
    if (iso === todayIso) return 'Today';
    if (iso === yesterdayIso) return 'Yesterday';
    return formatDateShort(iso);
  };

  const getPaymentSourceLabel = (tx: TransactionItem) => {
    if (tx.cardId) return cardMap.get(tx.cardId)?.name ?? 'Credit Card';
    if (tx.accountId) return accountMap.get(tx.accountId)?.name ?? 'Bank';
    return 'Cash';
  };

  const openQuick = (cat: ExpenseCategory) => {
    setEditing(null);
    setInitCat(cat);
    setModalOpen(true);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">Daily Spends ({currency})</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Tea, food, entertainment & small cash/card entries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuick('Tea & Coffee')}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Log entry
        </button>
      </div>

      {/* Month Switcher & Summary */}
      <div
        className="rounded-2xl p-3.5 border space-y-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, monthIndex - 1, 1))}
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
            style={{ background: 'var(--surface-2)' }}
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-extrabold">{monthLabel}</span>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, monthIndex + 1, 1))}
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
            style={{ background: 'var(--surface-2)' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="text-[10px] uppercase font-semibold" style={{ color: 'var(--muted)' }}>
              Today
            </div>
            <div className="text-sm font-extrabold tabular" style={{ color: 'var(--warn)' }}>
              {formatMoney(todaySpent, currency)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold" style={{ color: 'var(--muted)' }}>
              Month Spent
            </div>
            <div className="text-sm font-extrabold tabular" style={{ color: 'var(--danger)' }}>
              {formatMoney(totalSpent, currency)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold" style={{ color: 'var(--muted)' }}>
              Month Income
            </div>
            <div className="text-sm font-extrabold tabular" style={{ color: 'var(--accent-bright)' }}>
              {formatMoney(totalIncome, currency)}
            </div>
          </div>
        </div>
      </div>

      {/* Quick 1-Tap Category Shortcuts */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { cat: 'Tea & Coffee' as ExpenseCategory, label: '☕ + Tea' },
          { cat: 'Food & Dining' as ExpenseCategory, label: '🍽️ + Food' },
          { cat: 'Entertainment' as ExpenseCategory, label: '🎬 + Fun' },
          { cat: 'Fuel & Transport' as ExpenseCategory, label: '⛽ + Fuel' },
          { cat: 'Groceries' as ExpenseCategory, label: '🛒 + Groceries' },
          { cat: 'Salary & Income' as ExpenseCategory, label: '💰 + Income' }
        ].map((item) => (
          <button
            key={item.cat}
            type="button"
            onClick={() => openQuick(item.cat)}
            className="px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text)'
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Category Breakdown */}
      {sortedCats.length > 0 && (
        <div
          className="rounded-2xl p-3.5 border space-y-2"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs font-bold">Where small spends went</div>
          <div className="space-y-2">
            {sortedCats.slice(0, 5).map(([cat, amt]) => {
              const pct = totalSpent > 0 ? Math.round((amt / totalSpent) * 100) : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>
                      {getCategoryEmoji(cat)} {cat}
                    </span>
                    <strong className="tabular">
                      {formatMoney(amt, currency)} ({pct}%)
                    </strong>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: 'var(--accent-bright)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter & Grouped Entries List */}
      <div
        className="rounded-2xl p-3.5 border space-y-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold">Entries ({filteredTx.length})</span>
          <div className="flex gap-1">
            {(['all', 'expense', 'income'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold capitalize cursor-pointer"
                style={{
                  background: filter === f ? 'var(--accent)' : 'var(--surface-2)',
                  color: filter === f ? 'var(--accent-fg)' : 'var(--muted)'
                }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <div className="text-xs py-4 text-center" style={{ color: 'var(--muted)' }}>
            No entries for {monthLabel}. Tap any quick pill above to log!
          </div>
        ) : (
          <div className="space-y-3">
            {Array.from(grouped.entries()).map(([dateIso, items]) => {
              const dayOut = items
                .filter((x) => x.type === 'expense')
                .reduce((s, x) => s + x.amount, 0);

              return (
                <div key={dateIso} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold px-0.5" style={{ color: 'var(--muted)' }}>
                    <span>{formatGroupDate(dateIso)}</span>
                    {dayOut > 0 && <span className="tabular">-{formatMoney(dayOut, currency)}</span>}
                  </div>
                  {items.map((tx) => {
                    const isExp = tx.type === 'expense';
                    return (
                      <div
                        key={tx.id}
                        className="rounded-xl p-2.5 border flex items-center justify-between gap-2"
                        style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0"
                            style={{ background: 'var(--surface)' }}
                          >
                            {getCategoryEmoji(tx.category)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{tx.title}</div>
                            <div className="text-[10.5px] truncate" style={{ color: 'var(--muted)' }}>
                              {getPaymentSourceLabel(tx)}
                              {tx.notes ? ` · ${tx.notes}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="text-xs font-extrabold tabular"
                            style={{ color: isExp ? 'var(--danger)' : 'var(--accent-bright)' }}
                          >
                            {isExp ? '-' : '+'}
                            {formatMoney(tx.amount, currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(tx);
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ background: 'var(--surface)', color: 'var(--muted)' }}
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ background: 'var(--surface)', color: 'var(--danger)' }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <QuickEntryModal
        open={modalOpen}
        currency={currency}
        accounts={ws.accounts}
        cards={ws.cards}
        today={today}
        initialCategory={initCat}
        editing={editing}
        onClose={() => setModalOpen(false)}
        onSave={onSaveTransaction}
      />
    </div>
  );
};
