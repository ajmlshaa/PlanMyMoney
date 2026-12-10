import { Capacitor } from '@capacitor/core';
import { LocalNotifications, Weekday, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type { AppState, CurrencyCode } from '../types';
import { getMonthlyDueItems } from './calculations';
import { formatMoney, parseIsoDate } from './format';

const CHANNEL_ID = 'plan_my_money_dues';
const MAX_DUE_SCHEDULED = 31;

export interface PlannedReminder {
  id: number;
  title: string;
  body: string;
  at: Date;
}

const MORNING_CHECKINS: { title: string; body: string }[] = [
  {
    title: '☕ Good morning! Any money update you forgot?',
    body: 'Quick 10-sec check in Plan My Money before the day gets busy! 💸📝'
  },
  {
    title: '👀 Psst… did your wallet get lighter yesterday?',
    body: 'Tap to log any card swipe, Pay Later, or cash you spent! 💳✨'
  },
  {
    title: '🚀 Morning boss! Any new EMI or bank update?',
    body: 'Keep your INR & BHD numbers sharp—your future self says thanks 😎🏦'
  },
  {
    title: '🕵️‍♂️ Memory check! Did someone borrow from you?',
    body: 'Log it before "bro I will return tomorrow" turns into next year 😂🤝'
  },
  {
    title: '⚡ Mid-morning check! Forgot to mark a bill paid?',
    body: 'Nothing beats tapping Mark Paid and watching that debt curve drop 📉✅'
  },
  {
    title: '☕ Tea break nudge: any new Pay Later or card spend?',
    body: 'Drop it in Plan My Money now for zero end-of-month surprises 🛍️😌'
  },
  {
    title: '🌞 Rise & shine! Quick check on your money plan 💚',
    body: 'Any bank balance change or chitty update? Tap to keep it fresh 🔥'
  }
];

const EVENING_CHECKINS: { title: string; body: string }[] = [
  {
    title: '🌙 Dinner time check! Forgot to log something?',
    body: '30 seconds now = zero "where did my salary go?" panic later 😅🍽️'
  },
  {
    title: '🦉 Night owl check! Any UPI, BenefitPay, or card swipe?',
    body: 'Update your bank balance or dues before calling it a night 💳😴'
  },
  {
    title: '🎬 Before Netflix & chill… paid any bill today?',
    body: 'Mark it paid in Plan My Money so I stop nagging you tomorrow 😂🍿'
  },
  {
    title: '🚨 Evening nudge! Any lent, borrowed, or cash update?',
    body: 'Add it in 5 seconds—memory fades, Plan My Money remembers 🧠🤝'
  },
  {
    title: '🛋️ Couch check! Any Amazon, Flipkart, or Tabby order?',
    body: 'Log it now so your calendar stays 100% honest 📦💯'
  },
  {
    title: '😴 Sleep peacefully knowing every ₹ & BD is tracked',
    body: 'Quick check: any forgotten update, chitty, or card payment today? ✨📝'
  },
  {
    title: '🏁 Day wrap-up! How did your wallet survive today? 😂',
    body: 'Tap to update bank balances or mark today’s dues paid 💰🚀'
  }
];

const WEEKDAYS: Weekday[] = [
  Weekday.Sunday,
  Weekday.Monday,
  Weekday.Tuesday,
  Weekday.Wednesday,
  Weekday.Thursday,
  Weekday.Friday,
  Weekday.Saturday
];

function stableId(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 2_000_000_000) + 200;
}

