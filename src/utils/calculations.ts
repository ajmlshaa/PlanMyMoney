import type {
  BankAccount,
  PayoffStrategy,
  WorkspaceData
} from '../types';
import { addMonthsLabel, clampDayForMonth, getMonthKey, parseIsoDate } from './format';

export interface CategorySlice {
  key: string;
  label: string;
  amount: number;
  color: string;
}

export interface DueEvent {
  id: string;
  sourceType: 'loan' | 'card' | 'chitty' | 'paylater' | 'iou';
  sourceId: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  amount: number;
  day: number;
  dueDateIso: string;
  isPaid: boolean;
  isOverdue: boolean;
  isReceivable: boolean;
  linkedAccountId?: string;
}

export interface AccountCoverage {
  account: BankAccount;
  dueThisMonth: number;
  remainingAfterDues: number;
  shortfall: number;
  linkedCount: number;
}

export interface PayoffTimelinePoint {
  monthOffset: number;
  label: string;
  balance: number;
  baselineBalance: number;
}

export interface PayoffOrderItem {
  id: string;
  name: string;
  category: string;
  balance: number;
  clearedMonthOffset: number;
  clearedLabel: string;
}

export interface PayoffSimulationResult {
  months: number;
  baselineMonths: number;
  debtFreeLabel: string;
  baselineDebtFreeLabel: string;
  totalInterest: number;
  baselineInterest: number;
  interestSaved: number;
  monthsSaved: number;
  timeline: PayoffTimelinePoint[];
  payoffOrder: PayoffOrderItem[];
}

export interface EmiSimulationResult {
  monthlyEmi: number;
  baseTotalInterest: number;
  baseTotalPayable: number;
  newTenureMonths: number;
  newTotalInterest: number;
  monthsSaved: number;
  interestSaved: number;
}

export function computeWorkspaceSummary(ws: WorkspaceData) {
  const totalCash = ws.accounts.reduce((acc, a) => acc + Math.max(0, a.balance), 0);

  let loansNonGold = 0;
  let goldLoans = 0;
  for (const l of ws.loans) {
    if (l.balance <= 0) continue;
    if (l.category === 'Gold Loan') goldLoans += l.balance;
    else loansNonGold += l.balance;
  }

  const creditCards = ws.cards.reduce((acc, c) => acc + Math.max(0, c.balance), 0);
  const chittyRemaining = ws.chitties.reduce(
    (acc, ch) => acc + Math.max(0, (ch.totalMonths - ch.paidMonths) * ch.installment),
    0
  );
  const payLater = ws.payLaters
    .filter((p) => !p.paid)
    .reduce((acc, p) => acc + Math.max(0, p.amount), 0);
  const borrowedIous = ws.ious
    .filter((i) => i.direction === 'borrowed' && !i.settled)
    .reduce((acc, i) => acc + Math.max(0, i.balance), 0);
  const lentIous = ws.ious
    .filter((i) => i.direction === 'lent' && !i.settled)
    .reduce((acc, i) => acc + Math.max(0, i.balance), 0);

  // Total debt includes active loans, gold loans, credit cards, pay later, borrowed IOUs
  // Note: Chitty remaining obligations are tracked separately and included cleanly in breakdown
  const totalDebt = loansNonGold + goldLoans + creditCards + payLater + borrowedIous + chittyRemaining;

  const slices: CategorySlice[] = [
    { key: 'loans', label: 'Loans & EMIs', amount: loansNonGold, color: '#4ADE80' },
    { key: 'gold', label: 'Gold Loans', amount: goldLoans, color: '#FBBF24' },
    { key: 'cards', label: 'Credit Cards', amount: creditCards, color: '#38BDF8' },
    { key: 'chitty', label: 'Chitty & Kuri', amount: chittyRemaining, color: '#A78BFA' },
    { key: 'other', label: 'Pay Later + Borrowed', amount: payLater + borrowedIous, color: '#FB7185' }
  ].filter((s) => s.amount > 0);

  return {
    totalCash,
    totalDebt,
    lentIous,
    netPosition: totalCash + lentIous - totalDebt,
    slices
  };
}

