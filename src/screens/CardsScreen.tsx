import React, { useState } from 'react';
import { Plus, Pencil, Trash2, CreditCard, ShieldCheck } from 'lucide-react';
import type { CreditCardItem, CurrencyCode, WorkspaceData } from '../types';
import { formatMoney, newId } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

export const CardsScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  onSaveCard: (card: CreditCardItem) => void;
  onDeleteCard: (id: string) => void;
  onPayCard: (cardId: string, amount: number, accountId?: string) => void;
}> = ({ ws, currency, onSaveCard, onDeleteCard, onPayCard }) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CreditCardItem | null>(null);
  const [payingCard, setPayingCard] = useState<CreditCardItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payAccountId, setPayAccountId] = useState('');

  const [name, setName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [balance, setBalance] = useState('');
  const [limit, setLimit] = useState('');
  const [minDuePercent, setMinDuePercent] = useState('5');
  const [apr, setApr] = useState(currency === 'BHD' ? '24' : '36');
  const [dueDay, setDueDay] = useState('18');
  const [linkedAccountId, setLinkedAccountId] = useState('');

  const accountMap = new Map(ws.accounts.map((a) => [a.id, a]));

  const openAdd = () => {
    setEditing(null);
    setName('');
    setIssuer('');
    setBalance('');
    setLimit('');
    setMinDuePercent('5');
    setApr(currency === 'BHD' ? '24' : '36');
    setDueDay('18');
    setLinkedAccountId(ws.accounts[0]?.id ?? '');
    setOpen(true);
  };

  const openEdit = (c: CreditCardItem) => {
    setEditing(c);
    setName(c.name);
    setIssuer(c.issuer);
    setBalance(String(c.balance));
    setLimit(String(c.limit));
    setMinDuePercent(String(c.minDuePercent));
    setApr(String(c.apr));
    setDueDay(String(c.dueDay));
    setLinkedAccountId(c.linkedAccountId ?? '');
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveCard({
      id: editing?.id ?? newId('card'),
      name: name.trim(),
      issuer: issuer.trim() || 'Bank Card',
      balance: Math.max(0, Number(balance) || 0),
      limit: Math.max(1, Number(limit) || 1),
      minDuePercent: Math.max(1, Math.min(100, Number(minDuePercent) || 5)),
      apr: Math.max(0, Number(apr) || 0),
      dueDay: Math.max(1, Math.min(31, Number(dueDay) || 18)),
      linkedAccountId: linkedAccountId || undefined,
      paidPeriods: editing?.paidPeriods ?? []
    });
    setOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">Credit Cards ({currency})</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Track bill utilization and keep every card under 30%.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Add card
        </button>
      </div>

      {ws.cards.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center border text-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          No {currency} credit cards added yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {ws.cards.map((c) => {
            const pct = c.limit > 0 ? Math.min(100, Math.round((c.balance / c.limit) * 100)) : 0;
            const minDue = c.balance * (c.minDuePercent / 100);
            const barColor = pct > 60 ? '#F87171' : pct > 30 ? '#FBBF24' : '#4ADE80';
            const acc = c.linkedAccountId ? accountMap.get(c.linkedAccountId) : undefined;

            return (
              <div
                key={c.id}
                className="rounded-2xl p-3.5 border space-y-2.5"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: 'var(--surface-2)', color: 'var(--accent-bright)' }}
                    >
                      <CreditCard size={18} />
                    </div>
                    <div>
                      <div className="text-sm font-bold">{c.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {c.issuer} · Due on {c.dueDay}
                        {acc ? ` · ${acc.name}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCard(c.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Current bill</div>
                    <div className="font-extrabold tabular">{formatMoney(c.balance, currency)}</div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Minimum due</div>
                    <div className="font-bold tabular">{formatMoney(minDue, currency)}</div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Limit</div>
                    <div className="font-bold tabular">{formatMoney(c.limit, currency)}</div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-bold" style={{ color: barColor }}>
                      {pct}% used {pct > 30 ? '· Above 30% target' : '· Healthy'}
                    </span>
                    <span style={{ color: 'var(--muted)' }}>{c.apr}% APR</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                  </div>
                </div>

                {c.balance > 0 && (
                  <div className="pt-2 border-t flex justify-end" style={{ borderColor: 'var(--border)' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setPayingCard(c);
                        setPayAmount(currency === 'BHD' ? c.balance.toFixed(3) : String(Math.round(c.balance)));
                        setPayAccountId(c.linkedAccountId ?? ws.accounts[0]?.id ?? '');
                      }}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer"
                      style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                    >
                      + Pay Bill / Partial
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Credit Card Tips */}
      <div
        className="rounded-2xl p-3.5 border space-y-2"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent-bright)' }}>
          <ShieldCheck size={15} /> Credit card tips
        </div>
        <ul className="space-y-1.5 text-[11px] list-disc pl-4" style={{ color: 'var(--muted)' }}>
          <li>Pay the total due, not just the minimum, by the due date to avoid steep interest.</li>
          <li>Interest-free days only apply when you clear the full statement every month.</li>
          <li>Keep card utilization under 30% of its limit to protect your credit score.</li>
          <li>Avoid cash withdrawals on credit cards—interest starts from day one.</li>
        </ul>
      </div>

      <ModalSheet
        open={open}
        title={editing ? 'Edit Credit Card' : `Add ${currency} Credit Card`}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <Field label="Card Name">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder={currency === 'BHD' ? 'e.g. CrediMax Gold' : 'e.g. HDFC Millennia'}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Issuer">
            <input
              className={inputClass}
              style={inputStyle}
              placeholder="Bank or Card Issuer"
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label={`Current Bill (${currency})`}>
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
            <Field label={`Credit Limit (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="1"
                className={inputClass}
                style={inputStyle}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Min Due %">
              <input
                type="number"
                min="1"
                max="100"
                className={inputClass}
                style={inputStyle}
                value={minDuePercent}
                onChange={(e) => setMinDuePercent(e.target.value)}
              />
            </Field>
            <Field label="APR %">
              <input
                type="number"
                min="0"
                step="0.5"
                className={inputClass}
                style={inputStyle}
                value={apr}
                onChange={(e) => setApr(e.target.value)}
              />
            </Field>
            <Field label="Due Day">
              <input
                type="number"
                min="1"
                max="31"
                className={inputClass}
                style={inputStyle}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Pay From Bank Account (Optional)">
            <select
              className={inputClass}
              style={inputStyle}
              value={linkedAccountId}
              onChange={(e) => setLinkedAccountId(e.target.value)}
            >
              <option value="">Not linked</option>
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          </Field>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-2 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editing ? 'Save Changes' : 'Add Credit Card'}
          </button>
        </form>
      </ModalSheet>

      <ModalSheet
        open={Boolean(payingCard)}
        title={payingCard ? `Pay ${payingCard.name}` : 'Pay Card'}
        onClose={() => setPayingCard(null)}
      >
        {payingCard && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const num = Math.max(0, Number(payAmount) || 0);
              if (num <= 0) return;
              onPayCard(payingCard.id, num, payAccountId || undefined);
              setPayingCard(null);
            }}
          >
            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => {
                  const min = payingCard.balance * (payingCard.minDuePercent / 100);
                  setPayAmount(currency === 'BHD' ? min.toFixed(3) : String(Math.round(min)));
                }}
                className="flex-1 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                Min Due
              </button>
              <button
                type="button"
                onClick={() =>
                  setPayAmount(
                    currency === 'BHD'
                      ? payingCard.balance.toFixed(3)
                      : String(Math.round(payingCard.balance))
                  )
                }
                className="flex-1 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                style={{ background: 'var(--surface-2)', borderColor: 'var(--border-strong)', color: 'var(--accent-bright)' }}
              >
                Full Bill
              </button>
            </div>
            <Field label={`Payment Amount (${currency})`}>
              <input
                required
                autoFocus
                type="number"
                inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
                step={currency === 'BHD' ? '0.001' : '1'}
                min={currency === 'BHD' ? '0.001' : '1'}
                className={`${inputClass} text-lg font-extrabold tabular`}
                style={inputStyle}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </Field>
            <Field label="Deduct From Bank Account (Optional)">
              <select
                className={inputClass}
                style={inputStyle}
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
              >
                <option value="">Update card bill only</option>
                {ws.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatMoney(a.balance, currency)})
                  </option>
                ))}
              </select>
            </Field>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl font-bold text-sm mt-1 cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Record Card Payment
            </button>
          </form>
        )}
      </ModalSheet>
    </div>
  );
};