export function buildDueReminders(state: AppState, now = new Date()): PlannedReminder[] {
  if (!state.notificationsEnabled) return [];

  const hour = Math.max(6, Math.min(21, state.reminderHour || 9));
  const horizonMs = 45 * 24 * 60 * 60 * 1000;
  const maxDate = new Date(now.getTime() + horizonMs);
  const reminders: PlannedReminder[] = [];
  const seenKeys = new Set<string>();

  const pushIfFuture = (key: string, title: string, body: string, date: Date) => {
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

    for (let monthOffset = 0; monthOffset <= 1; monthOffset++) {
      const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
      const dues = getMonthlyDueItems(ws, target.getFullYear(), target.getMonth(), now);

      for (const ev of dues) {
        if (ev.isPaid) continue;
        const dueDate = parseIsoDate(ev.dueDateIso);
        if (!dueDate) continue;

        const amountText = formatMoney(ev.amount, currency);
        const actionWord = ev.isReceivable ? 'Follow up to collect' : 'Due';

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
          `⏰ [${currency}] ${ev.title} tomorrow`,
          `${actionWord} ${amountText} (${ev.categoryLabel}) tomorrow.`,
          dayBefore
        );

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
          `🔔 [${currency}] ${ev.title} due today`,
          `${actionWord} ${amountText} (${ev.categoryLabel}) today.`,
          onDay
        );
      }
    }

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
        `🪙 [${currency}] ${loan.name} renewal in 7 days`,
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
        `⚠️ [${currency}] Renew / close ${loan.name} today`,
        `${loan.lender} Gold Loan renewal date is today (${formatMoney(loan.balance, currency)}).`,
        onRenew
      );
    }
  }

  return reminders
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_DUE_SCHEDULED);
}

function buildDailyCheckinNotifications(): LocalNotificationSchema[] {
  const list: LocalNotificationSchema[] = [];

  WEEKDAYS.forEach((weekday, idx) => {
    const morning = MORNING_CHECKINS[idx % MORNING_CHECKINS.length];
    list.push({
      id: 50 + idx,
      title: morning.title,
      body: morning.body,
      channelId: CHANNEL_ID,
      autoCancel: true,
      isExactNotification: false,
      schedule: {
        on: { weekday, hour: 10, minute: 0, second: 0 },
        allowWhileIdle: true
      }
    });

    const evening = EVENING_CHECKINS[idx % EVENING_CHECKINS.length];
    list.push({
      id: 70 + idx,
      title: evening.title,
      body: evening.body,
      channelId: CHANNEL_ID,
      autoCancel: true,
      isExactNotification: false,
      schedule: {
        on: { weekday, hour: 20, minute: 0, second: 0 },
        allowWhileIdle: true
      }
    });
  });

  return list;
}

async function ensureChannel(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Money & Due-Date Reminders',
      description: 'Due-date alerts and daily 10 AM & 8 PM check-ins',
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
): Promise<{ count: number; dailyCount: number; native: boolean; permission: string }> {
  const planned = buildDueReminders(state);
  const dailyCheckins = state.dailyCheckinsEnabled ? buildDailyCheckinNotifications() : [];

  if (!Capacitor.isNativePlatform()) {
    return {
      count: planned.length,
      dailyCount: state.dailyCheckinsEnabled ? 2 : 0,
      native: false,
      permission: state.notificationsEnabled || state.dailyCheckinsEnabled ? 'web' : 'disabled'
    };
  }

  try {
    if (!state.notificationsEnabled && !state.dailyCheckinsEnabled) {
      await LocalNotifications.cancelAll();
      return { count: 0, dailyCount: 0, native: true, permission: 'disabled' };
    }

    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted' && requestPermission) {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') {
      return { count: 0, dailyCount: 0, native: true, permission: perm.display };
    }

    await ensureChannel();
    await LocalNotifications.cancelAll();

    const dueSchemas: LocalNotificationSchema[] = planned.map((r) => ({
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

    const allSchemas = [...dueSchemas, ...dailyCheckins];
    if (allSchemas.length > 0) {
      await LocalNotifications.schedule({ notifications: allSchemas });
    }

    return {
      count: planned.length,
      dailyCount: state.dailyCheckinsEnabled ? 2 : 0,
      native: true,
      permission: 'granted'
    };
  } catch {
    return { count: 0, dailyCount: 0, native: true, permission: 'error' };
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
          title: '👀 Psst… forgot to log a spend today? 💸',
          body: 'Plan My Money reminders (10 AM, 8 PM & due dates) are working! 🚀',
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
