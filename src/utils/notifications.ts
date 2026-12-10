import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type { AppState, CurrencyCode } from '../types';
import { getMonthlyDueItems } from './calculations';
import { formatMoney, parseIsoDate } from './format';

const CHANNEL_ID = 'plan_my_money_dues';
const MAX_SCHEDULED = 45;

export interface PlannedReminder {
  id: number;
  title: string;
  body: string;
  at: Date;
}

function stableId(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 2_000_000_000) + 100;
}

export function buildDueReminders(state: AppState, now = new Date()): PlannedReminder[] {
  if (!state.notificationsEnabled) return [];

  const hour = Math.max(6, Math.min(21, state.reminderHour || 9));
  const horizonMs = 45 * 24 * 60 * 60 * 1000;
  const maxDate = new Date(now.getTime() + horizonMs);
  const reminders: PlannedReminder[] = [];
  const seenKeys = new Set<string>();

  const pushIfFuture = (
    key: string,
    title: string,
    body: string,
    date: Date
  ) => {
    if (seenKeys.has(key)) return;
    if (date.getTime() <= now.getTime() + 15_000 || date > maxDate) return;
    seenKeys.add(key);
    reminders.push({
      id: stableId(key),
      title,
      body,
      at: date
    });
  };

  const currencies: CurrencyCode[] = ['INR', 'BHD'];

  for (const currency of currencies) {
    const ws = state.workspaces[currency];

    // Check current month and next month recurring + scheduled items
    for (let monthOffset = 0; monthOffset <= 1; monthOffset++) {
      const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
      const dues = getMonthlyDueItems(ws, target.getFullYear(), target.getMonth(), now);

      for (const ev of dues) {
        if (ev.isPaid) continue;
        const dueDate = parseIsoDate(ev.dueDateIso);
        if (!dueDate) continue;

        const amountText = formatMoney(ev.amount, currency);
        const actionWord = ev.isReceivable ? 'Follow up to collect' : 'Due';

        // 1 day before reminder
        const dayBefore = new Date(
          dueDate.getFullYear(),
          dueDate.getMonth(),
          dueDate.getDate() - 1,
          hour,
          0,
          0
        );
        pushIfFuture(
          `${currency}_${ev.id}_before`,
          `[${currency}] ${ev.title} tomorrow`,
          `${actionWord} ${amountText} (${ev.categoryLabel}) tomorrow.`,
          dayBefore
        );

        // On due date reminder
        const onDay = new Date(
          dueDate.getFullYear(),
          dueDate.getMonth(),
          dueDate.getDate(),
          hour,
          0,
          0
        );
        pushIfFuture(
          `${currency}_${ev.id}_due`,
          `[${currency}] ${ev.title} due today`,
          `${actionWord} ${amountText} (${ev.categoryLabel}) today.`,
          onDay
        );
      }
    }

    // Gold Loan renewal / closure alerts (7 days before & on renewal date)
    for (const loan of ws.loans) {
      if (loan.balance <= 0 || loan.category !== 'Gold Loan' || !loan.renewalDate) continue;
      const renewDate = parseIsoDate(loan.renewalDate);
      if (!renewDate) continue;

      const weekBefore = new Date(
        renewDate.getFullYear(),
        renewDate.getMonth(),
        renewDate.getDate() - 7,
        hour,
        0,
        0
      );
      pushIfFuture(
        `${currency}_gold_${loan.id}_7d`,
        `[${currency}] ${loan.name} renewal in 7 days`,
        `${loan.lender} balance ${formatMoney(loan.balance, currency)} due for renewal/close.`,
        weekBefore
      );

      const onRenew = new Date(
        renewDate.getFullYear(),
        renewDate.getMonth(),
        renewDate.getDate(),
        hour,
        0,
        0
      );
      pushIfFuture(
        `${currency}_gold_${loan.id}_0d`,
        `[${currency}] Renew / close ${loan.name} today`,
        `${loan.lender} Gold Loan renewal date is today (${formatMoney(loan.balance, currency)}).`,
        onRenew
      );
    }
  }

  return reminders
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}

async function ensureChannel(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Due-Date Reminders',
      description: 'Reminders for EMIs, credit cards, chitty, Pay Later, and IOUs',
      importance: 4,
      visibility: 1,
      vibration: true
    });
  } catch {
    // Ignore channel errors on unsupported versions
  }
}

export async function syncLocalDueNotifications(
  state: AppState,
  requestPermission = false
): Promise<{ count: number; native: boolean; permission: string }> {
  const planned = buildDueReminders(state);

  if (!Capacitor.isNativePlatform()) {
    return {
      count: planned.length,
      native: false,
      permission: state.notificationsEnabled ? 'web' : 'disabled'
    };
  }

  try {
    if (!state.notificationsEnabled) {
      await LocalNotifications.cancelAll();
      return { count: 0, native: true, permission: 'disabled' };
    }

    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted' && requestPermission) {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') {
      return { count: 0, native: true, permission: perm.display };
    }

    await ensureChannel();
    await LocalNotifications.cancelAll();

    if (planned.length > 0) {
      const notifications: LocalNotificationSchema[] = planned.map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        channelId: CHANNEL_ID,
        autoCancel: true,
        isExactNotification: false,
        schedule: {
          at: r.at,
          allowWhileIdle: true
        }
      }));

      await LocalNotifications.schedule({ notifications });
    }

    return { count: planned.length, native: true, permission: 'granted' };
  } catch {
    return { count: 0, native: true, permission: 'error' };
  }
}

export async function sendTestNotification(): Promise<{ ok: boolean; message: string }> {
  if (!Capacitor.isNativePlatform()) {
    return {
      ok: false,
      message: 'On-device alarms run inside the Android APK. Open this button on your phone to test.'
    };
  }
  try {
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') {
      return { ok: false, message: 'Notification permission denied in Android settings.' };
    }

    await ensureChannel();
    const fireAt = new Date(Date.now() + 5000);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 99,
          title: 'Plan My Money Reminder Test',
          body: 'Due-date notifications are working on this phone!',
          channelId: CHANNEL_ID,
          autoCancel: true,
          foreground: true,
          isExactNotification: false,
          schedule: {
            at: fireAt,
            allowWhileIdle: true
          }
        }
      ]
    });
    return { ok: true, message: 'Test notification scheduled for 5 seconds from now!' };
  } catch {
    return { ok: false, message: 'Could not schedule test notification.' };
  }
}
