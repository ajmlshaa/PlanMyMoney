import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Target, Sparkles, CheckCircle2, AlertTriangle } from 'lucide-react';
import type {
  CurrencyCode,
  GoalAlgorithm,
  GoalCategory,
  GoalItem,
  GoalPriority,
  WorkspaceData
} from '../types';
import { simulateGoalContributions } from '../utils/calculations';
import { formatDateShort, formatMoney, newId, toIsoDate } from '../utils/format';
import { Field, ModalSheet, inputClass, inputStyle } from '../components/ModalSheet';

const GOAL_CATEGORIES: GoalCategory[] = [
  'Emergency Fund',
  'Gadget / Purchase',
  'Travel',
  'Vehicle',
  'Home / Family',
  'Debt Buffer',
  'Custom'
];

const ALGORITHMS: { id: GoalAlgorithm; label: string; desc: string }[] = [
  {
    id: 'priority-weighted',
    label: 'Priority Split',
    desc: 'Allocates monthly budget by High (3x), Medium (2x), Low (1x) weights.'
  },
  {
    id: 'deadline-first',
    label: 'Deadline First',
    desc: 'Funds the closest target date first so urgent deadlines stay safe.'
  },
  {
    id: 'smallest-first',
    label: 'Smallest First',
    desc: 'Snowballs 100% into the smallest remaining goal for fast wins.'
  },
  {
    id: 'equal-split',
    label: 'Equal Split',
    desc: 'Divides your monthly budget evenly across all active goals.'
  }
];