export function getMonthlyDueItems(
  ws: WorkspaceData,
  year: number,
  monthIndex: number,
  today: Date
): DueEvent[] {
  const monthKey = getMonthKey(year, monthIndex);
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const events: DueEvent[] = [];

  for (const loan of ws.loans) {
    if (loan.balance <= 0 || loan.emi <= 0) continue;
    const day = clampDayForMonth(loan.dueDay, year, monthIndex);
    const dueDate = new Date(year, monthIndex, day);
    const isPaid = loan.paidPeriods.includes(monthKey);
    events.push({
      id: `loan_${loan.id}_${monthKey}`,
      sourceType: 'loan',
      sourceId: loan.id,
      title: loan.name,
      subtitle: loan.lender,
      categoryLabel: loan.category === 'Gold Loan' ? 'Gold Loan' : 'EMI',
      amount: Math.min(loan.emi, loan.balance),
      day,
      dueDateIso: `${monthKey}-${String(day).padStart(2, '0')}`,
      isPaid,
      isOverdue: !isPaid && dueDate < todayMidnight,
      isReceivable: false,
      linkedAccountId: loan.linkedAccountId
    });
  }

  for (const card of ws.cards) {
    if (card.balance <= 0) continue;
    const day = clampDayForMonth(card.dueDay, year, monthIndex);
    const dueDate = new Date(year, monthIndex, day);
    const isPaid = card.paidPeriods.includes(monthKey);
    const minDue = Math.min(card.balance, Math.max(card.balance * (card.minDuePercent / 100), 0));
    events.push({
      id: `card_${card.id}_${monthKey}`,
      sourceType: 'card',
      sourceId: card.id,
      title: card.name,
      subtitle: `Full bill ${card.balance.toLocaleString()} · Min shown`,
      categoryLabel: 'Card',
      amount: minDue,
      day,
      dueDateIso: `${monthKey}-${String(day).padStart(2, '0')}`,
      isPaid,
      isOverdue: !isPaid && dueDate < todayMidnight,
      isReceivable: false,
      linkedAccountId: card.linkedAccountId
    });
  }

  for (const ch of ws.chitties) {
    if (ch.paidMonths >= ch.totalMonths && !ch.paidPeriods.includes(monthKey)) continue;
    const day = clampDayForMonth(ch.dueDay, year, monthIndex);
    const dueDate = new Date(year, monthIndex, day);
    const isPaid = ch.paidPeriods.includes(monthKey);
    events.push({
      id: `chitty_${ch.id}_${monthKey}`,
      sourceType: 'chitty',
      sourceId: ch.id,
      title: ch.name,
      subtitle: `${ch.paidMonths} of ${ch.totalMonths} paid`,
      categoryLabel: 'Chitty',
      amount: ch.installment,
      day,
      dueDateIso: `${monthKey}-${String(day).padStart(2, '0')}`,
      isPaid,
      isOverdue: !isPaid && dueDate < todayMidnight,
      isReceivable: false,
      linkedAccountId: ch.linkedAccountId
    });
  }

  for (const pl of ws.payLaters) {
    const d = parseIsoDate(pl.dueDate);
    if (!d) continue;
    if (d.getFullYear() === year && d.getMonth() === monthIndex) {
      events.push({
        id: `pl_${pl.id}`,
        sourceType: 'paylater',
        sourceId: pl.id,
        title: pl.title,
        subtitle: pl.provider,
        categoryLabel: 'Pay Later',
        amount: pl.amount,
        day: d.getDate(),
        dueDateIso: pl.dueDate,
        isPaid: pl.paid,
        isOverdue: !pl.paid && d < todayMidnight,
        isReceivable: false,
        linkedAccountId: pl.linkedAccountId
      });
    }
  }

  for (const iou of ws.ious) {
    const d = parseIsoDate(iou.dueDate);
    if (!d) continue;
    if (d.getFullYear() === year && d.getMonth() === monthIndex) {
      const isLent = iou.direction === 'lent';
      events.push({
        id: `iou_${iou.id}`,
        sourceType: 'iou',
        sourceId: iou.id,
        title: isLent ? `Collect from: ${iou.person}` : `Repay: ${iou.person}`,
        subtitle: isLent ? 'Money lent' : 'Borrowed IOU',
        categoryLabel: isLent ? 'Lent' : 'Borrowed',
        amount: iou.balance,
        day: d.getDate(),
        dueDateIso: iou.dueDate,
        isPaid: iou.settled,
        isOverdue: !iou.settled && d < todayMidnight,
        isReceivable: isLent,
        linkedAccountId: iou.linkedAccountId
      });
    }
  }

  return events.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    return a.day - b.day;
  });
}

