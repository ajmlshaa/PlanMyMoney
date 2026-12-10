import React from 'react';
import type { CurrencyCode } from '../types';
import type { CategorySlice, PayoffTimelinePoint } from '../utils/calculations';
import { formatCompactMoney } from '../utils/format';

export const PayoffAreaChart: React.FC<{
  timeline: PayoffTimelinePoint[];
  showBaseline?: boolean;
  height?: number;
}> = ({ timeline, showBaseline = true, height = 74 }) => {
  if (timeline.length < 2) {
    return (
      <div className="h-14 flex items-center justify-center text-xs" style={{ color: 'var(--muted)' }}>
        Add debts to preview payoff curve
      </div>
    );
  }

  const w = 340;
  const h = height;
  const padY = 6;
  const maxBal = Math.max(...timeline.map((p) => Math.max(p.balance, p.baselineBalance)), 1);
  const lastIdx = timeline.length - 1;

  const toCoords = (vals: number[]) =>
    vals.map((v, i) => {
      const x = (i / Math.max(1, lastIdx)) * (w - 8) + 4;
      const y = padY + (1 - v / maxBal) * (h - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

  const planPoints = toCoords(timeline.map((p) => p.balance));
  const basePoints = toCoords(timeline.map((p) => p.baselineBalance));

  const planEndIdx = timeline.findIndex((p, idx) => idx > 0 && p.balance <= 0.01);
  const endPointIdx = planEndIdx === -1 ? lastIdx : planEndIdx;
  const activePlanCoords = planPoints.slice(0, endPointIdx + 1);
  const lastPlanCoord = activePlanCoords[activePlanCoords.length - 1]?.split(',') ?? ['336', String(h - padY)];

  const areaPath = `M ${activePlanCoords[0]} L ${activePlanCoords.join(' L ')} L ${lastPlanCoord[0]},${h} L 4,${h} Z`;

  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="overflow-visible">
      <defs>
        <linearGradient id="pmmAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {showBaseline && (
        <polyline
          points={basePoints.join(' ')}
          fill="none"
          stroke="rgba(148,163,184,0.45)"
          strokeDasharray="4 4"
          strokeWidth="1.5"
        />
      )}
      <path d={areaPath} fill="url(#pmmAreaGrad)" />
      <polyline
        points={activePlanCoords.join(' ')}
        fill="none"
        stroke="#4ADE80"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastPlanCoord[0]} cy={lastPlanCoord[1]} r="4" fill="#4ADE80" />
    </svg>
  );
};

export const DonutBreakdownChart: React.FC<{
  slices: CategorySlice[];
  total: number;
  currency: CurrencyCode;
}> = ({ slices, total, currency }) => {
  const r = 36;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  return (
    <svg width="92" height="92" viewBox="0 0 100 100" className="shrink-0">
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(128,128,128,0.16)" strokeWidth="12" />
      {total > 0 &&
        slices.map((s) => {
          const segLen = (s.amount / total) * circumference;
          const dashArray = `${segLen} ${circumference}`;
          const dashOffset = -offset;
          offset += segLen;
          return (
            <circle
              key={s.key}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="12"
              strokeDasharray={dashArray}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 50 50)"
            />
          );
        })}
      <text x="50" y="53" textAnchor="middle" fill="var(--text)" fontSize="11.5" fontWeight="800">
        {formatCompactMoney(total, currency)}
      </text>
    </svg>
  );
};

export const UtilRing: React.FC<{ percent: number }> = ({ percent }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 15;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  const color = clamped > 60 ? '#F87171' : clamped > 30 ? '#FBBF24' : '#4ADE80';

  return (
    <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0">
      <circle cx="20" cy="20" r={r} fill="none" stroke="rgba(128,128,128,0.18)" strokeWidth="4" />
      <circle
        cx="20"
        cy="20"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeDasharray={`${dash} ${c}`}
        strokeLinecap="round"
        transform="rotate(-90 20 20)"
      />
      <text x="20" y="23.5" textAnchor="middle" fill={color} fontSize="9.5" fontWeight="800">
        {clamped}%
      </text>
    </svg>
  );
};
