import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, SlidersHorizontal, Search } from 'lucide-react';
import type { CurrencyCode, ExpenseCategory, TransactionItem, WorkspaceData } from '../types';
import { computeMonthlyCashflow } from '../utils/calculations';
import { formatDateShort, formatMoney, parseIsoDate, toIsoDate } from '../utils/format';
import { CATEGORY_META, QuickEntryModal, getCategoryEmoji } from '../components/QuickEntryModal';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

export const SpendsScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onSaveTransaction: (tx: TransactionItem) => void;
  onDeleteTransaction: (id: string) => void;
  onUpdateBudgetSettings: (
    monthlyIncome: number,
    categoryBudgets: Partial<Record<ExpenseCategory, number>>
  ) => void;
}> = ({
  ws,
  currency,
  today,
  onSaveTransaction,
  onDeleteTransaction,
  onUpdateBudgetSettings
}) => {
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [filter, setFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [initCat, setInitCat] = useState<ExpenseCategory>('Tea & Coffee');
  const [editing, setEditing] = useState<TransactionItem | null>(null);

  const [budgetOpen, setBudgetOpen] = useState(false);
  const [incomeDraft, setIncomeDraft] = useState(String(ws.monthlyIncome || 0));
  const [budgetsDraft, setBudgetsDraft] = useState<Partial<Record<ExpenseCategory, number>>>(
    ws.categoryBudgets ?? {}
  );

  const year = cursor.getFullYear();
  const monthIndex = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));
  const cardMap = new Map(ws.cards.map((c) => [c.id, c]));

  const todayIso = toIsoDate(today);
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  const yesterdayIso = toIsoDate(yest);

  const cashflow = computeMonthlyCashflow(ws, today);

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
  const catBudgets = ws.categoryBudgets ?? {};
  const activeCatSet = new Set<ExpenseCategory>([
    ...catTotals.keys(),
    ...(Object.keys(catBudgets).filter((k) => (catBudgets[k as ExpenseCategory] ?? 0) > 0) as ExpenseCategory[])
  ]);
  const sortedCats = Array.from(activeCatSet)
    .map((cat) => [cat, catTotals.get(cat) ?? 0] as [ExpenseCategory, number])
    .sort((a, b) => b[1] - a[1]);

  const query = search.trim().toLowerCase();
  const filteredTx = monthlyTx.filter((t) => {
    if (filter !== 'all' && t.type !== filter) return false;
    if (!query) return true;
    return (
      t.title.toLowerCase().includes(query) ||
      t.category.toLowerCase().includes(query) ||
      (t.notes?.toLowerCase().includes(query) ?? false)
    );
  });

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

  const openBudgetModal = () => {
    setIncomeDraft(String(ws.monthlyIncome || 0));
    setBudgetsDraft({ ...(ws.categoryBudgets ?? {}) });
    setBudgetOpen(true);
  };

  const handleSaveBudgets = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateBudgetSettings(Math.max(0, Number(incomeDraft) || 0), budgetsDraft);
    setBudgetOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">Daily Spends & Budgets ({currency})</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Tea, food, entertainment & monthly spending limits.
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

      {/* Monthly Cashflow & Free Cash Banner */}
      <div
        className="rounded-2xl p-3.5 border space-y-2"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">Monthly Income & Free Cash</span>
          <button
            type="button"
            onClick={openBudgetModal}
            className="text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            style={{ color: 'var(--accent-bright)' }}
          >
            <SlidersHorizontal size={12} /> Set Income & Budgets
          </button>
        </div>

        {cashflow.monthlyIncome <= 0 ? (
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            Set your monthly income & category budgets to see free cash left after EMIs, bills, and goals.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-xs pt-1">
            <div>
              <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Income</div>
              <div className="font-bold tabular">{formatMoney(cashflow.monthlyIncome, currency)}</div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--muted)' }}>EMIs+Bills+Goals</div>
              <div className="font-bold tabular">
                {formatMoney(cashflow.fixedCommitments + cashflow.goalBudget, currency)}
              </div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Free Cash Left</div>
              <div
                className="font-extrabold tabular"
                style={{ color: cashflow.freeCashLeft >= 0 ? 'var(--accent-bright)' : 'var(--danger)' }}
              >
                {formatMoney(cashflow.freeCashLeft, currency)}
              </div>
            </div>
          </div>
        )}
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

      {/* Category Breakdown & Budget Limits */}
      {sortedCats.length > 0 && (
        <div
          className="rounded-2xl p-3.5 border space-y-2.5"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Category Breakdown & Limits</span>
            <button
              type="button"
              onClick={openBudgetModal}
              className="text-[11px] font-semibold cursor-pointer"
              style={{ color: 'var(--accent-bright)' }}
            >
              Edit limits
            </button>
          </div>
          <div className="space-y-2">
            {sortedCats.map(([cat, amt]) => {
              const limit = catBudgets[cat] ?? 0;
              const pct =
                limit > 0
                  ? Math.min(100, Math.round((amt / limit) * 100))
                  : totalSpent > 0
                  ? Math.round((amt / totalSpent) * 100)
                  : 0;
              const barColor =
                limit > 0 && amt >= limit
                  ? '#F87171'
                  : limit > 0 && amt >= limit * 0.8
                  ? '#FBBF24'
                  : '#4ADE80';

              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>
                      {getCategoryEmoji(cat)} {cat}
                    </span>
                    <strong className="tabular" style={{ color: limit > 0 && amt >= limit ? 'var(--danger)' : 'var(--text)' }}>
                      {formatMoney(amt, currency)}
                      {limit > 0 ? ` / ${formatMoney(limit, currency)}` : ` (${pct}%)`}
                    </strong>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter, Search & Grouped Entries */}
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

        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input
            type="text"
            placeholder="Search tea, food, place..."
            className="w-full rounded-xl pl-8 pr-3 py-1.5 text-xs border outline-none"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {filteredTx.length === 0 ? (
          <div className="text-xs py-4 text-center" style={{ color: 'var(--muted)' }}>
            No matching entries for {monthLabel}.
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

      {/* Income & Category Budgets Modal */}
      <ModalSheet open={budgetOpen} title={`Monthly Income & Limits (${currency})`} onClose={() => setBudgetOpen(false)}>
        <form onSubmit={handleSaveBudgets} className="space-y-3">
          <Field label={`Monthly Salary / Income (${currency})`}>
            <input
              type="number"
              inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
              min="0"
              step={currency === 'BHD' ? '0.001' : '1'}
              className={`${inputClass} tabular font-bold`}
              style={inputStyle}
              value={incomeDraft}
              onChange={(e) => setIncomeDraft(e.target.value)}
            />
          </Field>

          <div className="text-xs font-bold pt-1" style={{ color: 'var(--muted)' }}>
            Monthly Category Caps (0 = no cap)
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CATEGORY_META.filter((c) => c.id !== 'Salary & Income').map((c) => (
              <Field key={c.id} label={`${c.emoji} ${c.short}`}>
                <input
                  type="number"
                  inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
                  min="0"
                  step={currency === 'BHD' ? '0.001' : '1'}
                  className={`${inputClass} tabular text-xs`}
                  style={inputStyle}
                  value={budgetsDraft[c.id] ?? ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setBudgetsDraft((prev) => ({ ...prev, [c.id]: val }));
                  }}
                />
              </Field>
            ))}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Save Income & Budgets
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