export function getAccountCoverage(
  ws: WorkspaceData,
  year: number,
  monthIndex: number,
  today: Date
): AccountCoverage[] {
  const dues = getMonthlyDueItems(ws, year, monthIndex, today).filter(
    (e) => !e.isPaid && !e.isReceivable
  );
  return ws.accounts.map((account) => {
    const linked = dues.filter((d) => d.linkedAccountId === account.id);
    const dueThisMonth = linked.reduce((sum, d) => sum + d.amount, 0);
    const remainingAfterDues = account.balance - dueThisMonth;
    return {
      account,
      dueThisMonth,
      remainingAfterDues,
      shortfall: remainingAfterDues < 0 ? Math.abs(remainingAfterDues) : 0,
      linkedCount: linked.length
    };
  });
}

interface SimDebt {
  id: string;
  name: string;
  category: string;
  balance: number;
  apr: number;
  minPayment: number;
  clearedMonth?: number;
}

function buildSimDebts(ws: WorkspaceData): SimDebt[] {
  const debts: SimDebt[] = [];

  for (const l of ws.loans) {
    if (l.balance <= 0) continue;
    debts.push({
      id: `loan_${l.id}`,
      name: l.name,
      category: l.category,
      balance: l.balance,
      apr: Math.max(0, l.interestRate),
      minPayment: Math.max(1, l.emi)
    });
  }

  for (const c of ws.cards) {
    if (c.balance <= 0) continue;
    debts.push({
      id: `card_${c.id}`,
      name: c.name,
      category: 'Credit Card',
      balance: c.balance,
      apr: Math.max(0, c.apr),
      minPayment: Math.max(1, c.balance * (c.minDuePercent / 100))
    });
  }

  for (const ch of ws.chitties) {
    const rem = Math.max(0, (ch.totalMonths - ch.paidMonths) * ch.installment);
    if (rem <= 0) continue;
    debts.push({
      id: `chitty_${ch.id}`,
      name: ch.name,
      category: 'Chitty & Kuri',
      balance: rem,
      apr: 0,
      minPayment: Math.max(1, ch.installment)
    });
  }

  for (const pl of ws.payLaters) {
    if (pl.paid || pl.amount <= 0) continue;
    debts.push({
      id: `pl_${pl.id}`,
      name: pl.title,
      category: 'Pay Later',
      balance: pl.amount,
      apr: 0,
      minPayment: pl.amount
    });
  }

  for (const iou of ws.ious) {
    if (iou.direction !== 'borrowed' || iou.settled || iou.balance <= 0) continue;
    debts.push({
      id: `iou_${iou.id}`,
      name: `Repay ${iou.person}`,
      category: 'Borrowed',
      balance: iou.balance,
      apr: 0,
      minPayment: Math.min(iou.balance, Math.max(1, iou.balance / 6))
    });
  }

  return debts;
}

function runSingleSimulation(
  initialDebts: SimDebt[],
  extraMonthly: number,
  strategy: PayoffStrategy
) {
  const debts = initialDebts.map((d) => ({ ...d }));
  const totalStart = debts.reduce((s, d) => s + d.balance, 0);
  const monthlySeries: number[] = [totalStart];
  let totalInterest = 0;
  let month = 0;
  const maxMonths = 360;

  while (month < maxMonths && debts.some((d) => d.balance > 0.01)) {
    month += 1;

    // 1. Apply monthly interest
    for (const d of debts) {
      if (d.balance <= 0.01) continue;
      const interest = d.balance * (d.apr / 12 / 100);
      d.balance += interest;
      totalInterest += interest;
    }

    // 2. Pay minimum on every active debt; freed minimums from cleared debts roll into snowball/avalanche pool
    let extraPool = Math.max(0, extraMonthly);
    for (const d of debts) {
      if (d.balance <= 0.01) {
        extraPool += d.minPayment;
        continue;
      }
      const pay = Math.min(d.balance, d.minPayment);
      d.balance -= pay;
      if (pay < d.minPayment) {
        extraPool += d.minPayment - pay;
      }
      if (d.balance <= 0.01) {
        d.balance = 0;
        d.clearedMonth = d.clearedMonth ?? month;
      }
    }

    // 3. Allocate extraPool to priority target(s)
    const active = debts
      .filter((d) => d.balance > 0.01)
      .sort((a, b) => {
        if (strategy === 'avalanche') {
          if (b.apr !== a.apr) return b.apr - a.apr;
          return a.balance - b.balance;
        }
        return a.balance - b.balance;
      });

    for (const target of active) {
      if (extraPool <= 0.01) break;
      const pay = Math.min(target.balance, extraPool);
      target.balance -= pay;
      extraPool -= pay;
      if (target.balance <= 0.01) {
        target.balance = 0;
        target.clearedMonth = target.clearedMonth ?? month;
      }
    }

    const totalRemaining = debts.reduce((s, d) => s + d.balance, 0);
    monthlySeries.push(totalRemaining);
  }

  const order: PayoffOrderItem[] = debts
    .map((d) => ({
      id: d.id,
      name: d.name,
      category: d.category,
      balance: initialDebts.find((x) => x.id === d.id)?.balance ?? 0,
      clearedMonthOffset: d.clearedMonth ?? month,
      clearedLabel: ''
    }))
    .sort((a, b) => a.clearedMonthOffset - b.clearedMonthOffset);

  return { months: month, totalInterest, monthlySeries, order };
}

