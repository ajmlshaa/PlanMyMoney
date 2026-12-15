import React, { useEffect, useState } from 'react';
import {
  Wallet,
  CreditCard,
  Coins,
  CalendarClock,
  Users,
  Download,
  Sun,
  Moon,
  Lock,
  Plus
} from 'lucide-react';
import type {
  AccountEvent,
  AccountEventSource,
  AccountTransfer,
  ActiveView,
  AppState,
  BankAccount,
  CardEvent,
  ChittyItem,
  CreditCardItem,
  CurrencyCode,
  ExpenseCategory,
  GoalAlgorithm,
  GoalItem,
  LentBorrowedItem,
  LoanItem,
  PayLaterItem,
  PayoffStrategy,
  RecurringBillItem,
  TransactionItem,
  WorkspaceData
} from './types';
import { loadAppState, saveAppState } from './storage';
import { createEmptyWorkspace, createSampleAppState } from './data/sampleData';
import type { DueEvent } from './utils/calculations';
import { getMonthKey, newId, toIsoDate } from './utils/format';
import { syncLocalDueNotifications } from './utils/notifications';
import { authenticateWithPhoneLock, isPhoneLockAvailable } from './utils/biometric';
import { LockScreen } from './components/LockScreen';
import { QuickEntryModal } from './components/QuickEntryModal';

import { DashboardScreen } from './screens/DashboardScreen';
import { SpendsScreen } from './screens/SpendsScreen';
import { GoalsScreen } from './screens/GoalsScreen';
import { AccountsScreen } from './screens/AccountsScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { PayoffPlanScreen } from './screens/PayoffPlanScreen';
import { EmiCalcScreen } from './screens/EmiCalcScreen';
import { LoansScreen } from './screens/LoansScreen';
import { CardsScreen } from './screens/CardsScreen';
import { ChittyScreen } from './screens/ChittyScreen';
import { PayLaterScreen } from './screens/PayLaterScreen';
import { IousScreen } from './screens/IousScreen';
import { BackupScreen } from './screens/BackupScreen';

const TOP_TABS: { id: ActiveView; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'spends', label: 'Spends' },
  { id: 'goals', label: 'Goals' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'plan', label: 'Payoff Plan' },
  { id: 'emi', label: 'EMI Calc' }
];

