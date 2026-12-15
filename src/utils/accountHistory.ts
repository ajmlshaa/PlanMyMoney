import type { AccountEventSource, CardEventSource, WorkspaceData } from '../types';

export type AccountActivityKind =
  | 'expense'
  | 'income'
  | 'transfer_out'
  | 'transfer_in'
  | 'goal'
  | AccountEventSource;

export interface UnifiedAccountEntry {
  id: string;
  accountId: string;
  kind: AccountActivityKind;
  title: string;
  subtitle?: string;
  note?: string;
  delta: number;
  date: string; // YYYY-MM-DD
  sortTime: string;
  balanceAfter?: number;
  transferId?: string;
  transactionId?: string;
}

export function buildAccountHistory(
  ws: WorkspaceData,
  accountId?: string
): UnifiedAccountEntry[] {
  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));
  const entries: UnifiedAccountEntry[] = [];

  // 1. Bank-linked Daily Spends & Income
  for (const tx of ws.transactions) {
    const method = tx.paymentMethod ?? (tx.cardId ? 'card' : tx.accountId ? 'bank' : 'cash');
    if (method !== 'bank' || !tx.accountId) continue;
    if (accountId && tx.accountId !== accountId) continue;

    entries.push({
      id: `tx_${tx.id}`,
      accountId: tx.accountId,
      kind: tx.type,
      title: tx.title,
      subtitle: tx.category,
      note: tx.notes,
      delta: tx.type === 'income' ? tx.amount : -tx.amount,
      date: tx.date,
      sortTime: tx.createdAt ?? `${tx.date}T12:00:00.000Z`,
      transactionId: tx.id
    });
  }

  // 2. Self Balance Transfers
  for (const tr of ws.transfers ?? []) {
    const fromName = accountMap.get(tr.fromAccountId)?.name ?? 'Removed Account';
    const toName = accountMap.get(tr.toAccountId)?.name ?? 'Removed Account';

    if (!accountId || tr.fromAccountId === accountId) {
      entries.push({
        id: `tr_out_${tr.id}`,
        accountId: tr.fromAccountId,
        kind: 'transfer_out',
        title: `Transfer to ${toName}`,
        subtitle: 'Self Transfer',
        note: tr.note,
        delta: -tr.amount,
        date: tr.date,
        sortTime: tr.createdAt,
        transferId: tr.id
      });
    }

    if (!accountId || tr.toAccountId === accountId) {
      entries.push({
        id: `tr_in_${tr.id}`,
        accountId: tr.toAccountId,
        kind: 'transfer_in',
        title: `Transfer from ${fromName}`,
        subtitle: 'Self Transfer',
        note: tr.note,
        delta: tr.amount,
        date: tr.date,
        sortTime: tr.createdAt,
        transferId: tr.id
      });
    }
  }

  // 3. Goal Contributions linked to an account
  for (const goal of ws.goals ?? []) {
    for (const c of goal.contributions ?? []) {
      if (!c.accountId) continue;
      if (accountId && c.accountId !== accountId) continue;

      entries.push({
        id: `goal_${c.id}`,
        accountId: c.accountId,
        kind: 'goal',
        title: `Goal: ${goal.name}`,
        subtitle: goal.category,
        note: c.note,
        delta: -c.amount,
        date: c.date,
        sortTime: `${c.date}T10:00:00.000Z`
      });
    }
  }

  // 4. Account Events (EMIs, Cards, Chitties, Bills, Pay Later, IOUs, Adjustments)
  for (const ev of ws.accountEvents ?? []) {
    if (accountId && ev.accountId !== accountId) continue;

    entries.push({
      id: ev.id,
      accountId: ev.accountId,
      kind: ev.source,
      title: ev.title,
      subtitle: ev.subtitle,
      delta: ev.delta,
      date: ev.date,
      sortTime: ev.createdAt,
      balanceAfter: ev.balanceAfter
    });
  }

  return entries.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return b.sortTime.localeCompare(a.sortTime);
  });
}

export function getActivityKindLabel(kind: AccountActivityKind): string {
  switch (kind) {
    case 'expense':
      return 'Spend';
    case 'income':
      return 'Income';
    case 'transfer_out':
    case 'transfer_in':
      return 'Transfer';
    case 'goal':
      return 'Goal';
    case 'loan':
      return 'Loan EMI';
    case 'card':
      return 'Card Pay';
    case 'chitty':
      return 'Chitty';
    case 'paylater':
      return 'Pay Later';
    case 'bill':
      return 'Bill';
    case 'iou':
      return 'Lent/Owe';
    case 'opening':
      return 'Opening';
    case 'adjustment':
      return 'Adjusted';
  }
}

export type CardActivityKind = 'spend' | CardEventSource;

export interface UnifiedCardEntry {
  id: string;
  cardId: string;
  kind: CardActivityKind;
  title: string;
  subtitle?: string;
  note?: string;
  delta: number; // positive = bill increased (+), negative = payment/bill reduced (-)
  date: string; // YYYY-MM-DD
  sortTime: string;
  balanceAfter?: number;
}

export function buildCardHistory(
  ws: WorkspaceData,
  cardId: string
): UnifiedCardEntry[] {
  const entries: UnifiedCardEntry[] = [];

  for (const tx of ws.transactions) {
    const method = tx.paymentMethod ?? (tx.cardId ? 'card' : tx.accountId ? 'bank' : 'cash');
    if (method !== 'card' || tx.cardId !== cardId || tx.type !== 'expense') continue;

    entries.push({
      id: `ctx_${tx.id}`,
      cardId,
      kind: 'spend',
      title: tx.title,
      subtitle: tx.category,
      note: tx.notes,
      delta: tx.amount,
      date: tx.date,
      sortTime: tx.createdAt ?? `${tx.date}T12:00:00.000Z`
    });
  }

  for (const ev of ws.cardEvents ?? []) {
    if (ev.cardId !== cardId) continue;

    entries.push({
      id: ev.id,
      cardId: ev.cardId,
      kind: ev.source,
      title: ev.title,
      subtitle: ev.subtitle,
      delta: ev.delta,
      date: ev.date,
      sortTime: ev.createdAt,
      balanceAfter: ev.balanceAfter
    });
  }

  return entries.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return b.sortTime.localeCompare(a.sortTime);
  });
}

export function getCardActivityKindLabel(kind: CardActivityKind): string {
  switch (kind) {
    case 'spend':
      return 'Spend';
    case 'payment':
      return 'Payment';
    case 'due_paid':
      return 'Min Due';
    case 'opening':
      return 'Opening';
    case 'adjustment':
      return 'Adjusted';
  }
}