export function simulatePayoffPlan(
  ws: WorkspaceData,
  extraMonthly: number,
  strategy: PayoffStrategy,
  today: Date
): PayoffSimulationResult {
  const debts = buildSimDebts(ws);
  if (debts.length === 0) {
    return {
      months: 0,
      baselineMonths: 0,
      debtFreeLabel: 'Debt-free now',
      baselineDebtFreeLabel: 'Debt-free now',
      totalInterest: 0,
      baselineInterest: 0,
      interestSaved: 0,
      monthsSaved: 0,
      timeline: [{ monthOffset: 0, label: addMonthsLabel(today, 0), balance: 0, baselineBalance: 0 }],
      payoffOrder: []
    };
  }

  const base = runSingleSimulation(debts, 0, strategy);
  const plan = extraMonthly > 0 ? runSingleSimulation(debts, extraMonthly, strategy) : base;

  const maxLen = Math.max(base.monthlySeries.length, plan.monthlySeries.length);
  const timeline: PayoffTimelinePoint[] = [];
  for (let i = 0; i < maxLen; i++) {
    timeline.push({
      monthOffset: i,
      label: addMonthsLabel(today, i),
      balance: plan.monthlySeries[i] ?? 0,
      baselineBalance: base.monthlySeries[i] ?? 0
    });
  }

  const payoffOrder = plan.order.map((o) => ({
    ...o,
    clearedLabel: addMonthsLabel(today, o.clearedMonthOffset)
  }));

  return {
    months: plan.months,
    baselineMonths: base.months,
    debtFreeLabel: addMonthsLabel(today, plan.months),
    baselineDebtFreeLabel: addMonthsLabel(today, base.months),
    totalInterest: plan.totalInterest,
    baselineInterest: base.totalInterest,
    interestSaved: Math.max(0, base.totalInterest - plan.totalInterest),
    monthsSaved: Math.max(0, base.months - plan.months),
    timeline,
    payoffOrder
  };
}

export function simulateEmiPrepayment(
  principal: number,
  annualRate: number,
  tenureMonths: number,
  extraMonthly: number,
  oneTimeAmount: number,
  oneTimeMonth: number
): EmiSimulationResult {
  const P = Math.max(0, principal);
  const n = Math.max(1, Math.round(tenureMonths));
  const r = Math.max(0, annualRate) / 12 / 100;

  let emi = 0;
  if (r === 0) {
    emi = P / n;
  } else {
    const pow = Math.pow(1 + r, n);
    emi = (P * r * pow) / (pow - 1);
  }

  const baseTotalPayable = emi * n;
  const baseTotalInterest = Math.max(0, baseTotalPayable - P);

  let bal = P;
  let month = 0;
  let totalInterest = 0;
  const maxIter = Math.max(n * 2, 600);

  while (bal > 0.01 && month < maxIter) {
    month += 1;
    const interest = bal * r;
    bal += interest;
    totalInterest += interest;

    let pay = emi + Math.max(0, extraMonthly);
    if (oneTimeAmount > 0 && month === Math.max(1, Math.round(oneTimeMonth))) {
      pay += oneTimeAmount;
    }

    bal = Math.max(0, bal - pay);
  }

  return {
    monthlyEmi: emi,
    baseTotalInterest,
    baseTotalPayable,
    newTenureMonths: month,
    newTotalInterest: totalInterest,
    monthsSaved: Math.max(0, n - month),
    interestSaved: Math.max(0, baseTotalInterest - totalInterest)
  };
}
