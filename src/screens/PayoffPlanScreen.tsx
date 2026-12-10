import React from 'react';
import type { CurrencyCode, PayoffStrategy, WorkspaceData } from '../types';
import { simulatePayoffPlan } from '../utils/calculations';
import { formatMoney } from '../utils/format';
import { inputClass, inputStyle } from '../components/ModalSheet';

export const PayoffPlanScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onUpdatePlan: (extra: number, strategy: PayoffStrategy) => void;
}> = ({ ws, currency, today, onUpdatePlan }) => {
  const sim = simulatePayoffPlan(ws, ws.payoffExtra, ws.payoffStrategy, today);

  return (
    <div className="space-y-3">
      {/* Controls Card */}
      <div
        className="rounded-2xl p-3.5 border space-y-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <label className="block text-xs font-bold mb-1.5">
            Extra you can pay each month ({currency})
          </label>
          <input
            type="number"
            min="0"
            step={currency === 'BHD' ? '5' : '500'}
            className={`${inputClass} tabular font-bold`}
            style={inputStyle}
            value={ws.payoffExtra}
            onChange={(e) => onUpdatePlan(Math.max(0, Number(e.target.value) || 0), ws.payoffStrategy)}
          />
        </div>

        <div>
          <div className="text-xs font-bold mb-1.5">Which debt first?</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdatePlan(ws.payoffExtra, 'avalanche')}
              className="py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer transition"
              style={{
                background: ws.payoffStrategy === 'avalanche' ? 'var(--accent)' : 'var(--surface-2)',
                color: ws.payoffStrategy === 'avalanche' ? 'var(--accent-fg)' : 'var(--text)',
                borderColor: ws.payoffStrategy === 'avalanche' ? 'transparent' : 'var(--border)'
              }}
            >
              Highest interest
            </button>
            <button
              type="button"
              onClick={() => onUpdatePlan(ws.payoffExtra, 'snowball')}
              className="py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer transition"
              style={{
                background: ws.payoffStrategy === 'snowball' ? 'var(--accent)' : 'var(--surface-2)',
                color: ws.payoffStrategy === 'snowball' ? 'var(--accent-fg)' : 'var(--text)',
                borderColor: ws.payoffStrategy === 'snowball' ? 'transparent' : 'var(--border)'
              }}
            >
              Smallest balance
            </button>
          </div>
          <p className="text-[11px] mt-1.5" style={{ color: 'var(--muted)' }}>
            {ws.payoffStrategy === 'avalanche'
              ? 'Highest interest first (avalanche) saves the most total money.'
              : 'Smallest balance first (snowball) gives faster early wins.'}
          </p>
        </div>

        <div
          className="rounded-xl p-2.5 text-[11px] border"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          Credit cards are modeled at their minimum payment (~5%/month), the worst case. Paying full bills each month avoids interest.
        </div>
      </div>

      {/* Results Hero */}
      <div
        className="rounded-2xl p-4 border text-white space-y-3"
        style={{
          background: 'linear-gradient(145deg, var(--hero-from) 0%, var(--hero-to) 100%)',
          borderColor: 'var(--border-strong)'
        }}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10.5px] uppercase font-semibold text-emerald-200/80">Debt-free by</div>
            <div className="text-2xl font-extrabold mt-0.5">{sim.debtFreeLabel}</div>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold tabular">{sim.months} months</div>
            <div className="text-[10.5px] text-emerald-200/75">
              {ws.payoffStrategy === 'avalanche' ? 'Avalanche' : 'Snowball'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-xs">
          <div>
            <div className="text-[10px] text-emerald-200/75">Extra each month</div>
            <div className="font-bold tabular mt-0.5">{formatMoney(ws.payoffExtra, currency)}</div>
          </div>
          <div>
            <div className="text-[10px] text-emerald-200/75">Total interest</div>
            <div className="font-bold tabular mt-0.5">{formatMoney(sim.totalInterest, currency)}</div>
          </div>
        </div>

        {ws.payoffExtra > 0 && (sim.interestSaved > 0 || sim.monthsSaved > 0) && (
          <div
            className="rounded-xl p-2.5 flex items-center justify-between text-xs border"
            style={{ background: 'rgba(74, 222, 128, 0.14)', borderColor: 'rgba(74, 222, 128, 0.3)' }}
          >
            <div>
              <div className="text-[10px] text-emerald-200">Interest saved with extra</div>
              <div className="font-extrabold tabular text-emerald-300">{formatMoney(sim.interestSaved, currency)}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-emerald-200">Sooner by</div>
              <div className="font-extrabold text-emerald-300">{sim.monthsSaved} months</div>
            </div>
          </div>
        )}
      </div>

      {/* Order to Clear Them */}
      <div
        className="rounded-2xl p-3.5 border space-y-2"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="text-xs font-bold">Order to clear them</div>
        {sim.payoffOrder.length === 0 ? (
          <div className="text-xs py-2" style={{ color: 'var(--muted)' }}>
            No active debts to schedule.
          </div>
        ) : (
          <div className="space-y-1.5">
            {sim.payoffOrder.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl px-3 py-2 flex items-center justify-between border"
                style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(74, 222, 128, 0.18)', color: 'var(--accent-bright)' }}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{item.name}</div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      {item.category} · {formatMoney(item.balance, currency)}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--accent-bright)' }}>
                  Cleared {item.clearedLabel}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
