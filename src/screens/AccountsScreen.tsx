import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ArrowLeftRight,
  ArrowUpDown,
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  History,
  Search
} from 'lucide-react';
import type { BankAccount, CurrencyCode, WorkspaceData } from '../types';
import { getAccountCoverage } from '../utils/calculations';
import {
  buildAccountHistory,
  getActivityKindLabel,
  type UnifiedAccountEntry
} from '../utils/accountHistory';
import { formatDateShort, formatMoney, newId, toIsoDate } from '../utils/format';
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
  initialAction?: 'transfer' | null;
  onClearInitialAction?: () => void;
  onSaveAccount: (acc: BankAccount) => void;
  onDeleteAccount: (id: string) => void;
  onTransferBalance: (input: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    date: string;
    note?: string;
  }) => boolean;
  onDeleteTransfer: (transferId: string) => void;
  onDeleteTransaction?: (txId: string) => void;
}> = ({
  ws,
  currency,
  today,
  initialAction = null,
  onClearInitialAction,
  onSaveAccount,
  onDeleteAccount,
  onTransferBalance,
  onDeleteTransfer
}) => {
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountType, setAccountType] = useState<BankAccount['accountType']>('Savings');
  const [balance, setBalance] = useState('0');
  const [last4, setLast4] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  // Self Balance Transfer modal state
  const [transferOpen, setTransferOpen] = useState(false);
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDate, setTransferDate] = useState(() => toIsoDate(today));
  const [transferNote, setTransferNote] = useState('');

  // History drill-down state
  const [historyMode, setHistoryMode] = useState(false);
  const [historyAccountId, setHistoryAccountId] = useState<string>('all');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'in' | 'out' | 'transfers'>('all');
  const [historySearch, setHistorySearch] = useState('');

  const coverages = getAccountCoverage(ws, today.getFullYear(), today.getMonth(), today);
  const coverageMap = new Map(coverages.map((c) => [c.account.id, c]));
  const accountMap = useMemo(
    () => new Map(ws.accounts.map((a) => [a.id, a])),
    [ws.accounts]
  );
  const totalCash = ws.accounts.reduce((s, a) => s + a.balance, 0);
  const totalLinkedDues = coverages.reduce((s, c) => s + c.dueThisMonth, 0);

  const allHistory = useMemo(() => buildAccountHistory(ws), [ws]);

  const entryCountByAccount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allHistory) {
      counts.set(item.accountId, (counts.get(item.accountId) ?? 0) + 1);
    }
    return counts;
  }, [allHistory]);

  const openTransfer = (preferredFromId?: string) => {
    if (ws.accounts.length < 2) return;
    const defaultFrom =
      preferredFromId && accountMap.has(preferredFromId)
        ? preferredFromId
        : ws.accounts[0].id;
    const shortfallAcc = coverages.find(
      (c) => c.shortfall > 0 && c.account.id !== defaultFrom
    )?.account.id;
    const defaultTo =
      shortfallAcc ?? ws.accounts.find((a) => a.id !== defaultFrom)?.id ?? '';
    setFromAccountId(defaultFrom);
    setToAccountId(defaultTo);
    setTransferAmount('');
    setTransferDate(toIsoDate(today));
    setTransferNote('');
    setTransferOpen(true);
  };

  useEffect(() => {
    if (initialAction === 'transfer') {
      if (ws.accounts.length >= 2) {
        openTransfer();
      }
      onClearInitialAction?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAction]);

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

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(0, Number(transferAmount) || 0);
    if (num <= 0) return;
    const ok = onTransferBalance({
      fromAccountId,
      toAccountId,
      amount: num,
      date: transferDate,
      note: transferNote
    });
    if (ok) {
      setTransferOpen(false);
    }
  };

  const handleSwapAccounts = () => {
    setFromAccountId(toAccountId);
    setToAccountId(fromAccountId);
  };

  const openAccountHistory = (accId: string | 'all') => {
    setHistoryAccountId(accId);
    setHistoryFilter('all');
    setHistorySearch('');
    setHistoryMode(true);
  };

  // Computed values for Transfer modal
  const fromAcc = accountMap.get(fromAccountId);
  const toAcc = accountMap.get(toAccountId);
  const toCoverage = toAcc ? coverageMap.get(toAcc.id) : undefined;
  const parsedTransferAmt = Math.max(0, Number(transferAmount) || 0);
  const insufficientBalance =
    Boolean(fromAcc) && parsedTransferAmt > (fromAcc?.balance ?? 0) + 0.0001;
  const canSubmitTransfer =
    Boolean(fromAcc && toAcc) &&
    fromAccountId !== toAccountId &&
    parsedTransferAmt > 0 &&
    !insufficientBalance;

  // Computed values for History view
  const todayIso = toIsoDate(today);
  const yestDate = new Date(today);
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterdayIso = toIsoDate(yestDate);

  const formatGroupDate = (iso: string) => {
    if (iso === todayIso) return 'Today';
    if (iso === yesterdayIso) return 'Yesterday';
    return formatDateShort(iso);
  };

  const scopedHistory = useMemo(() => {
    if (historyAccountId === 'all') return allHistory;
    return allHistory.filter((item) => item.accountId === historyAccountId);
  }, [allHistory, historyAccountId]);

  const totalIn = useMemo(
    () => scopedHistory.filter((e) => e.delta > 0).reduce((s, e) => s + e.delta, 0),
    [scopedHistory]
  );
  const totalOut = useMemo(
    () => scopedHistory.filter((e) => e.delta < 0).reduce((s, e) => s + Math.abs(e.delta), 0),
    [scopedHistory]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return scopedHistory.filter((e) => {
      if (historyFilter === 'in' && e.delta <= 0) return false;
      if (historyFilter === 'out' && e.delta >= 0) return false;
      if (
        historyFilter === 'transfers' &&
        e.kind !== 'transfer_in' &&
        e.kind !== 'transfer_out'
      ) {
        return false;
      }
      if (!q) return true;
      const accName = accountMap.get(e.accountId)?.name.toLowerCase() ?? '';
      return (
        e.title.toLowerCase().includes(q) ||
        (e.subtitle?.toLowerCase().includes(q) ?? false) ||
        (e.note?.toLowerCase().includes(q) ?? false) ||
        getActivityKindLabel(e.kind).toLowerCase().includes(q) ||
        accName.includes(q)
      );
    });
  }, [scopedHistory, historyFilter, historySearch, accountMap]);

  const groupedHistory = useMemo(() => {
    const map = new Map<string, UnifiedAccountEntry[]>();
    for (const item of filteredHistory) {
      const arr = map.get(item.date) ?? [];
      arr.push(item);
      map.set(item.date, arr);
    }
    return map;
  }, [filteredHistory]);

  const selectedHistoryAcc =
    historyAccountId !== 'all' ? accountMap.get(historyAccountId) : undefined;

  const renderEntryRow = (entry: UnifiedAccountEntry, compact = false) => {
    const isCredit = entry.delta > 0;
    const isTransfer = entry.kind === 'transfer_in' || entry.kind === 'transfer_out';
    const acc = accountMap.get(entry.accountId);

    const iconBg = isTransfer
      ? 'rgba(56, 189, 248, 0.14)'
      : isCredit
      ? 'rgba(74, 222, 128, 0.14)'
      : 'rgba(248, 113, 113, 0.14)';
    const iconColor = isTransfer
      ? '#38BDF8'
      : isCredit
      ? 'var(--accent-bright)'
      : 'var(--danger)';

    return (
      <div
        key={entry.id}
        className="rounded-xl p-2.5 border flex items-center justify-between gap-2"
        style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: iconBg, color: iconColor }}
          >
            {isTransfer ? (
              <ArrowLeftRight size={14} />
            ) : isCredit ? (
              <ArrowDownLeft size={14} />
            ) : (
              <ArrowUpRight size={14} />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">{entry.title}</div>
            <div className="text-[10.5px] flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--muted)' }}>
              <span
                className="px-1.5 py-0.2 rounded font-semibold"
                style={{ background: 'var(--surface)', color: 'var(--muted)' }}
              >
                {getActivityKindLabel(entry.kind)}
              </span>
              {(historyAccountId === 'all' || compact) && acc && (
                <span className="inline-flex items-center gap-1 truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full inline-block shrink-0"
                    style={{ background: acc.color }}
                  />
                  {acc.name}
                </span>
              )}
              {entry.subtitle && entry.subtitle !== 'Self Transfer' && (
                <span className="truncate">· {entry.subtitle}</span>
              )}
              {entry.note && <span className="truncate">· {entry.note}</span>}
              {compact && <span>· {formatGroupDate(entry.date)}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="text-right">
            <div
              className="text-xs font-extrabold tabular"
              style={{ color: isCredit ? 'var(--accent-bright)' : 'var(--danger)' }}
            >
              {isCredit ? '+' : '-'}
              {formatMoney(Math.abs(entry.delta), currency)}
            </div>
            {typeof entry.balanceAfter === 'number' && !compact && (
              <div className="text-[9.5px] tabular" style={{ color: 'var(--muted)' }}>
                Bal {formatMoney(entry.balanceAfter, currency)}
              </div>
            )}
          </div>
          {entry.transferId && !compact && (
            <button
              type="button"
              onClick={() => onDeleteTransfer(entry.transferId!)}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ background: 'var(--surface)', color: 'var(--danger)' }}
              title="Reverse & delete transfer"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {historyMode ? (
        <>
          {/* History Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setHistoryMode(false)}
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                title="Back to accounts"
              >
                <ArrowLeft size={15} />
              </button>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold truncate">
                  {selectedHistoryAcc ? selectedHistoryAcc.name : `${currency} Account History`}
                </h2>
                <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                  {selectedHistoryAcc
                    ? `${selectedHistoryAcc.bankName} · ${selectedHistoryAcc.accountType}${selectedHistoryAcc.last4 ? ` · •••• ${selectedHistoryAcc.last4}` : ''}`
                    : 'Spends, income, self transfers, EMIs & bill debits.'}
                </p>
              </div>
            </div>
            {ws.accounts.length >= 2 && (
              <button
                type="button"
                onClick={() => openTransfer(selectedHistoryAcc?.id)}
                className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer shrink-0"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <ArrowLeftRight size={13} /> Transfer
              </button>
            )}
          </div>

          {/* Account Filter Pills (only in All Accounts overview) */}
          {!selectedHistoryAcc && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setHistoryAccountId('all')}
                className="px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  background: historyAccountId === 'all' ? 'var(--accent)' : 'var(--surface)',
                  color: historyAccountId === 'all' ? 'var(--accent-fg)' : 'var(--muted)',
                  borderColor: historyAccountId === 'all' ? 'transparent' : 'var(--border)'
                }}
              >
                All Accounts ({allHistory.length})
              </button>
              {ws.accounts.map((acc) => {
                const active = historyAccountId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setHistoryAccountId(acc.id)}
                    className="px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                    style={{
                      background: active ? 'var(--accent)' : 'var(--surface)',
                      color: active ? 'var(--accent-fg)' : 'var(--text)',
                      borderColor: active ? 'transparent' : 'var(--border)'
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: active ? 'var(--accent-fg)' : acc.color }}
                    />
                    {acc.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Summary Strip */}
          <div
            className="rounded-2xl p-3.5 border grid grid-cols-3 gap-2"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {selectedHistoryAcc ? 'Balance' : 'Total Cash'}
              </div>
              <div className="text-sm font-extrabold tabular mt-0.5">
                {formatMoney(
                  selectedHistoryAcc ? selectedHistoryAcc.balance : totalCash,
                  currency
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                Total In (+)
              </div>
              <div className="text-sm font-extrabold tabular mt-0.5" style={{ color: 'var(--accent-bright)' }}>
                +{formatMoney(totalIn, currency)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                Total Out (-)
              </div>
              <div className="text-sm font-extrabold tabular mt-0.5" style={{ color: 'var(--danger)' }}>
                -{formatMoney(totalOut, currency)}
              </div>
            </div>
          </div>

          {/* Filter, Search & Date-Grouped Ledger */}
          <div
            className="rounded-2xl p-3.5 border space-y-3"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold">
                Transactions ({filteredHistory.length})
              </span>
              <div className="flex gap-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in', label: 'In (+)' },
                    { id: 'out', label: 'Out (-)' },
                    { id: 'transfers', label: 'Transfers' }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryFilter(f.id)}
                    className="px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer"
                    style={{
                      background: historyFilter === f.id ? 'var(--accent)' : 'var(--surface-2)',
                      color: historyFilter === f.id ? 'var(--accent-fg)' : 'var(--muted)'
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--muted)' }}
              />
              <input
                type="text"
                placeholder="Search transfer, EMI, tea, note..."
                className="w-full rounded-xl pl-8 pr-3 py-1.5 text-xs border outline-none"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)'
                }}
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
            </div>

            {filteredHistory.length === 0 ? (
              <div className="text-xs py-6 text-center" style={{ color: 'var(--muted)' }}>
                No matching account transactions recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {Array.from(groupedHistory.entries()).map(([dateIso, items]) => (
                  <div key={dateIso} className="space-y-1.5">
                    <div
                      className="text-[11px] font-bold px-0.5"
                      style={{ color: 'var(--muted)' }}
                    >
                      {formatGroupDate(dateIso)}
                    </div>
                    {items.map((entry) => renderEntryRow(entry, false))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Accounts Main Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold">{currency} Bank Accounts</h2>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Manage {currency === 'BHD' ? 'Bahrain' : 'India'} accounts, transfers & histories.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {ws.accounts.length >= 2 && (
                <button
                  type="button"
                  onClick={() => openTransfer()}
                  className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full border cursor-pointer"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--accent-bright)'
                  }}
                >
                  <ArrowLeftRight size={13} /> Transfer
                </button>
              )}
              <button
                type="button"
                onClick={openAdd}
                className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Plus size={14} /> Add
              </button>
            </div>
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
              No {currency} bank accounts added yet. Tap <strong>+ Add</strong> to start.
            </div>
          ) : (
            <div className="space-y-2.5">
              {coverages.map(({ account, dueThisMonth, remainingAfterDues, shortfall, linkedCount }) => {
                const count = entryCountByAccount.get(account.id) ?? 0;
                return (
                  <div
                    key={account.id}
                    onClick={() => openAccountHistory(account.id)}
                    className="rounded-2xl p-3.5 border space-y-2.5 cursor-pointer transition active:scale-[0.99]"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-3 h-9 rounded-full shrink-0"
                          style={{ background: account.color }}
                        />
                        <div>
                          <div className="text-sm font-bold flex items-center gap-1.5">
                            <span>{account.name}</span>
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                              style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                            >
                              {account.accountType}
                            </span>
                            <ChevronRight size={14} style={{ color: 'var(--muted)' }} />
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
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(account);
                          }}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                          title="Edit account"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAccount(account.id);
                          }}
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

                    {/* Account quick actions */}
                    <div
                      className="flex items-center gap-2 pt-2 border-t"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAccountHistory(account.id);
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
                        style={{
                          background: 'var(--surface-2)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)'
                        }}
                      >
                        <History size={12} style={{ color: 'var(--accent-bright)' }} />
                        History ({count})
                      </button>
                      {ws.accounts.length >= 2 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTransfer(account.id);
                          }}
                          className="flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            background: 'var(--surface-2)',
                            borderColor: 'var(--border)',
                            color: 'var(--accent-bright)'
                          }}
                        >
                          <ArrowLeftRight size={12} />
                          Self Transfer
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recent Account Activity Preview */}
          {ws.accounts.length > 0 && (
            <div
              className="rounded-2xl p-3.5 border space-y-2.5"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <History size={14} style={{ color: 'var(--accent-bright)' }} />
                  <span className="text-xs font-bold">Recent Account Activity</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAccountHistory('all')}
                  className="text-[11px] font-semibold cursor-pointer"
                  style={{ color: 'var(--accent-bright)' }}
                >
                  View all ({allHistory.length}) →
                </button>
              </div>
              {allHistory.length === 0 ? (
                <div className="text-xs py-2 text-center" style={{ color: 'var(--muted)' }}>
                  No bank movements yet. Log a spend, pay an EMI, or transfer between accounts.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {allHistory.slice(0, 5).map((entry) => renderEntryRow(entry, true))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Account Modal */}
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
              inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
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

      {/* Self Balance Transfer Modal */}
      <ModalSheet
        open={transferOpen}
        title={`Self Balance Transfer (${currency})`}
        onClose={() => setTransferOpen(false)}
      >
        <form onSubmit={handleTransferSubmit} className="space-y-1">
          <Field label="From Account">
            <select
              className={inputClass}
              style={inputStyle}
              value={fromAccountId}
              onChange={(e) => {
                const nextFrom = e.target.value;
                setFromAccountId(nextFrom);
                if (nextFrom === toAccountId) {
                  const other = ws.accounts.find((a) => a.id !== nextFrom);
                  if (other) setToAccountId(other.id);
                }
              }}
            >
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          </Field>

          <div className="flex justify-center -my-1 pb-1">
            <button
              type="button"
              onClick={handleSwapAccounts}
              className="px-3 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--accent-bright)'
              }}
              title="Swap source and destination accounts"
            >
              <ArrowUpDown size={12} /> Swap
            </button>
          </div>

          <Field label="To Account">
            <select
              className={inputClass}
              style={inputStyle}
              value={toAccountId}
              onChange={(e) => {
                const nextTo = e.target.value;
                setToAccountId(nextTo);
                if (nextTo === fromAccountId) {
                  const other = ws.accounts.find((a) => a.id !== nextTo);
                  if (other) setFromAccountId(other.id);
                }
              }}
            >
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          </Field>

          <Field label={`Amount (${currency})`}>
            <input
              required
              autoFocus
              type="number"
              inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
              step={currency === 'BHD' ? '0.001' : '1'}
              min={currency === 'BHD' ? '0.001' : '1'}
              placeholder={currency === 'BHD' ? '50.000' : '5000'}
              className={`${inputClass} text-lg font-extrabold tabular`}
              style={inputStyle}
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
            />
          </Field>

          {/* Quick amount helpers */}
          {(toCoverage && toCoverage.shortfall > 0) || (fromAcc && fromAcc.balance > 0) ? (
            <div className="flex flex-wrap gap-1.5 pb-2">
              {toCoverage && toCoverage.shortfall > 0 && fromAcc && fromAcc.balance >= toCoverage.shortfall && (
                <button
                  type="button"
                  onClick={() =>
                    setTransferAmount(
                      currency === 'BHD'
                        ? toCoverage.shortfall.toFixed(3)
                        : String(Math.round(toCoverage.shortfall))
                    )
                  }
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer"
                  style={{
                    background: 'rgba(251, 191, 36, 0.12)',
                    borderColor: 'rgba(251, 191, 36, 0.35)',
                    color: 'var(--warn)'
                  }}
                >
                  Cover {toAcc?.name} shortfall ({formatMoney(toCoverage.shortfall, currency)})
                </button>
              )}
              {fromAcc && fromAcc.balance > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setTransferAmount(
                      currency === 'BHD'
                        ? fromAcc.balance.toFixed(3)
                        : String(Math.floor(fromAcc.balance))
                    )
                  }
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer"
                  style={{
                    background: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)'
                  }}
                >
                  Max ({formatMoney(fromAcc.balance, currency)})
                </button>
              )}
            </div>
          ) : null}

          {insufficientBalance && fromAcc && (
            <div className="text-[11px] font-semibold pb-2" style={{ color: 'var(--danger)' }}>
              Insufficient balance in {fromAcc.name} (available {formatMoney(fromAcc.balance, currency)}).
            </div>
          )}

          {fromAcc && toAcc && fromAccountId !== toAccountId && parsedTransferAmt > 0 && !insufficientBalance && (
            <div
              className="rounded-xl p-2.5 border text-[11px] space-y-1 mb-2"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <div className="flex justify-between">
                <span style={{ color: 'var(--muted)' }}>{fromAcc.name}</span>
                <span className="font-bold tabular">
                  {formatMoney(fromAcc.balance, currency)} →{' '}
                  <span style={{ color: 'var(--danger)' }}>
                    {formatMoney(fromAcc.balance - parsedTransferAmt, currency)}
                  </span>
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--muted)' }}>{toAcc.name}</span>
                <span className="font-bold tabular">
                  {formatMoney(toAcc.balance, currency)} →{' '}
                  <span style={{ color: 'var(--accent-bright)' }}>
                    {formatMoney(toAcc.balance + parsedTransferAmt, currency)}
                  </span>
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Date">
              <input
                required
                type="date"
                className={inputClass}
                style={inputStyle}
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
              />
            </Field>
            <Field label="Note (Optional)">
              <input
                className={inputClass}
                style={inputStyle}
                placeholder="e.g. EMI cover"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
              />
            </Field>
          </div>

          <button
            type="submit"
            disabled={!canSubmitTransfer}
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {parsedTransferAmt > 0
              ? `Transfer ${formatMoney(parsedTransferAmt, currency)}`
              : 'Confirm Self Transfer'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