const BOTTOM_TABS: { id: ActiveView; label: string; icon: React.FC<{ size?: number }> }[] = [
  { id: 'loans', label: 'Loans', icon: Wallet },
  { id: 'cards', label: 'Cards', icon: CreditCard },
  { id: 'chitty', label: 'Chitty', icon: Coins },
  { id: 'paylater', label: 'Bills', icon: CalendarClock },
  { id: 'ious', label: 'Lent/Owe', icon: Users },
  { id: 'backup', label: 'Backup', icon: Download }
];

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [locked, setLocked] = useState<boolean>(() => loadAppState().appLockEnabled);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [fabOpen, setFabOpen] = useState(false);
  const [accountsInitialAction, setAccountsInitialAction] = useState<'transfer' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [today] = useState(() => new Date());

  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (state.appLockEnabled && hiddenAt > 0 && Date.now() - hiddenAt > 15_000) {
        setLocked(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [state.appLockEnabled]);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    void syncLocalDueNotifications(state, true);
    // Request permission on initial launch only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void syncLocalDueNotifications(state, false);
    }, 400);
    return () => window.clearTimeout(t);
  }, [state.workspaces, state.notificationsEnabled, state.dailyCheckinsEnabled, state.reminderHour, state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'dark' ? '#0B120E' : '#F3F7F4');
    }
  }, [state.theme]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const currency = state.activeWorkspace;
  const ws = state.workspaces[currency];

  const updateWorkspace = (updater: (prev: WorkspaceData) => WorkspaceData) => {
    setState((prev) => ({
      ...prev,
      workspaces: {
        ...prev.workspaces,
        [prev.activeWorkspace]: updater(prev.workspaces[prev.activeWorkspace])
      }
    }));
  };

  const switchCurrency = (next: CurrencyCode) => {
    if (next === currency) return;
    setState((prev) => ({ ...prev, activeWorkspace: next }));
    notify(`Switched to ${next === 'BHD' ? 'Bahrain (BHD)' : 'India (INR)'}`);
  };

  const upsertById = <T extends { id: string }>(list: T[], item: T): T[] => {
    const exists = list.some((x) => x.id === item.id);
    return exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
  };

  const applyTxSideEffects = (
    accounts: BankAccount[],
    cards: CreditCardItem[],
    tx: TransactionItem,
    direction: 1 | -1
  ): { accounts: BankAccount[]; cards: CreditCardItem[] } => {
    const method = tx.paymentMethod ?? (tx.cardId ? 'card' : tx.accountId ? 'bank' : 'cash');

    if (method === 'card' && tx.cardId && tx.type === 'expense') {
      const cardDelta = tx.amount * direction;
      return {
        accounts,
        cards: cards.map((c) =>
          c.id === tx.cardId
            ? { ...c, balance: Math.max(0, Number((c.balance + cardDelta).toFixed(3))) }
            : c
        )
      };
    }

    if (method === 'bank' && tx.accountId) {
      const sign = tx.type === 'income' ? 1 : -1;
      const bankDelta = tx.amount * sign * direction;
      return {
        accounts: accounts.map((a) =>
          a.id === tx.accountId
            ? { ...a, balance: Math.max(0, Number((a.balance + bankDelta).toFixed(3))) }
            : a
        ),
        cards
      };
    }

    return { accounts, cards };
  };

  const handleSaveTransaction = (tx: TransactionItem) => {
    updateWorkspace((prev) => {
      const existing = prev.transactions.find((t) => t.id === tx.id);
      let accounts = prev.accounts;
      let cards = prev.cards;

      if (existing) {
        const rev = applyTxSideEffects(accounts, cards, existing, -1);
        accounts = rev.accounts;
        cards = rev.cards;
      }

      const applied = applyTxSideEffects(accounts, cards, tx, 1);
      return {
        ...prev,
        accounts: applied.accounts,
        cards: applied.cards,
        transactions: upsertById(prev.transactions, tx)
      };
    });
    notify(`Logged ${tx.title}`);
  };

  const handleDeleteTransaction = (id: string) => {
    updateWorkspace((prev) => {
      const existing = prev.transactions.find((t) => t.id === id);
      const rev = existing
        ? applyTxSideEffects(prev.accounts, prev.cards, existing, -1)
        : { accounts: prev.accounts, cards: prev.cards };
      return {
        ...prev,
        accounts: rev.accounts,
        cards: rev.cards,
        transactions: prev.transactions.filter((t) => t.id !== id)
      };
    });
    notify('Entry removed');
  };

  const handleContributeGoal = (
    goalId: string,
    amount: number,
    accountId?: string,
    note?: string
  ) => {
    updateWorkspace((prev) => ({
      ...prev,
      accounts: accountId
        ? prev.accounts.map((a) =>
            a.id === accountId
              ? { ...a, balance: Math.max(0, Number((a.balance - amount).toFixed(3))) }
              : a
          )
        : prev.accounts,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        return {
          ...g,
          savedAmount: Number((g.savedAmount + amount).toFixed(3)),
          contributions: [
            {
              id: newId('gc'),
              amount,
              date: toIsoDate(today),
              accountId,
              note
            },
            ...g.contributions
          ]
        };
      })
    }));
    notify('Goal contribution added');
  };

  const applyAccountChange = (
    accounts: BankAccount[],
    accountEvents: AccountEvent[],
    accountId: string | undefined,
    delta: number,
    meta: { source: AccountEventSource; title: string; subtitle?: string; sourceId?: string }
  ): { accounts: BankAccount[]; accountEvents: AccountEvent[] } => {
    if (!accountId || delta === 0) return { accounts, accountEvents };
    const target = accounts.find((a) => a.id === accountId);
    if (!target) return { accounts, accountEvents };

    const nextBalance = Math.max(0, Number((target.balance + delta).toFixed(3)));
    const actualDelta = Number((nextBalance - target.balance).toFixed(3));
    if (actualDelta === 0) return { accounts, accountEvents };

    const nextAccounts = accounts.map((a) =>
      a.id === accountId ? { ...a, balance: nextBalance } : a
    );
    const ev: AccountEvent = {
      id: newId('aev'),
      accountId,
      source: meta.source,
      sourceId: meta.sourceId,
      title: meta.title,
      subtitle: meta.subtitle,
      delta: actualDelta,
      date: toIsoDate(today),
      createdAt: new Date().toISOString(),
      balanceAfter: nextBalance
    };
    return {
      accounts: nextAccounts,
      accountEvents: [ev, ...accountEvents]
    };
  };

  const handleSaveAccount = (acc: BankAccount) => {
    updateWorkspace((prev) => {
      const existing = prev.accounts.find((a) => a.id === acc.id);
      let accountEvents = prev.accountEvents ?? [];
      if (!existing && acc.balance > 0) {
        accountEvents = [
          {
            id: newId('aev'),
            accountId: acc.id,
            source: 'opening',
            title: 'Opening Balance',
            subtitle: acc.accountType,
            delta: Number(acc.balance.toFixed(3)),
            date: toIsoDate(today),
            createdAt: new Date().toISOString(),
            balanceAfter: Number(acc.balance.toFixed(3))
          },
          ...accountEvents
        ];
      } else if (existing && Math.abs(acc.balance - existing.balance) > 0.0001) {
        const diff = Number((acc.balance - existing.balance).toFixed(3));
        accountEvents = [
          {
            id: newId('aev'),
            accountId: acc.id,
            source: 'adjustment',
            title: 'Balance Adjustment',
            subtitle: 'Manual edit',
            delta: diff,
            date: toIsoDate(today),
            createdAt: new Date().toISOString(),
            balanceAfter: Number(acc.balance.toFixed(3))
          },
          ...accountEvents
        ];
      }
      return {
        ...prev,
        accounts: upsertById(prev.accounts, acc),
        accountEvents
      };
    });
    notify(`Saved ${acc.name}`);
  };

  const handleDeleteAccount = (id: string) => {
    updateWorkspace((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
      accountEvents: (prev.accountEvents ?? []).filter((e) => e.accountId !== id)
    }));
    notify('Account removed');
  };

  const handleTransferBalance = (input: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    date: string;
    note?: string;
  }): boolean => {
    const { fromAccountId, toAccountId, amount, date, note } = input;
    if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
      notify('Choose two different accounts');
      return false;
    }
    const cleanAmount = Number(amount.toFixed(3));
    if (cleanAmount <= 0) {
      notify('Enter a valid transfer amount');
      return false;
    }
    const fromAcc = ws.accounts.find((a) => a.id === fromAccountId);
    const toAcc = ws.accounts.find((a) => a.id === toAccountId);
    if (!fromAcc || !toAcc) {
      notify('Selected account not found');
      return false;
    }
    if (cleanAmount > fromAcc.balance + 0.0001) {
      notify(`Insufficient balance in ${fromAcc.name}`);
      return false;
    }

    const transfer: AccountTransfer = {
      id: newId('tr'),
      fromAccountId,
      toAccountId,
      amount: cleanAmount,
      date: date || toIsoDate(today),
      createdAt: new Date().toISOString(),
      note: note?.trim() || undefined
    };

    updateWorkspace((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => {
        if (a.id === fromAccountId) {
          return { ...a, balance: Math.max(0, Number((a.balance - cleanAmount).toFixed(3))) };
        }
        if (a.id === toAccountId) {
          return { ...a, balance: Number((a.balance + cleanAmount).toFixed(3)) };
        }
        return a;
      }),
      transfers: [transfer, ...(prev.transfers ?? [])]
    }));
    notify(`Transferred to ${toAcc.name}`);
    return true;
  };

  const handleDeleteTransfer = (transferId: string) => {
    updateWorkspace((prev) => {
      const tr = (prev.transfers ?? []).find((t) => t.id === transferId);
      if (!tr) return prev;
      return {
        ...prev,
        accounts: prev.accounts.map((a) => {
          if (a.id === tr.fromAccountId) {
            return { ...a, balance: Number((a.balance + tr.amount).toFixed(3)) };
          }
          if (a.id === tr.toAccountId) {
            return { ...a, balance: Math.max(0, Number((a.balance - tr.amount).toFixed(3))) };
          }
          return a;
        }),
        transfers: (prev.transfers ?? []).filter((t) => t.id !== transferId)
      };
    });
    notify('Transfer reversed');
  };

  const handleSaveCard = (card: CreditCardItem) => {
    updateWorkspace((prev) => {
      const existing = prev.cards.find((c) => c.id === card.id);
      let cardEvents = prev.cardEvents ?? [];
      if (!existing && card.balance > 0) {
        cardEvents = [
          {
            id: newId('cev'),
            cardId: card.id,
            source: 'opening',
            title: 'Opening Bill Balance',
            subtitle: card.issuer,
            delta: Number(card.balance.toFixed(3)),
            date: toIsoDate(today),
            createdAt: new Date().toISOString(),
            balanceAfter: Number(card.balance.toFixed(3))
          },
          ...cardEvents
        ];
      } else if (existing && Math.abs(card.balance - existing.balance) > 0.0001) {
        const diff = Number((card.balance - existing.balance).toFixed(3));
        cardEvents = [
          {
            id: newId('cev'),
            cardId: card.id,
            source: 'adjustment',
            title: 'Bill Balance Adjustment',
            subtitle: 'Manual edit',
            delta: diff,
            date: toIsoDate(today),
            createdAt: new Date().toISOString(),
            balanceAfter: Number(card.balance.toFixed(3))
          },
          ...cardEvents
        ];
      }
      return {
        ...prev,
        cards: upsertById(prev.cards, card),
        cardEvents
      };
    });
    notify(`Saved ${card.name}`);
  };

  const handleDeleteCard = (id: string) => {
    updateWorkspace((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== id),
      cardEvents: (prev.cardEvents ?? []).filter((e) => e.cardId !== id)
    }));
    notify('Card deleted');
  };

  const handlePayCard = (cardId: string, amount: number, accountId?: string) => {
    updateWorkspace((prev) => {
      const card = prev.cards.find((c) => c.id === cardId);
      const fromAcc = accountId ? prev.accounts.find((a) => a.id === accountId) : undefined;
      const changed = applyAccountChange(
        prev.accounts,
        prev.accountEvents ?? [],
        accountId,
        -amount,
        {
          source: 'card',
          sourceId: cardId,
          title: `Card Payment · ${card?.name ?? 'Credit Card'}`,
          subtitle: card?.issuer ?? 'Credit Card'
        }
      );

      let cardEvents = prev.cardEvents ?? [];
      const nextCards = prev.cards.map((c) => {
        if (c.id !== cardId) return c;
        const nextBal = Math.max(0, Number((c.balance - amount).toFixed(3)));
        const actualDelta = Number((nextBal - c.balance).toFixed(3));
        if (actualDelta !== 0) {
          const cev: CardEvent = {
            id: newId('cev'),
            cardId,
            source: 'payment',
            title: 'Bill Payment',
            subtitle: fromAcc ? `Paid via ${fromAcc.name}` : 'Card balance updated',
            delta: actualDelta,
            date: toIsoDate(today),
            createdAt: new Date().toISOString(),
            balanceAfter: nextBal
          };
          cardEvents = [cev, ...cardEvents];
        }
        return { ...c, balance: nextBal };
      });

      return {
        ...prev,
        accounts: changed.accounts,
        accountEvents: changed.accountEvents,
        cardEvents,
        cards: nextCards
      };
    });
    notify('Card payment recorded');
  };

  const handleSaveIou = (item: LentBorrowedItem, syncAccountNow: boolean) => {
    updateWorkspace((prev) => {
      const existing = prev.ious.find((i) => i.id === item.id);
      let accounts = prev.accounts;
      let accountEvents = prev.accountEvents ?? [];
      let nextItem: LentBorrowedItem = {
        ...item,
        syncedAccountId: undefined,
        syncedDelta: undefined
      };

      if (existing?.syncedAccountId && typeof existing.syncedDelta === 'number') {
        if (!syncAccountNow || !item.linkedAccountId) {
          const rev = applyAccountChange(accounts, accountEvents, existing.syncedAccountId, -existing.syncedDelta, {
            source: 'iou',
            sourceId: item.id,
            title: `Unsynced IOU · ${item.person}`,
            subtitle: item.direction === 'lent' ? 'Money lent' : 'Borrowed'
          });
          accounts = rev.accounts;
          accountEvents = rev.accountEvents;
        } else if (
          existing.syncedAccountId !== item.linkedAccountId ||
          existing.direction !== item.direction ||
          existing.originalAmount !== item.originalAmount
        ) {
          const rev = applyAccountChange(accounts, accountEvents, existing.syncedAccountId, -existing.syncedDelta, {
            source: 'iou',
            sourceId: item.id,
            title: `Updated IOU · ${item.person}`,
            subtitle: 'Reversed previous account sync'
          });
          accounts = rev.accounts;
          accountEvents = rev.accountEvents;
          const baseAmt =
            existing.originalAmount === item.originalAmount
              ? Math.abs(existing.syncedDelta)
              : Math.max(
                  0,
                  Math.abs(existing.syncedDelta) + (item.originalAmount - existing.originalAmount)
                );
          const nextDelta = (item.direction === 'lent' ? -1 : 1) * baseAmt;
          const applied = applyAccountChange(accounts, accountEvents, item.linkedAccountId, nextDelta, {
            source: 'iou',
            sourceId: item.id,
            title: item.direction === 'lent' ? `Lent to ${item.person}` : `Borrowed from ${item.person}`,
            subtitle: 'Lent & Borrowed'
          });
          accounts = applied.accounts;
          accountEvents = applied.accountEvents;
          nextItem = {
            ...item,
            syncedAccountId: item.linkedAccountId,
            syncedDelta: nextDelta
          };
        } else {
          nextItem = {
            ...item,
            syncedAccountId: existing.syncedAccountId,
            syncedDelta: existing.syncedDelta
          };
        }
      } else if (syncAccountNow && item.linkedAccountId && !item.settled) {
        const syncAmt = item.balance > 0 ? item.balance : item.originalAmount;
        if (syncAmt > 0) {
          const nextDelta = (item.direction === 'lent' ? -1 : 1) * syncAmt;
          const applied = applyAccountChange(accounts, accountEvents, item.linkedAccountId, nextDelta, {
            source: 'iou',
            sourceId: item.id,
            title: item.direction === 'lent' ? `Lent to ${item.person}` : `Borrowed from ${item.person}`,
            subtitle: 'Lent & Borrowed'
          });
          accounts = applied.accounts;
          accountEvents = applied.accountEvents;
          nextItem = {
            ...item,
            syncedAccountId: item.linkedAccountId,
            syncedDelta: nextDelta
          };
        }
      }

      return {
        ...prev,
        accounts,
        accountEvents,
        ious: upsertById(prev.ious, nextItem)
      };
    });
    notify(`Saved entry for ${item.person}`);
  };

  const handleDeleteIou = (id: string) => {
    updateWorkspace((prev) => {
      const existing = prev.ious.find((i) => i.id === id);
      const shouldReverse =
        existing?.syncedAccountId &&
        typeof existing.syncedDelta === 'number' &&
        !existing.settled &&
        existing.balance === existing.originalAmount;
      const changed = shouldReverse
        ? applyAccountChange(
            prev.accounts,
            prev.accountEvents ?? [],
            existing.syncedAccountId,
            -existing.syncedDelta!,
            {
              source: 'iou',
              sourceId: id,
              title: `Removed IOU · ${existing.person}`,
              subtitle: 'Reversed account sync'
            }
          )
        : { accounts: prev.accounts, accountEvents: prev.accountEvents ?? [] };
      return {
        ...prev,
        accounts: changed.accounts,
        accountEvents: changed.accountEvents,
        ious: prev.ious.filter((i) => i.id !== id)
      };
    });
    notify('Entry removed');
  };

  const handleToggleIouSettled = (id: string) => {
    let message = 'Updated status';
    updateWorkspace((prev) => {
      const target = prev.ious.find((i) => i.id === id);
      if (!target) return prev;
      const dir = target.settled ? -1 : 1;
      const bankDelta = (target.direction === 'lent' ? 1 : -1) * target.balance * dir;
      message = target.settled
        ? `Reopened ${target.person}`
        : `Marked ${target.person} as settled`;
      const changed = applyAccountChange(
        prev.accounts,
        prev.accountEvents ?? [],
        target.linkedAccountId,
        bankDelta,
        {
          source: 'iou',
          sourceId: id,
          title: target.settled
            ? `Reopened IOU · ${target.person}`
            : target.direction === 'lent'
            ? `Settled Lent · ${target.person}`
            : `Repaid Borrowed · ${target.person}`,
          subtitle: 'Lent & Borrowed'
        }
      );
      return {
        ...prev,
        accounts: changed.accounts,
        accountEvents: changed.accountEvents,
        ious: prev.ious.map((i) => (i.id === id ? { ...i, settled: !i.settled } : i))
      };
    });
    notify(message);
  };

  const handlePartialPayIou = (id: string, amount: number, accountId?: string) => {
    updateWorkspace((prev) => {
      const target = prev.ious.find((i) => i.id === id);
      if (!target) return prev;
      const applied = Math.min(target.balance, amount);
      const bankDelta = target.direction === 'lent' ? applied : -applied;
      const changed = applyAccountChange(
        prev.accounts,
        prev.accountEvents ?? [],
        accountId,
        bankDelta,
        {
          source: 'iou',
          sourceId: id,
          title:
            target.direction === 'lent'
              ? `Received from ${target.person}`
              : `Paid ${target.person}`,
          subtitle: 'Partial IOU payment'
        }
      );

      return {
        ...prev,
        accounts: changed.accounts,
        accountEvents: changed.accountEvents,
        ious: prev.ious.map((i) => {
          if (i.id !== id) return i;
          const nextBal = Math.max(0, Number((i.balance - applied).toFixed(3)));
          return {
            ...i,
            balance: nextBal,
            settled: nextBal <= 0.0001
          };
        })
      };
    });
    notify('Partial payment saved');
  };

  const handleToggleDuePaid = (ev: DueEvent) => {
    const monthKey = getMonthKey(
      Number(ev.dueDateIso.slice(0, 4)),
      Number(ev.dueDateIso.slice(5, 7)) - 1
    );
    const direction = ev.isPaid ? -1 : 1; // 1 = marking paid, -1 = unmarking

    updateWorkspace((prev) => {
      let nextAccounts = prev.accounts;
      let nextEvents = prev.accountEvents ?? [];
      if (ev.linkedAccountId) {
        const bankDelta = (ev.isReceivable ? 1 : -1) * ev.amount * direction;
        const changed = applyAccountChange(
          prev.accounts,
          nextEvents,
          ev.linkedAccountId,
          bankDelta,
          {
            source: ev.sourceType,
            sourceId: ev.sourceId,
            title: ev.isPaid ? `Unmarked · ${ev.title}` : ev.title,
            subtitle: ev.isPaid
              ? `Reverted ${ev.categoryLabel}`
              : `${ev.categoryLabel} ${ev.isReceivable ? 'settled' : 'paid'}`
          }
        );
        nextAccounts = changed.accounts;
        nextEvents = changed.accountEvents;
      }

      if (ev.sourceType === 'loan') {
        return {
          ...prev,
          accounts: nextAccounts,
          accountEvents: nextEvents,
          loans: prev.loans.map((l) => {
            if (l.id !== ev.sourceId) return l;
            const has = l.paidPeriods.includes(monthKey);
            const monthlyInt = l.balance * (l.interestRate / 12 / 100);
            const principalPortion = Math.max(0, ev.amount - (direction === 1 ? monthlyInt : 0));
            return {
              ...l,
              balance: Math.max(
                0,
                Number((l.balance - principalPortion * direction).toFixed(3))
              ),
              paidPeriods: has
                ? l.paidPeriods.filter((p) => p !== monthKey)
                : [...l.paidPeriods, monthKey]
            };
          })
        };
      }
      if (ev.sourceType === 'card') {
        let nextCardEvents = prev.cardEvents ?? [];
        const nextCards = prev.cards.map((c) => {
          if (c.id !== ev.sourceId) return c;
          const has = c.paidPeriods.includes(monthKey);
          const nextBal = Math.max(0, Number((c.balance - ev.amount * direction).toFixed(3)));
          const actualDelta = Number((nextBal - c.balance).toFixed(3));
          if (actualDelta !== 0) {
            const accName = ev.linkedAccountId
              ? prev.accounts.find((a) => a.id === ev.linkedAccountId)?.name
              : undefined;
            nextCardEvents = [
              {
                id: newId('cev'),
                cardId: c.id,
                source: 'due_paid',
                title: ev.isPaid ? 'Unmarked Min Due' : 'Min Due Paid',
                subtitle: accName ? `Via ${accName}` : 'Monthly due',
                delta: actualDelta,
                date: toIsoDate(today),
                createdAt: new Date().toISOString(),
                balanceAfter: nextBal
              },
              ...nextCardEvents
            ];
          }
          return {
            ...c,
            balance: nextBal,
            paidPeriods: has
              ? c.paidPeriods.filter((p) => p !== monthKey)
              : [...c.paidPeriods, monthKey]
          };
        });
        return {
          ...prev,
          accounts: nextAccounts,
          accountEvents: nextEvents,
          cardEvents: nextCardEvents,
          cards: nextCards
        };
      }
      if (ev.sourceType === 'chitty') {
        return {
          ...prev,
          accounts: nextAccounts,
          accountEvents: nextEvents,
          chitties: prev.chitties.map((ch) => {
            if (ch.id !== ev.sourceId) return ch;
            const has = ch.paidPeriods.includes(monthKey);
            return {
              ...ch,
              paidMonths: has
                ? Math.max(0, ch.paidMonths - 1)
                : Math.min(ch.totalMonths, ch.paidMonths + 1),
              paidPeriods: has
                ? ch.paidPeriods.filter((p) => p !== monthKey)
                : [...ch.paidPeriods, monthKey]
            };
          })
        };
      }
      if (ev.sourceType === 'paylater') {
        return {
          ...prev,
          accounts: nextAccounts,
          accountEvents: nextEvents,
          payLaters: prev.payLaters.map((p) =>
            p.id === ev.sourceId ? { ...p, paid: !p.paid } : p
          )
        };
      }
      if (ev.sourceType === 'bill') {
        return {
          ...prev,
          accounts: nextAccounts,
          accountEvents: nextEvents,
          recurringBills: (prev.recurringBills ?? []).map((b) => {
            if (b.id !== ev.sourceId) return b;
            const has = b.paidPeriods.includes(monthKey);
            return {
              ...b,
              paidPeriods: has
                ? b.paidPeriods.filter((p) => p !== monthKey)
                : [...b.paidPeriods, monthKey]
            };
          })
        };
      }
      return {
        ...prev,
        accounts: nextAccounts,
        accountEvents: nextEvents,
        ious: prev.ious.map((i) =>
          i.id === ev.sourceId ? { ...i, settled: !i.settled } : i
        )
      };
    });

    notify(
      ev.isPaid
        ? `Unmarked ${ev.title}`
        : `Marked ${ev.title} as ${ev.isReceivable ? 'settled' : 'paid'}`
    );
  };

  const handleToggleAppLock = async () => {
    const available = await isPhoneLockAvailable();
    if (!available) {
      notify('Set a Fingerprint, Face, or PIN lock on your phone first (APK only)');
      return;
    }
    const nextEnabled = !state.appLockEnabled;
    const auth = await authenticateWithPhoneLock(
      nextEnabled ? 'Enable Plan My Money Lock' : 'Disable Plan My Money Lock',
      'Verify with your phone fingerprint, face, PIN or pattern'
    );
    if (!auth.ok) {
      notify(auth.error ?? 'Verification cancelled');
      return;
    }
    setState((prev) => ({ ...prev, appLockEnabled: nextEnabled }));
    notify(nextEnabled ? 'Phone lock enabled' : 'Phone lock disabled');
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center overflow-x-hidden">
      {locked && <LockScreen onUnlocked={() => setLocked(false)} />}
      <div className="w-full max-w-md min-w-0 min-h-screen flex flex-col relative overflow-x-hidden">
        {/* Header */}
        <header
          className="sticky top-0 z-30 w-full px-3.5 pb-2.5 border-b backdrop-blur-md no-print"
          style={{
            paddingTop: 'max(12px, env(safe-area-inset-top))',
            background: 'color-mix(in srgb, var(--bg) 90%, transparent)',
            borderColor: 'var(--border)'
          }}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
            >
              <img src="/icon.svg" alt="Plan My Money" className="w-9 h-9 rounded-xl shrink-0" />
              <div className="min-w-0">
                <div className="text-[15.5px] font-extrabold tracking-tight leading-tight truncate">
                  Plan My Money
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                  {currency === 'BHD' ? 'Bahrain · BHD' : 'India · INR'}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Isolated Workspace Switcher */}
              <div
                className="flex p-0.5 rounded-full border text-[11px] font-bold"
                style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
              >
                <button
                  type="button"
                  onClick={() => switchCurrency('INR')}
                  className="px-2.5 py-1 rounded-full transition cursor-pointer whitespace-nowrap"
                  style={{
                    background: currency === 'INR' ? 'var(--accent)' : 'transparent',
                    color: currency === 'INR' ? 'var(--accent-fg)' : 'var(--muted)'
                  }}
                >
                  INR ₹
                </button>
                <button
                  type="button"
                  onClick={() => switchCurrency('BHD')}
                  className="px-2.5 py-1 rounded-full transition cursor-pointer whitespace-nowrap"
                  style={{
                    background: currency === 'BHD' ? 'var(--accent)' : 'transparent',
                    color: currency === 'BHD' ? 'var(--accent-fg)' : 'var(--muted)'
                  }}
                >
                  BHD
                </button>
              </div>

              {state.appLockEnabled && (
                <button
                  type="button"
                  onClick={() => setLocked(true)}
                  className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--accent-bright)'
                  }}
                  title="Lock app now"
                >
                  <Lock size={15} />
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    theme: prev.theme === 'dark' ? 'light' : 'dark'
                  }))
                }
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-bright)'
                }}
                title="Toggle light/dark mode"
              >
                {state.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>

          {/* Top Segmented Tabs */}
          <nav className="flex gap-1.5 mt-2.5 w-full overflow-x-auto no-scrollbar">
            {TOP_TABS.map((t) => {
              const isActive = activeView === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveView(t.id)}
                  className="px-3 py-1.5 rounded-lg text-[11.5px] font-bold whitespace-nowrap border transition cursor-pointer shrink-0"
                  style={{
                    background: isActive ? 'rgba(34, 197, 94, 0.16)' : 'var(--surface)',
                    color: isActive ? 'var(--accent-bright)' : 'var(--muted)',
                    borderColor: isActive ? 'var(--border-strong)' : 'var(--border)'
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full min-w-0 px-3.5 pt-3 pb-24">
          {activeView === 'dashboard' && (
            <DashboardScreen
              ws={ws}
              currency={currency}
              today={today}
              onNavigate={setActiveView}
              onOpenTransfer={() => {
                setAccountsInitialAction('transfer');
                setActiveView('accounts');
              }}
              onToggleDuePaid={handleToggleDuePaid}
              onSaveTransaction={handleSaveTransaction}
            />
          )}

          {activeView === 'spends' && (
            <SpendsScreen
              ws={ws}
              currency={currency}
              today={today}
              onSaveTransaction={handleSaveTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onUpdateBudgetSettings={(
                monthlyIncome: number,
                categoryBudgets: Partial<Record<ExpenseCategory, number>>
              ) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  monthlyIncome,
                  categoryBudgets
                }));
                notify('Monthly income & budgets updated');
              }}
            />
          )}

          {activeView === 'goals' && (
            <GoalsScreen
              ws={ws}
              currency={currency}
              today={today}
              onUpdateGoalSettings={(budget: number, algorithm: GoalAlgorithm) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  goalMonthlyBudget: budget,
                  goalAlgorithm: algorithm
                }))
              }
              onSaveGoal={(goal: GoalItem) => {
                updateWorkspace((prev) => ({ ...prev, goals: upsertById(prev.goals, goal) }));
                notify(`Saved goal: ${goal.name}`);
              }}
              onDeleteGoal={(id: string) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  goals: prev.goals.filter((g) => g.id !== id)
                }));
                notify('Goal deleted');
              }}
              onContributeGoal={handleContributeGoal}
            />
          )}

          {activeView === 'accounts' && (
            <AccountsScreen
              ws={ws}
              currency={currency}
              today={today}
              initialAction={accountsInitialAction}
              onClearInitialAction={() => setAccountsInitialAction(null)}
              onSaveAccount={handleSaveAccount}
              onDeleteAccount={handleDeleteAccount}
              onTransferBalance={handleTransferBalance}
              onDeleteTransfer={handleDeleteTransfer}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeView === 'calendar' && (
            <CalendarScreen
              ws={ws}
              currency={currency}
              today={today}
              onToggleDuePaid={handleToggleDuePaid}
            />
          )}

          {activeView === 'plan' && (
            <PayoffPlanScreen
              ws={ws}
              currency={currency}
              today={today}
              onUpdatePlan={(extra: number, strategy: PayoffStrategy) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  payoffExtra: extra,
                  payoffStrategy: strategy
                }))
              }
            />
          )}

          {activeView === 'emi' && <EmiCalcScreen key={currency} currency={currency} />}

          {activeView === 'loans' && (
            <LoansScreen
              ws={ws}
              currency={currency}
              today={today}
              onSaveLoan={(loan: LoanItem) => {
                updateWorkspace((prev) => ({ ...prev, loans: upsertById(prev.loans, loan) }));
                notify(`Saved ${loan.name}`);
              }}
              onDeleteLoan={(id: string) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  loans: prev.loans.filter((l) => l.id !== id)
                }));
                notify('Loan deleted');
              }}
            />
          )}

          {activeView === 'cards' && (
            <CardsScreen
              ws={ws}
              currency={currency}
              today={today}
              onSaveCard={handleSaveCard}
              onDeleteCard={handleDeleteCard}
              onPayCard={handlePayCard}
            />
          )}

          {activeView === 'chitty' && (
            <ChittyScreen
              ws={ws}
              currency={currency}
              onSaveChitty={(chitty: ChittyItem) => {
                updateWorkspace((prev) => ({ ...prev, chitties: upsertById(prev.chitties, chitty) }));
                notify(`Saved ${chitty.name}`);
              }}
              onDeleteChitty={(id: string) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  chitties: prev.chitties.filter((c) => c.id !== id)
                }));
                notify('Chitty removed');
              }}
            />
          )}

          {activeView === 'paylater' && (
            <PayLaterScreen
              ws={ws}
              currency={currency}
              today={today}
              onSavePayLater={(item: PayLaterItem) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  payLaters: upsertById(prev.payLaters, item)
                }));
                notify(`Saved ${item.title}`);
              }}
              onDeletePayLater={(id: string) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  payLaters: prev.payLaters.filter((p) => p.id !== id)
                }));
                notify('Pay Later removed');
              }}
              onTogglePaid={(id: string) => {
                const pl = ws.payLaters.find((p) => p.id === id);
                if (!pl) return;
                const dir = pl.paid ? -1 : 1;
                updateWorkspace((prev) => {
                  const changed = applyAccountChange(
                    prev.accounts,
                    prev.accountEvents ?? [],
                    pl.linkedAccountId,
                    -pl.amount * dir,
                    {
                      source: 'paylater',
                      sourceId: id,
                      title: pl.paid ? `Unmarked · ${pl.title}` : pl.title,
                      subtitle: pl.paid ? 'Reverted Pay Later' : pl.provider
                    }
                  );
                  return {
                    ...prev,
                    accounts: changed.accounts,
                    accountEvents: changed.accountEvents,
                    payLaters: prev.payLaters.map((p) =>
                      p.id === id ? { ...p, paid: !p.paid } : p
                    )
                  };
                });
              }}
              onSaveBill={(bill: RecurringBillItem) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  recurringBills: upsertById(prev.recurringBills ?? [], bill)
                }));
                notify(`Saved ${bill.title}`);
              }}
              onDeleteBill={(id: string) => {
                updateWorkspace((prev) => ({
                  ...prev,
                  recurringBills: (prev.recurringBills ?? []).filter((b) => b.id !== id)
                }));
                notify('Recurring bill removed');
              }}
              onToggleBillPaid={(id: string) => {
                const bill = (ws.recurringBills ?? []).find((b) => b.id === id);
                if (!bill) return;
                const monthKey = getMonthKey(today.getFullYear(), today.getMonth());
                const wasPaid = bill.paidPeriods.includes(monthKey);
                const dir = wasPaid ? -1 : 1;
                updateWorkspace((prev) => {
                  const changed = applyAccountChange(
                    prev.accounts,
                    prev.accountEvents ?? [],
                    bill.linkedAccountId,
                    -bill.amount * dir,
                    {
                      source: 'bill',
                      sourceId: id,
                      title: wasPaid ? `Unmarked · ${bill.title}` : bill.title,
                      subtitle: wasPaid ? `Reverted ${bill.category}` : `${bill.category} paid`
                    }
                  );
                  return {
                    ...prev,
                    accounts: changed.accounts,
                    accountEvents: changed.accountEvents,
                    recurringBills: (prev.recurringBills ?? []).map((b) =>
                      b.id === id
                        ? {
                            ...b,
                            paidPeriods: wasPaid
                              ? b.paidPeriods.filter((p) => p !== monthKey)
                              : [...b.paidPeriods, monthKey]
                          }
                        : b
                    )
                  };
                });
              }}
            />
          )}

          {activeView === 'ious' && (
            <IousScreen
              ws={ws}
              currency={currency}
              today={today}
              onSaveIou={handleSaveIou}
              onDeleteIou={handleDeleteIou}
              onToggleSettled={handleToggleIouSettled}
              onPartialPayIou={handlePartialPayIou}
            />
          )}

          {activeView === 'backup' && (
            <BackupScreen
              state={state}
              currency={currency}
              onBackupDownloaded={() =>
                setState((prev) => ({ ...prev, lastBackupAt: new Date().toISOString() }))
              }
              onRestoreState={(next) => setState(next)}
              onLoadSampleData={() =>
                setState((prev) => ({
                  ...createSampleAppState(today),
                  activeWorkspace: prev.activeWorkspace,
                  theme: prev.theme,
                  notificationsEnabled: prev.notificationsEnabled,
                  dailyCheckinsEnabled: prev.dailyCheckinsEnabled,
                  reminderHour: prev.reminderHour,
                  appLockEnabled: prev.appLockEnabled
                }))
              }
              onClearCurrentWorkspace={() =>
                updateWorkspace(() => createEmptyWorkspace())
              }
              onUpdateNotificationSettings={(enabled, dailyCheckins, hour) => {
                const nextState: AppState = {
                  ...state,
                  notificationsEnabled: enabled,
                  dailyCheckinsEnabled: dailyCheckins,
                  reminderHour: hour
                };
                setState(nextState);
                void syncLocalDueNotifications(nextState, enabled || dailyCheckins).then((res) => {
                  if (!enabled && !dailyCheckins) {
                    notify('All reminders turned off');
                  } else if (res.native && res.permission !== 'granted') {
                    notify('Enable notifications in Android settings');
                  } else {
                    notify(`Updated (${res.count} due + ${res.dailyCount}/day check-ins)`);
                  }
                });
              }}
              onToggleAppLock={() => void handleToggleAppLock()}
              onLockNow={() => setLocked(true)}
              onNotify={notify}
            />
          )}
        </main>

        {/* Universal Floating Quick-Add Button */}
        {activeView !== 'backup' && (
          <button
            type="button"
            onClick={() => setFabOpen(true)}
            className="fixed bottom-20 right-4 sm:right-[calc(50%-13rem+1rem)] z-30 w-12 h-12 rounded-full shadow-xl flex items-center justify-center cursor-pointer transition active:scale-95 no-print"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            title="Quick Add Spend or Income"
          >
            <Plus size={22} />
          </button>
        )}

        <QuickEntryModal
          open={fabOpen}
          currency={currency}
          accounts={ws.accounts}
          cards={ws.cards}
          today={today}
          onClose={() => setFabOpen(false)}
          onSave={handleSaveTransaction}
        />

        {/* Toast Feedback */}
        {toast && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-full text-xs font-bold shadow-lg border no-print"
            style={{
              background: 'var(--hero-from)',
              borderColor: 'var(--border-strong)',
              color: '#FFFFFF'
            }}
          >
            {toast}
          </div>
        )}

        {/* Fixed Bottom Navigation */}
        <nav
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 grid grid-cols-6 border-t px-1 pt-2.5 backdrop-blur-md no-print"
          style={{
            paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
            background: 'color-mix(in srgb, var(--surface) 95%, transparent)',
            borderColor: 'var(--border)'
          }}
        >
          {BOTTOM_TABS.map((t) => {
            const Icon = t.icon;
            const isActive = activeView === t.id;
            const showBackupDot =
              t.id === 'backup' &&
              (!state.lastBackupAt ||
                Date.now() - new Date(state.lastBackupAt).getTime() > 7 * 24 * 60 * 60 * 1000);

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveView(t.id)}
                className="flex flex-col items-center justify-center gap-1 cursor-pointer transition relative"
                style={{ color: isActive ? 'var(--accent-bright)' : 'var(--muted)' }}
              >
                <div className="relative">
                  <Icon size={19} />
                  {showBackupDot && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-amber-400" />
                  )}
                </div>
                <span className={`text-[10.5px] ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                  {t.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default App;
