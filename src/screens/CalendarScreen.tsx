import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Check, AlertCircle } from 'lucide-react';
import type { CurrencyCode, WorkspaceData } from '../types';
import { getMonthlyDueItems, type DueEvent } from '../utils/calculations';
import { formatMoney } from '../utils/format';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CalendarScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onToggleDuePaid: (event: DueEvent) => void;
}> = ({ ws, currency, today, onToggleDuePaid }) => {
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState<number>(today.getDate());

  const year = cursor.getFullYear();
  const monthIndex = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7; // Mon=0 .. Sun=6
  const events = getMonthlyDueItems(ws, year, monthIndex, today);

  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === monthIndex;
  const dayEvents = events.filter((e) => e.day === selectedDay);

  const prevMonth = () => {
    setCursor(new Date(year, monthIndex - 1, 1));
    setSelectedDay(1);
  };
  const nextMonth = () => {
    setCursor(new Date(year, monthIndex + 1, 1));
    setSelectedDay(1);
  };

  return (
    <div className="space-y-3">
      {/* Calendar Card */}
      <div
        className="rounded-2xl p-3.5 border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={prevMonth}
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
            style={{ background: 'var(--surface-2)', color: 'var(--text)' }}
          >
            <ChevronLeft size={16} />
          </button>
          <h2 className="text-sm font-extrabold">{monthLabel}</h2>
          <button
            type="button"
            onClick={nextMonth}
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
            style={{ background: 'var(--surface-2)', color: 'var(--text)' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
          {WEEKDAYS.map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: firstWeekday }).map((_, idx) => (
            <div key={`empty_${idx}`} className="h-10" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const dayEvs = events.filter((e) => e.day === day);
            const isToday = isCurrentMonth && day === today.getDate();
            const isSelected = day === selectedDay;

            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className="h-10 rounded-lg flex flex-col items-center justify-center relative cursor-pointer border transition"
                style={{
                  background: isSelected ? 'rgba(34, 197, 94, 0.16)' : 'var(--surface-2)',
                  borderColor: isSelected
                    ? 'var(--accent-bright)'
                    : isToday
                    ? 'var(--border-strong)'
                    : 'transparent'
                }}
              >
                <span className="text-xs font-bold tabular">{day}</span>
                {dayEvs.length > 0 && (
                  <div className="flex gap-0.5 mt-0.5">
                    {dayEvs.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background: ev.isPaid
                            ? '#4ADE80'
                            : ev.isOverdue
                            ? '#F87171'
                            : '#FBBF24'
                        }}
                      />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div
          className="mt-3 pt-2.5 border-t"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
            {selectedDay} {cursor.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
          </div>
          {dayEvents.length === 0 ? (
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              Nothing due on this day.
            </div>
          ) : (
            <div className="space-y-1.5">
              {dayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between text-xs rounded-lg px-2.5 py-1.5"
                  style={{ background: 'var(--surface-2)' }}
                >
                  <span className="font-semibold">{ev.title}</span>
                  <span className="font-bold tabular">{formatMoney(ev.amount, currency)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Due This Month List */}
      <div
        className="rounded-2xl p-3.5 border space-y-2"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">Due this month</span>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {events.filter((e) => e.isPaid).length} / {events.length} settled
          </span>
        </div>

        {events.length === 0 ? (
          <div className="text-xs py-3 text-center" style={{ color: 'var(--muted)' }}>
            No dues scheduled for this month.
          </div>
        ) : (
          events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xl p-2.5 border flex items-center justify-between gap-2"
              style={{
                background: ev.isOverdue ? 'var(--danger-bg)' : 'var(--surface-2)',
                borderColor: ev.isOverdue ? 'rgba(248,113,113,0.45)' : 'var(--border)'
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold tabular shrink-0"
                  style={{ background: 'var(--surface)', color: 'var(--text)' }}
                >
                  {ev.day}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{ev.title}</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className="text-[9.5px] px-1.5 py-0.5 rounded font-semibold"
                      style={{ background: 'var(--surface)', color: 'var(--accent-bright)' }}
                    >
                      {ev.categoryLabel}
                    </span>
                    {ev.isOverdue && (
                      <span className="text-[9.5px] font-bold flex items-center gap-0.5" style={{ color: 'var(--danger)' }}>
                        <AlertCircle size={10} /> Overdue
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-extrabold tabular">
                  {ev.isReceivable ? '+' : ''}
                  {formatMoney(ev.amount, currency)}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleDuePaid(ev)}
                  className="text-[10.5px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition"
                  style={{
                    background: ev.isPaid ? 'rgba(74, 222, 128, 0.16)' : 'var(--accent)',
                    color: ev.isPaid ? 'var(--accent-bright)' : 'var(--accent-fg)'
                  }}
                >
                  {ev.isPaid ? (
                    <>
                      <Check size={12} /> {ev.isReceivable ? 'Settled' : 'Paid'}
                    </>
                  ) : ev.isReceivable ? (
                    'Mark settled'
                  ) : (
                    'Mark paid'
                  )}
                </button>
              </div>
            </div>
          ))
        )}

        <div className="flex items-center gap-4 pt-1 text-[10.5px]" style={{ color: 'var(--muted)' }}>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Paid</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Upcoming</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> Overdue</span>
        </div>
      </div>
    </div>
  );
};
