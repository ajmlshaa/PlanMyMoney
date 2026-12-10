import React, { useState } from 'react';
import type { CurrencyCode } from '../types';
import { simulateEmiPrepayment } from '../utils/calculations';
import { formatMoney } from '../utils/format';
import { Field, inputClass, inputStyle } from '../components/ModalSheet';

export const EmiCalcScreen: React.FC<{ currency: CurrencyCode }> = ({ currency }) => {
  const [principal, setPrincipal] = useState(() => (currency === 'BHD' ? 2500 : 500000));
  const [rate, setRate] = useState(() => (currency === 'BHD' ? 5.5 : 9.5));
  const [tenure, setTenure] = useState(60);
  const [extraMonthly, setExtraMonthly] = useState(() => (currency === 'BHD' ? 20 : 2000));
  const [oneTime, setOneTime] = useState(() => (currency === 'BHD' ? 250 : 50000));
  const [oneTimeMonth, setOneTimeMonth] = useState(12);

  const res = simulateEmiPrepayment(principal, rate, tenure, extraMonthly, oneTime, oneTimeMonth);

  return (
    <div className="space-y-3">
      <div
        className="rounded-2xl p-3.5 border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <h2 className="text-sm font-extrabold mb-3">EMI Calculator ({currency})</h2>
        <Field label={`Loan amount (${currency})`}>
          <input
            type="number"
            min="0"
            className={`${inputClass} tabular font-bold`}
            style={inputStyle}
            value={principal}
            onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value) || 0))}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Interest rate (% per year)">
            <input
              type="number"
              min="0"
              step="0.1"
              className={`${inputClass} tabular font-bold`}
              style={inputStyle}
              value={rate}
              onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))}
            />
          </Field>
          <Field label="Tenure (months)">
            <input
              type="number"
              min="1"
              className={`${inputClass} tabular font-bold`}
              style={inputStyle}
              value={tenure}
              onChange={(e) => setTenure(Math.max(1, Number(e.target.value) || 1))}
            />
          </Field>
        </div>

        <div
          className="rounded-xl p-3 border mt-1 space-y-1.5 text-xs"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          <div className="flex justify-between items-center">
            <span style={{ color: 'var(--muted)' }}>Monthly EMI</span>
            <strong className="text-base font-extrabold tabular" style={{ color: 'var(--accent-bright)' }}>
              {formatMoney(res.monthlyEmi, currency)}
            </strong>
          </div>
          <div className="flex justify-between items-center">
            <span style={{ color: 'var(--muted)' }}>Total interest</span>
            <strong className="tabular">{formatMoney(res.baseTotalInterest, currency)}</strong>
          </div>
          <div className="flex justify-between items-center">
            <span style={{ color: 'var(--muted)' }}>Total you pay</span>
            <strong className="tabular">{formatMoney(res.baseTotalPayable, currency)}</strong>
          </div>
        </div>
      </div>

      {/* Prepayment Simulator */}
      <div
        className="rounded-2xl p-3.5 border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <h3 className="text-sm font-extrabold">What if I pay extra?</h3>
        <p className="text-[11px] mb-3" style={{ color: 'var(--muted)' }}>
          See how much interest and time you save by prepaying. EMI stays the same and the loan ends sooner.
        </p>

        <Field label={`Extra every month (${currency})`}>
          <input
            type="number"
            min="0"
            className={`${inputClass} tabular font-bold`}
            style={inputStyle}
            value={extraMonthly}
            onChange={(e) => setExtraMonthly(Math.max(0, Number(e.target.value) || 0))}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label={`One-time prepayment (${currency})`}>
            <input
              type="number"
              min="0"
              className={`${inputClass} tabular font-bold`}
              style={inputStyle}
              value={oneTime}
              onChange={(e) => setOneTime(Math.max(0, Number(e.target.value) || 0))}
            />
          </Field>
          <Field label="Month of one-time payment">
            <input
              type="number"
              min="1"
              className={`${inputClass} tabular font-bold`}
              style={inputStyle}
              value={oneTimeMonth}
              onChange={(e) => setOneTimeMonth(Math.max(1, Number(e.target.value) || 1))}
            />
          </Field>
        </div>

        <div
          className="rounded-xl p-3 border mt-1 space-y-1.5 text-xs"
          style={{
            background: 'rgba(34, 197, 94, 0.1)',
            borderColor: 'rgba(74, 222, 128, 0.35)'
          }}
        >
          <div className="flex justify-between items-center">
            <span>Loan ends in</span>
            <strong className="text-sm font-extrabold tabular">{res.newTenureMonths} months</strong>
          </div>
          <div className="flex justify-between items-center">
            <span>Months saved</span>
            <strong className="tabular text-emerald-400">{res.monthsSaved} months</strong>
          </div>
          <div className="flex justify-between items-center">
            <span>Interest saved</span>
            <strong className="tabular text-emerald-400">{formatMoney(res.interestSaved, currency)}</strong>
          </div>
        </div>
      </div>
    </div>
  );
};