export const GoalsScreen: React.FC<{
  ws: WorkspaceData;
  currency: CurrencyCode;
  today: Date;
  onUpdateGoalSettings: (budget: number, algorithm: GoalAlgorithm) => void;
  onSaveGoal: (goal: GoalItem) => void;
  onDeleteGoal: (id: string) => void;
  onContributeGoal: (goalId: string, amount: number, accountId?: string, note?: string) => void;
}> = ({
  ws,
  currency,
  today,
  onUpdateGoalSettings,
  onSaveGoal,
  onDeleteGoal,
  onContributeGoal
}) => {
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editing, setEditing] = useState<GoalItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Emergency Fund');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('0');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date(today.getFullYear(), today.getMonth() + 6, 15);
    return toIsoDate(d);
  });
  const [priority, setPriority] = useState<GoalPriority>('high');
  const [linkedAccountId, setLinkedAccountId] = useState('');

  // Contribute modal state
  const [contribGoal, setContribGoal] = useState<GoalItem | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribAccountId, setContribAccountId] = useState('');
  const [contribNote, setContribNote] = useState('');

  const sim = simulateGoalContributions(ws, currency, today);
  const activeAlgo = ALGORITHMS.find((a) => a.id === sim.algorithm) ?? ALGORITHMS[0];

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCategory('Emergency Fund');
    setTargetAmount('');
    setSavedAmount('0');
    const d = new Date(today.getFullYear(), today.getMonth() + 6, 15);
    setTargetDate(toIsoDate(d));
    setPriority('high');
    setLinkedAccountId(ws.accounts[0]?.id ?? '');
    setGoalModalOpen(true);
  };

  const openEdit = (g: GoalItem) => {
    setEditing(g);
    setName(g.name);
    setCategory(g.category);
    setTargetAmount(String(g.targetAmount));
    setSavedAmount(String(g.savedAmount));
    setTargetDate(g.targetDate);
    setPriority(g.priority);
    setLinkedAccountId(g.linkedAccountId ?? '');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveGoal({
      id: editing?.id ?? newId('goal'),
      name: name.trim(),
      category,
      targetAmount: Math.max(1, Number(targetAmount) || 0),
      savedAmount: Math.max(0, Number(savedAmount) || 0),
      targetDate,
      priority,
      linkedAccountId: linkedAccountId || undefined,
      contributions: editing?.contributions ?? []
    });
    setGoalModalOpen(false);
  };

  const openContribute = (g: GoalItem, suggested: number) => {
    setContribGoal(g);
    const val = suggested > 0 ? suggested : Math.max(0, g.targetAmount - g.savedAmount);
    setContribAmount(currency === 'BHD' ? val.toFixed(3) : String(Math.round(val)));
    setContribAccountId(g.linkedAccountId ?? ws.accounts[0]?.id ?? '');
    setContribNote('');
  };

  const handleContributeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const amt = Math.max(0, Number(contribAmount) || 0);
    if (amt <= 0) return;
    onContributeGoal(
      contribGoal.id,
      amt,
      contribAccountId || undefined,
      contribNote.trim() || undefined
    );
    setContribGoal(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold">Goals & Contribution Plan ({currency})</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Set targets and let the algorithm split your monthly savings.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer shrink-0"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus size={14} /> Add goal
        </button>
      </div>

      {/* Hero Progress Summary */}
      <div
        className="rounded-2xl p-4 border text-white space-y-2.5"
        style={{
          background: 'linear-gradient(145deg, var(--hero-from) 0%, var(--hero-to) 100%)',
          borderColor: 'var(--border-strong)'
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-emerald-200/80">
              Total Saved Toward Goals
            </div>
            <div className="text-2xl font-extrabold tabular mt-0.5">
              {formatMoney(sim.totalSaved, currency)}
              <span className="text-xs font-semibold text-emerald-200/75 ml-1.5">
                / {formatMoney(sim.totalTarget, currency)}
              </span>
            </div>
          </div>
          <span
            className="text-[10.5px] font-bold px-2.5 py-1 rounded-full border shrink-0"
            style={{
              background: 'rgba(74, 222, 128, 0.16)',
              borderColor: 'rgba(74, 222, 128, 0.35)',
              color: '#86EFAC'
            }}
          >
            {sim.allGoalsFinishLabel}
          </span>
        </div>

        <div className="h-2 rounded-full overflow-hidden bg-black/30">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${sim.overallPct}%`, background: '#4ADE80' }}
          />
        </div>

        <div className="flex justify-between text-[11px] text-emerald-100/80">
          <span>{sim.overallPct}% funded</span>
          <span className="tabular">Remaining: {formatMoney(sim.totalRemaining, currency)}</span>
        </div>
      </div>

      {/* Contribution Algorithm Settings */}
      <div
        className="rounded-2xl p-3.5 border space-y-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <Sparkles size={14} style={{ color: 'var(--accent-bright)' }} />
          <span>Contribution Algorithm</span>
        </div>

        <div>
          <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--muted)' }}>
            Monthly Goal Budget ({currency})
          </label>
          <input
            type="number"
            min="0"
            step={currency === 'BHD' ? '5' : '500'}
            className={`${inputClass} tabular font-bold`}
            style={inputStyle}
            value={ws.goalMonthlyBudget}
            onChange={(e) =>
              onUpdateGoalSettings(Math.max(0, Number(e.target.value) || 0), sim.algorithm)
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {ALGORITHMS.map((algo) => {
            const active = sim.algorithm === algo.id;
            return (
              <button
                key={algo.id}
                type="button"
                onClick={() => onUpdateGoalSettings(ws.goalMonthlyBudget, algo.id)}
                className="py-2 px-2.5 rounded-xl text-xs font-bold border text-left cursor-pointer transition"
                style={{
                  background: active ? 'var(--accent)' : 'var(--surface-2)',
                  color: active ? 'var(--accent-fg)' : 'var(--text)',
                  borderColor: active ? 'transparent' : 'var(--border)'
                }}
              >
                {algo.label}
              </button>
            );
          })}
        </div>

        <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
          {activeAlgo.desc}
        </p>
      </div>

      {/* Goal Cards */}
      {sim.rows.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center border text-xs"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          No {currency} goals added yet. Tap <strong>+ Add goal</strong> to set your first target.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sim.rows.map((row) => {
            const { goal } = row;
            const prioColor =
              goal.priority === 'high'
                ? 'var(--danger)'
                : goal.priority === 'medium'
                ? 'var(--warn)'
                : 'var(--accent-bright)';

            return (
              <div
                key={goal.id}
                className="rounded-2xl p-3.5 border space-y-2.5"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Target size={14} style={{ color: 'var(--accent-bright)' }} />
                      <span className="text-sm font-bold">{goal.name}</span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full capitalize"
                        style={{ background: 'var(--surface-2)', color: prioColor }}
                      >
                        {goal.priority}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                      {goal.category} · Target {formatDateShort(goal.targetDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(goal)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold tabular">
                      {formatMoney(goal.savedAmount, currency)} / {formatMoney(goal.targetAmount, currency)}
                    </span>
                    <span className="font-bold" style={{ color: 'var(--accent-bright)' }}>
                      {row.progressPct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${row.progressPct}%`, background: 'var(--accent-bright)' }}
                    />
                  </div>
                </div>

                {/* Algorithm Output + Action */}
                <div
                  className="rounded-xl p-2.5 border flex items-center justify-between gap-2"
                  style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    {row.status === 'completed' ? (
                      <div className="text-xs font-bold flex items-center gap-1" style={{ color: 'var(--accent-bright)' }}>
                        <CheckCircle2 size={14} /> Goal Completed!
                      </div>
                    ) : (
                      <>
                        <div className="text-xs font-bold tabular">
                          Suggested this mo:{' '}
                          <span style={{ color: 'var(--accent-bright)' }}>
                            {formatMoney(row.recommendedThisMonth, currency)}
                          </span>
                        </div>
                        <div className="text-[10.5px] flex items-center gap-1 mt-0.5" style={{ color: row.status === 'behind' ? 'var(--warn)' : 'var(--muted)' }}>
                          {row.status === 'behind' && <AlertTriangle size={11} />}
                          <span>
                            Est. {row.projectedFinishLabel}
                            {row.status === 'behind'
                              ? ` (need ${formatMoney(row.requiredMonthlyForDeadline, currency)}/mo)`
                              : ''}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {row.remaining > 0 && (
                    <button
                      type="button"
                      onClick={() => openContribute(goal, row.recommendedThisMonth)}
                      className="shrink-0 text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer transition active:scale-95"
                      style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                    >
                      + Contribute
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Goal Modal */}
      <ModalSheet
        open={goalModalOpen}
        title={editing ? 'Edit Goal' : `Add ${currency} Goal`}
        onClose={() => setGoalModalOpen(false)}
      >
        <form onSubmit={handleSaveGoal}>
          <Field label="Goal Name">
            <input
              required
              className={inputClass}
              style={inputStyle}
              placeholder="e.g. Emergency Fund or Home Trip"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Category">
              <select
                className={inputClass}
                style={inputStyle}
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select
                className={inputClass}
                style={inputStyle}
                value={priority}
                onChange={(e) => setPriority(e.target.value as GoalPriority)}
              >
                <option value="high">High (3x weight)</option>
                <option value="medium">Medium (2x weight)</option>
                <option value="low">Low (1x weight)</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label={`Target Amount (${currency})`}>
              <input
                required
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="1"
                className={inputClass}
                style={inputStyle}
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
              />
            </Field>
            <Field label={`Already Saved (${currency})`}>
              <input
                type="number"
                step={currency === 'BHD' ? '0.001' : '1'}
                min="0"
                className={inputClass}
                style={inputStyle}
                value={savedAmount}
                onChange={(e) => setSavedAmount(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Target Date">
              <input
                required
                type="date"
                className={inputClass}
                style={inputStyle}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </Field>
            <Field label="Savings Account (Optional)">
              <select
                className={inputClass}
                style={inputStyle}
                value={linkedAccountId}
                onChange={(e) => setLinkedAccountId(e.target.value)}
              >
                <option value="">Not linked</option>
                {ws.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-2 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {editing ? 'Save Changes' : 'Create Goal'}
          </button>
        </form>
      </ModalSheet>

      {/* Contribute Modal */}
      <ModalSheet
        open={Boolean(contribGoal)}
        title={contribGoal ? `Contribute to ${contribGoal.name}` : 'Contribute'}
        onClose={() => setContribGoal(null)}
      >
        <form onSubmit={handleContributeSubmit}>
          <Field label={`Contribution Amount (${currency})`}>
            <input
              required
              autoFocus
              type="number"
              inputMode={currency === 'BHD' ? 'decimal' : 'numeric'}
              step={currency === 'BHD' ? '0.001' : '1'}
              min={currency === 'BHD' ? '0.001' : '1'}
              className={`${inputClass} text-lg font-extrabold tabular`}
              style={inputStyle}
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
            />
          </Field>
          <Field label="Deduct From Bank Account (Optional)">
            <select
              className={inputClass}
              style={inputStyle}
              value={contribAccountId}
              onChange={(e) => setContribAccountId(e.target.value)}
            >
              <option value="">Track goal progress only (no bank change)</option>
              {ws.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance, currency)})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Note (Optional)">
            <input
              className={inputClass}
              style={inputStyle}
              placeholder="e.g. December salary contribution"
              value={contribNote}
              onChange={(e) => setContribNote(e.target.value)}
            />
          </Field>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl font-bold text-sm mt-1 cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Add Contribution
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};
