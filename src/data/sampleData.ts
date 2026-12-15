import type { AppState, WorkspaceData } from '../types';
import { getMonthKey, toIsoDate } from '../utils/format';

export function createEmptyWorkspace(): WorkspaceData {
  return {
    accounts: [],
    transfers: [],
    accountEvents: [],
    cardEvents: [],
    loans: [],
    cards: [],
    chitties: [],
    payLaters: [],
    recurringBills: [],
    ious: [],
    transactions: [],
    goals: [],
    monthlyIncome: 0,
    categoryBudgets: {},
    goalMonthlyBudget: 0,
    goalAlgorithm: 'priority-weighted',
    payoffExtra: 0,
    payoffStrategy: 'avalanche'
  };
}

export function createSampleAppState(today = new Date()): AppState {
  const currentMonth = getMonthKey(today.getFullYear(), today.getMonth());
  const y = today.getFullYear();
  const m = today.getMonth();

  const dayDate = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return toIsoDate(d);
  };

  const monthDay = (day: number) => {
    const clamped = Math.min(day, new Date(y, m + 1, 0).getDate());
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
  };

  const futureDate = (monthsAhead: number) => {
    const d = new Date(today.getFullYear(), today.getMonth() + monthsAhead, 15);
    return toIsoDate(d);
  };

  const inrWorkspace: WorkspaceData = {
    payoffExtra: 3000,
    payoffStrategy: 'avalanche',
    monthlyIncome: 85000,
    categoryBudgets: {
      'Tea & Coffee': 1500,
      'Food & Dining': 6000,
      'Entertainment': 2500
    },
    goalMonthlyBudget: 15000,
    goalAlgorithm: 'priority-weighted',
    accounts: [
      {
        id: 'acc_hdfc',
        name: 'HDFC Savings',
        bankName: 'HDFC Bank',
        accountType: 'Savings',
        balance: 84500,
        last4: '4821',
        color: '#4ADE80'
      },
      {
        id: 'acc_sbi_nre',
        name: 'SBI NRE Account',
        bankName: 'State Bank of India',
        accountType: 'NRE',
        balance: 145000,
        last4: '9104',
        color: '#38BDF8'
      }
    ],
    transfers: [
      {
        id: 'tr_inr_sample',
        fromAccountId: 'acc_sbi_nre',
        toAccountId: 'acc_hdfc',
        amount: 10000,
        date: dayDate(-3),
        createdAt: new Date(today.getTime() - 3 * 86400_000).toISOString(),
        note: 'Monthly expense buffer'
      }
    ],
    accountEvents: [],
    cardEvents: [],
    loans: [
      {
        id: 'loan_car',
        name: 'Car Loan',
        lender: 'HDFC Bank',
        category: 'Car Loan',
        balance: 420000,
        emi: 12500,
        interestRate: 9.2,
        dueDay: 5,
        linkedAccountId: 'acc_sbi_nre',
        paidPeriods: [currentMonth]
      },
      {
        id: 'loan_personal',
        name: 'Personal Loan',
        lender: 'HDFC Bank',
        category: 'Personal Loan',
        balance: 150000,
        emi: 7000,
        interestRate: 14,
        dueDay: 28,
        linkedAccountId: 'acc_hdfc',
        paidPeriods: []
      },
      {
        id: 'loan_gold',
        name: 'Gold Loan',
        lender: 'Muthoot Finance',
        category: 'Gold Loan',
        balance: 80000,
        emi: 800,
        interestRate: 12,
        dueDay: 15,
        renewalDate: `${y + 1}-01-15`,
        linkedAccountId: 'acc_hdfc',
        paidPeriods: []
      },
      {
        id: 'loan_iphone',
        name: 'iPhone EMI',
        lender: 'Bajaj Finserv',
        category: 'Appliance EMI',
        balance: 24000,
        emi: 4000,
        interestRate: 0,
        dueDay: Math.max(1, today.getDate() - 2),
        linkedAccountId: 'acc_hdfc',
        paidPeriods: []
      }
    ],
    cards: [
      {
        id: 'card_hdfc',
        name: 'HDFC Millennia',
        issuer: 'HDFC Bank',
        balance: 42000,
        limit: 100000,
        minDuePercent: 5,
        apr: 36,
        dueDay: 18,
        linkedAccountId: 'acc_hdfc',
        paidPeriods: []
      },
      {
        id: 'card_sbi',
        name: 'SBI SimplyCLICK',
        issuer: 'SBI Card',
        balance: 8000,
        limit: 60000,
        minDuePercent: 5,
        apr: 36,
        dueDay: 22,
        linkedAccountId: 'acc_sbi_nre',
        paidPeriods: []
      }
    ],
    chitties: [
      {
        id: 'chit_ksfe',
        name: 'KSFE 2 Lakh Chitty',
        provider: 'KSFE',
        installment: 5000,
        totalMonths: 40,
        paidMonths: 8,
        prizeAmount: 200000,
        dueDay: 10,
        linkedAccountId: 'acc_sbi_nre',
        paidPeriods: []
      }
    ],
    payLaters: [
      {
        id: 'pl_amazon',
        title: 'Headphones',
        provider: 'Amazon Pay Later',
        amount: 2499,
        dueDate: dayDate(4),
        urgent: true,
        paid: false,
        linkedAccountId: 'acc_hdfc'
      }
    ],
    recurringBills: [
      {
        id: 'bill_wifi',
        title: 'Fiber Wi-Fi',
        category: 'Internet & Mobile',
        amount: 999,
        dueDay: 12,
        linkedAccountId: 'acc_hdfc',
        paidPeriods: []
      },
      {
        id: 'bill_sip',
        title: 'Nifty 50 SIP',
        category: 'SIP / Investment',
        amount: 5000,
        dueDay: 7,
        linkedAccountId: 'acc_sbi_nre',
        paidPeriods: [currentMonth]
      }
    ],
    ious: [
      {
        id: 'iou_rahul',
        direction: 'lent',
        person: 'Rahul',
        originalAmount: 5000,
        balance: 4000,
        createdDate: dayDate(-45),
        dueDate: dayDate(3),
        settled: false,
        linkedAccountId: 'acc_hdfc'
      },
      {
        id: 'iou_uncle',
        direction: 'borrowed',
        person: 'Uncle',
        originalAmount: 20000,
        balance: 20000,
        createdDate: dayDate(-60),
        dueDate: monthDay(29),
        settled: false,
        linkedAccountId: 'acc_sbi_nre'
      }
    ],
    transactions: [
      {
        id: 'tx_inr_tea',
        type: 'expense',
        title: 'Evening Chai & Snacks',
        category: 'Tea & Coffee',
        amount: 60,
        date: toIsoDate(today),
        accountId: 'acc_hdfc'
      },
      {
        id: 'tx_inr_food',
        type: 'expense',
        title: 'Lunch Meals',
        category: 'Food & Dining',
        amount: 220,
        date: dayDate(-1),
        accountId: 'acc_hdfc'
      },
      {
        id: 'tx_inr_movie',
        type: 'expense',
        title: 'Movie Tickets',
        category: 'Entertainment',
        amount: 480,
        date: dayDate(-2),
        accountId: 'acc_hdfc'
      }
    ],
    goals: [
      {
        id: 'goal_inr_emergency',
        name: 'Emergency Fund',
        category: 'Emergency Fund',
        targetAmount: 150000,
        savedAmount: 45000,
        targetDate: futureDate(10),
        priority: 'high',
        linkedAccountId: 'acc_sbi_nre',
        contributions: [
          { id: 'gc_1', amount: 15000, date: dayDate(-30), note: 'Monthly transfer' }
        ]
      },
      {
        id: 'goal_inr_trip',
        name: 'Family Trip',
        category: 'Travel',
        targetAmount: 40000,
        savedAmount: 18000,
        targetDate: futureDate(4),
        priority: 'medium',
        linkedAccountId: 'acc_hdfc',
        contributions: []
      },
      {
        id: 'goal_inr_laptop',
        name: 'Laptop Upgrade',
        category: 'Gadget / Purchase',
        targetAmount: 90000,
        savedAmount: 20000,
        targetDate: futureDate(14),
        priority: 'low',
        linkedAccountId: 'acc_hdfc',
        contributions: []
      }
    ]
  };

  const bhdWorkspace: WorkspaceData = {
    payoffExtra: 50,
    payoffStrategy: 'avalanche',
    monthlyIncome: 650,
    categoryBudgets: {
      'Tea & Coffee': 10,
      'Food & Dining': 45,
      'Entertainment': 20
    },
    goalMonthlyBudget: 120,
    goalAlgorithm: 'priority-weighted',
    accounts: [
      {
        id: 'acc_nbb',
        name: 'NBB Salary Account',
        bankName: 'National Bank of Bahrain',
        accountType: 'Salary',
        balance: 1420.5,
        last4: '3319',
        color: '#4ADE80'
      },
      {
        id: 'acc_bbk',
        name: 'BBK Savings',
        bankName: 'Bank of Bahrain & Kuwait',
        accountType: 'Savings',
        balance: 650.0,
        last4: '7742',
        color: '#38BDF8'
      }
    ],
    transfers: [
      {
        id: 'tr_bhd_sample',
        fromAccountId: 'acc_nbb',
        toAccountId: 'acc_bbk',
        amount: 100,
        date: dayDate(-2),
        createdAt: new Date(today.getTime() - 2 * 86400_000).toISOString(),
        note: 'Savings transfer'
      }
    ],
    accountEvents: [],
    cardEvents: [],
    loans: [
      {
        id: 'bhd_auto',
        name: 'Auto Finance',
        lender: 'BBK',
        category: 'Car Loan',
        balance: 2400.0,
        emi: 115.0,
        interestRate: 5.5,
        dueDay: 25,
        linkedAccountId: 'acc_nbb',
        paidPeriods: []
      },
      {
        id: 'bhd_personal',
        name: 'Personal Finance',
        lender: 'NBB',
        category: 'Personal Loan',
        balance: 850.0,
        emi: 65.0,
        interestRate: 6.5,
        dueDay: 1,
        linkedAccountId: 'acc_nbb',
        paidPeriods: [currentMonth]
      }
    ],
    cards: [
      {
        id: 'bhd_credimax',
        name: 'CrediMax Gold',
        issuer: 'CrediMax',
        balance: 320.0,
        limit: 1000.0,
        minDuePercent: 5,
        apr: 24,
        dueDay: 15,
        linkedAccountId: 'acc_nbb',
        paidPeriods: []
      },
      {
        id: 'bhd_bisb',
        name: 'BisB Cashback',
        issuer: 'Bahrain Islamic Bank',
        balance: 110.0,
        limit: 800.0,
        minDuePercent: 5,
        apr: 22,
        dueDay: 20,
        linkedAccountId: 'acc_bbk',
        paidPeriods: []
      }
    ],
    chitties: [
      {
        id: 'bhd_jamia',
        name: 'Office Jamia Committee',
        provider: 'Private Group',
        installment: 50.0,
        totalMonths: 20,
        paidMonths: 6,
        prizeAmount: 1000.0,
        dueDay: 5,
        linkedAccountId: 'acc_bbk',
        paidPeriods: []
      }
    ],
    payLaters: [
      {
        id: 'bhd_tabby',
        title: 'AirPods Installment',
        provider: 'Tabby',
        amount: 45.5,
        dueDate: dayDate(5),
        urgent: false,
        paid: false,
        linkedAccountId: 'acc_nbb'
      }
    ],
    recurringBills: [
      {
        id: 'bill_bhd_rent',
        title: 'Flat Rent',
        category: 'Rent',
        amount: 160,
        dueDay: 1,
        linkedAccountId: 'acc_nbb',
        paidPeriods: [currentMonth]
      },
      {
        id: 'bill_bhd_batelco',
        title: 'Batelco Fiber & Mobile',
        category: 'Internet & Mobile',
        amount: 18.5,
        dueDay: 14,
        linkedAccountId: 'acc_nbb',
        paidPeriods: []
      }
    ],
    ious: [
      {
        id: 'bhd_friend',
        direction: 'borrowed',
        person: 'Faisal (Colleague)',
        originalAmount: 100.0,
        balance: 100.0,
        createdDate: dayDate(-20),
        dueDate: monthDay(28),
        settled: false,
        linkedAccountId: 'acc_bbk'
      }
    ],
    transactions: [
      {
        id: 'tx_bhd_karak',
        type: 'expense',
        title: 'Karak Tea',
        category: 'Tea & Coffee',
        amount: 0.3,
        date: toIsoDate(today),
        accountId: 'acc_nbb'
      },
      {
        id: 'tx_bhd_food',
        type: 'expense',
        title: 'Shawarma & Juice',
        category: 'Food & Dining',
        amount: 2.2,
        date: dayDate(-1),
        accountId: 'acc_nbb'
      },
      {
        id: 'tx_bhd_fun',
        type: 'expense',
        title: 'Cinema Night',
        category: 'Entertainment',
        amount: 4.5,
        date: dayDate(-2),
        accountId: 'acc_bbk'
      }
    ],
    goals: [
      {
        id: 'goal_bhd_reserve',
        name: 'Emergency Reserve',
        category: 'Emergency Fund',
        targetAmount: 1500,
        savedAmount: 600,
        targetDate: futureDate(9),
        priority: 'high',
        linkedAccountId: 'acc_bbk',
        contributions: [
          { id: 'gc_b1', amount: 120, date: dayDate(-30), note: 'Salary day transfer' }
        ]
      },
      {
        id: 'goal_bhd_flight',
        name: 'Annual Flight Tickets',
        category: 'Travel',
        targetAmount: 350,
        savedAmount: 120,
        targetDate: futureDate(5),
        priority: 'medium',
        linkedAccountId: 'acc_nbb',
        contributions: []
      }
    ]
  };

  return {
    version: 1,
    activeWorkspace: 'INR',
    theme: 'dark',
    lastBackupAt: null,
    notificationsEnabled: true,
    dailyCheckinsEnabled: true,
    reminderHour: 9,
    appLockEnabled: false,
    workspaces: {
      INR: inrWorkspace,
      BHD: bhdWorkspace
    }
  };
}
