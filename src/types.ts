export type CurrencyCode = 'INR' | 'BHD';
export type ThemeMode = 'dark' | 'light';
export type PayoffStrategy = 'avalanche' | 'snowball';

export type TopTab = 'dashboard' | 'spends' | 'goals' | 'accounts' | 'calendar' | 'plan' | 'emi';
export type BottomTab = 'loans' | 'cards' | 'chitty' | 'paylater' | 'ious' | 'backup';
export type ActiveView = TopTab | BottomTab;

export type ExpenseCategory =
  | 'Tea & Coffee'
  | 'Food & Dining'
  | 'Groceries'
  | 'Fuel & Transport'
  | 'Entertainment'
  | 'Shopping'
  | 'Bills & Recharge'
  | 'Health'
  | 'Salary & Income'
  | 'Other';

export interface TransactionItem {
  id: string;
  type: 'expense' | 'income';
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  createdAt?: string; // ISO timestamp for intra-day ordering
  paymentMethod?: 'bank' | 'card' | 'cash';
  accountId?: string;
  cardId?: string;
  notes?: string;
}

export interface AccountTransfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO timestamp
  note?: string;
}

export type AccountEventSource =
  | 'loan'
  | 'card'
  | 'chitty'
  | 'paylater'
  | 'bill'
  | 'iou'
  | 'adjustment'
  | 'opening';

export interface AccountEvent {
  id: string;
  accountId: string;
  source: AccountEventSource;
  sourceId?: string;
  title: string;
  subtitle?: string;
  delta: number; // positive = credit (+), negative = debit (-)
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO timestamp
  balanceAfter?: number;
}

export type CardEventSource = 'payment' | 'due_paid' | 'adjustment' | 'opening';

export interface CardEvent {
  id: string;
  cardId: string;
  source: CardEventSource;
  title: string;
  subtitle?: string;
  delta: number; // positive = bill increased (+), negative = bill paid/reduced (-)
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO timestamp
  balanceAfter?: number;
}

export interface BankAccount {
  id: string;
  name: string;
  bankName: string;
  accountType: 'Savings' | 'Salary' | 'NRE' | 'NRO' | 'Current' | 'Wallet';
  balance: number;
  last4?: string;
  color: string;
}

export type LoanCategory =
  | 'Car Loan'
  | 'Personal Loan'
  | 'Gold Loan'
  | 'Home Loan'
  | 'Appliance EMI'
  | 'Other';

export interface LoanItem {
  id: string;
  name: string;
  lender: string;
  category: LoanCategory;
  balance: number;
  emi: number;
  interestRate: number;
  dueDay: number;
  renewalDate?: string; // YYYY-MM-DD (used prominently for Gold Loans)
  linkedAccountId?: string;
  paidPeriods: string[]; // YYYY-MM
}

export interface CreditCardItem {
  id: string;
  name: string;
  issuer: string;
  balance: number;
  limit: number;
  minDuePercent: number;
  apr: number;
  dueDay: number;
  linkedAccountId?: string;
  paidPeriods: string[]; // YYYY-MM
}

export interface ChittyItem {
  id: string;
  name: string;
  provider: string;
  installment: number;
  totalMonths: number;
  paidMonths: number;
  prizeAmount: number;
  dueDay: number;
  linkedAccountId?: string;
  paidPeriods: string[]; // YYYY-MM
}

export interface PayLaterItem {
  id: string;
  title: string;
  provider: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  urgent: boolean;
  paid: boolean;
  linkedAccountId?: string;
}

export type RecurringBillCategory =
  | 'Rent'
  | 'Utilities'
  | 'Internet & Mobile'
  | 'Subscription'
  | 'SIP / Investment'
  | 'Other';

export interface RecurringBillItem {
  id: string;
  title: string;
  category: RecurringBillCategory;
  amount: number;
  dueDay: number;
  linkedAccountId?: string;
  paidPeriods: string[]; // YYYY-MM
}

export interface LentBorrowedItem {
  id: string;
  direction: 'lent' | 'borrowed';
  person: string;
  originalAmount: number;
  balance: number;
  createdDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  settled: boolean;
  linkedAccountId?: string;
  syncedAccountId?: string;
  syncedDelta?: number;
}

export type GoalPriority = 'high' | 'medium' | 'low';
export type GoalAlgorithm = 'deadline-first' | 'priority-weighted' | 'smallest-first' | 'equal-split';

export type GoalCategory =
  | 'Emergency Fund'
  | 'Gadget / Purchase'
  | 'Travel'
  | 'Vehicle'
  | 'Home / Family'
  | 'Debt Buffer'
  | 'Custom';

export interface GoalContribution {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  accountId?: string;
  note?: string;
}

export interface GoalItem {
  id: string;
  name: string;
  category: GoalCategory;
  targetAmount: number;
  savedAmount: number;
  targetDate: string; // YYYY-MM-DD
  priority: GoalPriority;
  linkedAccountId?: string;
  contributions: GoalContribution[];
}

export interface WorkspaceData {
  accounts: BankAccount[];
  transfers: AccountTransfer[];
  accountEvents: AccountEvent[];
  cardEvents: CardEvent[];
  loans: LoanItem[];
  cards: CreditCardItem[];
  chitties: ChittyItem[];
  payLaters: PayLaterItem[];
  recurringBills: RecurringBillItem[];
  ious: LentBorrowedItem[];
  transactions: TransactionItem[];
  goals: GoalItem[];
  monthlyIncome: number;
  categoryBudgets: Partial<Record<ExpenseCategory, number>>;
  goalMonthlyBudget: number;
  goalAlgorithm: GoalAlgorithm;
  payoffExtra: number;
  payoffStrategy: PayoffStrategy;
}

export interface AppState {
  version: 1;
  activeWorkspace: CurrencyCode;
  theme: ThemeMode;
  lastBackupAt: string | null;
  notificationsEnabled: boolean;
  dailyCheckinsEnabled: boolean;
  reminderHour: number;
  appLockEnabled: boolean;
  workspaces: Record<CurrencyCode, WorkspaceData>;
}
