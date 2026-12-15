import React, { useState } from 'react';
import { ArrowLeftRight, ArrowRight, Building2, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp, Plus, Target } from 'lucide-react';
import type { ActiveView, CurrencyCode, ExpenseCategory, TransactionItem, WorkspaceData } from '../types';
import {
  computeWorkspaceSummary,
  getAccountCoverage,
  getMonthlyDueItems,
  simulateGoalContributions,
  simulatePayoffPlan,
  type DueEvent
} from '../utils/calculations';
import { formatMoney, parseIsoDate, toIsoDate } from '../utils/format';
import { DonutBreakdownChart, PayoffAreaChart, UtilRing } from '../components/Charts';
import { QuickEntryModal } from '../components/QuickEntryModal';

export const DashboardScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onNavigate: (view: ActiveView) => void;
  onOpenTransfer?: () => void;
  onToggleDuePaid: (event: DueEvent) => void;
  onSaveTransaction: (tx: TransactionItem) => void;
}> = ({ ws, currency, today, onNavigate, onOpenTransfer, onToggleDuePaid, onSaveTransaction }) => {
  const [showAllDues, setShowAllDues] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickCat, setQuickCat] = useState<ExpenseCategory>('Tea & Coffee');

  const todayIso = toIsoDate(today);
  const todaySmallSpent = ws.transactions
    .filter((tx) => tx.type === 'expense' && tx.date === todayIso)
    .reduce((s, tx) => s + tx.amount, 0);

  const monthlySmallSpent = ws.transactions
    .filter((tx) => {
      if (tx.type !== 'expense') return false;
      const d = parseIsoDate(tx.date);
      return d && d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth();
    })
    .reduce((s, tx) => s + tx.amount, 0);

  const openQuick = (cat: ExpenseCategory) => {
    setQuickCat(cat);
    setQuickOpen(true);
  };

  const summary = computeWorkspaceSummary(ws);
  const dues = getMonthlyDueItems(ws, today.getFullYear(), today.getMonth(), today);
  const unpaidDues = dues.filter((d) => !d.isPaid && !d.isReceivable);
  const paidDuesCount = dues.filter((d) => d.isPaid).length;
  const dueTotalThisMonth = dues.filter((d) => !d.isReceivable).reduce((s, d) => s + d.amount, 0);
  const overdueDues = unpaidDues.filter((d) => d.isOverdue);

  const sim = simulatePayoffPlan(ws, ws.payoffExtra, ws.payoffStrategy, today);
  const goalSim = simulateGoalContributions(ws, currency, today);
  const coverages = getAccountCoverage(ws, today.getFullYear(), today.getMonth(), today);
  const hasShortfall = coverages.some((c) => c.shortfall > 0);

  const visibleDues = showAllDues ? dues.filter((d) => !d.isPaid) : dues.filter((d) => !d.isPaid).slice(0, 2);
  const hiddenCount = Math.max(0, dues.filter((d) => !d.isPaid).length - 2);

  return (
    <div className="space-y-3">
      {/* Overdue / Next-Up Action Banner */}
      {dues.filter((d) => !d.isPaid).length === 0 ? (
        <div
          className="rounded-xl px-3.5 py-2.5 flex items-center justify-between border"
          style={{
            background: 'rgba(34, 197, 94, 0.1)',
            borderColor: 'rgba(74, 222, 128, 0.3)'
          }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <CheckCircle2 size={16} />
            <span>Next up · Nothing overdue or unpaid this month</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="text-[11px] font-bold text-emerald-400 cursor-pointer"
          >
            Calendar →
          </button>
        </div>
      ) : (
        <div
          className="rounded-xl p-3 border space-y-2"
          style={{
            background: overdueDues.length > 0 ? 'var(--danger-bg)' : 'var(--surface)',
            borderColor: overdueDues.length > 0 ? 'rgba(248, 113, 113, 0.35)' : 'var(--border)'
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: overdueDues.length > 0 ? 'var(--danger)' : 'var(--muted)' }}>
              {overdueDues.length > 0 ? `${overdueDues.length} Overdue · Action Needed` : 'Next Up This Month'}
            </span>
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllDues((v) => !v)}
                className="text-[11px] font-semibold flex items-center gap-0.5 cursor-pointer"
                style={{ color: 'var(--accent-bright)' }}
              >
                {showAllDues ? 'Show less' : `${hiddenCount} more`}
                {showAllDues ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            )}
          </div>
          {visibleDues.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 border"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <div className="text-xs font-bold truncate flex items-center gap-1.5">
                  <span>{ev.title}</span>
                  <span
                    className="text-[9.5px] px-1.5 py-0.5 rounded font-semibold"
                    style={{
                      background: ev.isOverdue ? 'rgba(239,68,68,0.18)' : 'rgba(74,222,128,0.14)',
                      color: ev.isOverdue ? 'var(--danger)' : 'var(--accent-bright)'
                    }}
                  >
                    {ev.isOverdue ? 'Overdue' : `Due ${ev.day}`}
                  </span>
                </div>
                <div className="text-[11px] tabular" style={{ color: 'var(--muted)' }}>
                  {ev.isReceivable ? '+' : ''}
                  {formatMoney(ev.amount, currency)} · {ev.categoryLabel}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleDuePaid(ev)}
                className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition active:scale-95"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {ev.isReceivable ? 'Mark settled' : 'Mark paid'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Hero Debt Summary Card */}
      <div
        className="rounded-2xl p-4 border text-white"
        style={{
          background: 'linear-gradient(145deg, var(--hero-from) 0%, var(--hero-to) 100%)',
          borderColor: 'var(--border-strong)'
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-200/80">
              Total You Owe ({currency})
            </div>
            <div className="text-3xl font-extrabold tracking-tight tabular mt-0.5">
              {formatMoney(summary.totalDebt, currency)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('plan')}
            className="text-[10.5px] font-bold px-2.5 py-1 rounded-full border cursor-pointer"
            style={{
              background: 'rgba(74, 222, 128, 0.16)',
              borderColor: 'rgba(74, 222, 128, 0.35)',
              color: '#86EFAC'
            }}
          >
            Debt-free: {sim.debtFreeLabel}
          </button>
        </div>

        <div className="mt-2.5">
          <PayoffAreaChart timeline={sim.timeline} showBaseline={ws.payoffExtra > 0} height={68} />
          <div className="flex items-center justify-between text-[10px] text-emerald-100/70 mt-1">
            <span>Your road to debt-free ({sim.months} mos)</span>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer"
            >
              Open Debt-Free Plan <ArrowRight size={11} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-white/10">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-emerald-200/75 font-semibold">Due this mo</div>
            <div className="text-sm font-bold tabular mt-0.5">{formatMoney(dueTotalThisMonth, currency)}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-emerald-200/75 font-semibold">Paid</div>
            <div className="text-sm font-bold tabular mt-0.5 text-emerald-300">
              {paidDuesCount} / {dues.length}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-emerald-200/75 font-semibold">Extra / mo</div>
            <div className="text-sm font-bold tabular mt-0.5">+{formatMoney(ws.payoffExtra, currency)}</div>
          </div>
        </div>
      </div>

      {/* Quick Small Spend Card */}
      <div
        className="rounded-2xl p-3.5 border space-y-2.5"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold">Quick Daily Spend</span>
            <span className="text-[11px] ml-2 tabular" style={{ color: 'var(--muted)' }}>
              Today: <strong style={{ color: 'var(--text)' }}>{formatMoney(todaySmallSpent, currency)}</strong>
              {' · '}Mo: <strong style={{ color: 'var(--text)' }}>{formatMoney(monthlySmallSpent, currency)}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('spends')}
            className="text-[11px] font-semibold cursor-pointer"
            style={{ color: 'var(--accent-bright)' }}
          >
            All spends →
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { cat: 'Tea & Coffee' as ExpenseCategory, label: '☕ Tea' },
            { cat: 'Food & Dining' as ExpenseCategory, label: '🍽️ Food' },
            { cat: 'Entertainment' as ExpenseCategory, label: '🎬 Fun' },
            { cat: 'Fuel & Transport' as ExpenseCategory, label: '⛽ Fuel' },
            { cat: 'Groceries' as ExpenseCategory, label: '🛒 Groceries' }
          ].map((b) => (
            <button
              key={b.cat}
              type="button"
              onClick={() => openQuick(b.cat)}
              className="px-2.5 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition active:scale-95"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)'
              }}
            >
              {b.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => openQuick('Other')}
            className="px-2.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus size={13} /> More
          </button>
        </div>
      </div>

      {/* Goals Summary Card */}
      {ws.goals.length > 0 && (
        <div
          className="rounded-2xl p-3.5 border space-y-2"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Target size={15} style={{ color: 'var(--accent-bright)' }} />
              <span className="text-xs font-bold">Goals ({ws.goals.length})</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-[11px] font-semibold cursor-pointer"
              style={{ color: 'var(--accent-bright)' }}
            >
              Contribution plan →
            </button>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="tabular font-bold">
              {formatMoney(goalSim.totalSaved, currency)} / {formatMoney(goalSim.totalTarget, currency)}
            </span>
            <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-bright)' }}>
              {goalSim.overallPct}% · {goalSim.allGoalsFinishLabel}
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
            <div
              className="h-full rounded-full"
              style={{ width: `${goalSim.overallPct}%`, background: 'var(--accent-bright)' }}
            />
          </div>
        </div>
      )}

      {/* Bank Accounts Cash vs Upcoming Dues Card */}
      <div
        className="rounded-2xl p-3.5 border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Building2 size={15} style={{ color: 'var(--accent-bright)' }} />
            <span className="text-xs font-bold">Bank Accounts ({ws.accounts.length})</span>
          </div>
          <div className="flex items-center gap-2.5">
            {ws.accounts.length >= 2 && onOpenTransfer && (
              <button
                type="button"
                onClick={onOpenTransfer}
                className="text-[11px] font-bold flex items-center gap-1 px-2 py-0.5 rounded-full border cursor-pointer"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-bright)'
                }}
              >
                <ArrowLeftRight size={11} /> Transfer
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="text-[11px] font-semibold cursor-pointer"
              style={{ color: 'var(--accent-bright)' }}
            >
              Manage →
            </button>
          </div>
        </div>

        {ws.accounts.length === 0 ? (
          <div className="text-xs py-2" style={{ color: 'var(--muted)' }}>
            No {currency} bank accounts added yet. Add accounts to track cash coverage for EMIs.
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--muted)' }}>Total Cash in {currency} Banks</span>
              <span className="font-extrabold tabular text-sm" style={{ color: 'var(--accent-bright)' }}>
                {formatMoney(summary.totalCash, currency)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {coverages.map((c) => (
                <div
                  key={c.account.id}
                  className="rounded-xl p-2.5 border flex items-center justify-between"
                  style={{ background: 'var(--surface-2)', borderColor: c.shortfall > 0 ? 'rgba(248,113,113,0.4)' : 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{c.account.name}</div>
                    <div className="text-[10.5px] tabular" style={{ color: 'var(--muted)' }}>
                      {c.dueThisMonth > 0
                        ? `Linked dues: ${formatMoney(c.dueThisMonth, currency)}`
                        : `${c.account.accountType}${c.account.last4 ? ` · ••${c.account.last4}` : ''}`}
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <div className="text-xs font-extrabold tabular">{formatMoney(c.account.balance, currency)}</div>
                    {c.shortfall > 0 ? (
                      <div className="text-[10px] font-bold flex items-center justify-end gap-0.5" style={{ color: 'var(--danger)' }}>
                        <AlertTriangle size={10} /> Short {formatMoney(c.shortfall, currency)}
                      </div>
                    ) : c.dueThisMonth > 0 ? (
                      <div className="text-[10px] font-semibold" style={{ color: 'var(--accent-bright)' }}>
                        Covered ✓
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            {hasShortfall && (
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium" style={{ color: 'var(--warn)' }}>
                <span>Tip: Transfer funds to cover linked EMIs before auto-debit dates.</span>
                {ws.accounts.length >= 2 && onOpenTransfer && (
                  <button
                    type="button"
                    onClick={onOpenTransfer}
                    className="font-bold underline shrink-0 cursor-pointer"
                    style={{ color: 'var(--accent-bright)' }}
                  >
                    Transfer now
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Where Your Debt Is Donut */}
      <div
        className="rounded-2xl p-3.5 border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold">Where your debt is</span>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {summary.slices.length} active {summary.slices.length === 1 ? 'category' : 'categories'}
          </span>
        </div>

        {summary.totalDebt <= 0 ? (
          <div className="text-xs py-3 text-center" style={{ color: 'var(--muted)' }}>
            Zero debt recorded in {currency}! 🎉
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <DonutBreakdownChart slices={summary.slices} total={summary.totalDebt} currency={currency} />
            <div className="flex-1 space-y-1.5">
              {summary.slices.map((s) => (
                <div key={s.key} className="flex items-center justify-between text-[11.5px]">
                  <span className="flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                    <span className="w-2 h-2 rounded-full inline-block" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <strong className="tabular">{formatMoney(s.amount, currency)}</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Credit Card Use */}
      {ws.cards.length > 0 && (
        <div
          className="rounded-2xl p-3.5 border"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold">Credit card use</span>
            <span className="text-[11px] font-semibold" style={{ color: 'var(--warn)' }}>
              Keep under 30%
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ws.cards.map((card) => {
              const pct = card.limit > 0 ? (card.balance / card.limit) * 100 : 0;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onNavigate('cards')}
                  className="rounded-xl p-2.5 border flex items-center gap-2.5 text-left cursor-pointer"
                  style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <UtilRing percent={pct} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{card.name}</div>
                    <div className="text-[10.5px] tabular" style={{ color: 'var(--muted)' }}>
                      {formatMoney(card.balance, currency)} / {formatMoney(card.limit, currency)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <QuickEntryModal
        open={quickOpen}
        currency={currency}
        accounts={ws.accounts}
        cards={ws.cards}
        today={today}
        initialCategory={quickCat}
        onClose={() => setQuickOpen(false)}
        onSave={onSaveTransaction}
      />
    </div>
  );
};
