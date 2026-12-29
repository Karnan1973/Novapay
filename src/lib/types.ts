import type { Timestamp } from 'firebase/firestore';

export type AppView = 'home' | 'transfer' | 'bills' | 'history' | 'wallet' | 'drive';

export type TransferTab = 'mobile' | 'upi' | 'bank' | 'self';

export type BillerCategory =
  | 'mobile'
  | 'dth'
  | 'electricity'
  | 'broadband'
  | 'water'
  | 'gas'
  | 'fastag'
  | 'credit_card'
  | 'insurance'
  | 'rent';

export type TransactionType =
  | 'upi_send'
  | 'upi_receive'
  | 'mobile_recharge'
  | 'dth_recharge'
  | 'utility_bill'
  | 'wallet_topup'
  | 'self_transfer'
  | 'bank_transfer';

export type TransactionCategory = BillerCategory | 'transfer' | 'wallet' | 'cashback';

export type TransactionStatus = 'completed' | 'pending' | 'failed';
export type BillStatus = 'paid' | 'due' | 'overdue';
export type ReminderFrequency = 'monthly' | 'quarterly' | 'one_time';

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  phone?: string;
  upiId: string;
  walletBalance: number;
  upiPinHash: string;
  defaultBankId: string;
  cashbackEarned: number;
  isSeeded: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BankAccount {
  id: string;
  userId: string;
  bankName: string;
  accountMasked: string;
  ifsc: string;
  accountType: 'savings' | 'current';
  balance: number;
  upiHandle: string;
  isPrimary: boolean;
  accentColor: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type CardNetwork = 'rupay' | 'visa' | 'mastercard';

export interface DebitCard {
  id: string;
  userId: string;
  bankAccountId: string;
  bankName: string;
  ifsc?: string;
  branchName?: string;
  cardHolderName: string;
  cardMasked: string;
  last4: string;
  expiry: string;
  network: CardNetwork;
  pinHash: string;
  dailyLimit: number;
  isFrozen: boolean;
  onlineEnabled: boolean;
  contactlessEnabled: boolean;
  accentColor: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Contact {
  id: string;
  userId: string;
  name: string;
  phone: string;
  upiId: string;
  bankName: string;
  ifsc: string;
  accountMasked: string;
  transferType: 'upi' | 'mobile' | 'bank';
  initials: string;
  isFavorite: boolean;
  createdAt?: Timestamp | null;
}

export interface Biller {
  id: string;
  userId: string;
  category: BillerCategory;
  providerName: string;
  nickname: string;
  consumerNumber: string;
  operatorCircle: string;
  dueAmount: number;
  dueDate: string;
  billStatus: BillStatus;
  autoPay: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  txType: TransactionType;
  direction: 'debit' | 'credit';
  category: TransactionCategory;
  title: string;
  subtitle: string;
  counterparty: string;
  upiId: string;
  amount: number;
  cashback: number;
  status: TransactionStatus;
  paymentMethod: string;
  sourceAccountId: string;
  utr: string;
  note: string;
  createdAt?: Timestamp | null;
}

export interface BillReminder {
  id: string;
  userId: string;
  billerId: string;
  title: string;
  amount: number;
  dueDate: string;
  frequency: ReminderFrequency;
  enabled: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RechargePlan {
  id: string;
  operator: string;
  price: number;
  validity: string;
  data: string;
  calls: string;
  type: 'unlimited' | 'data' | 'annual' | 'topup';
  benefit?: string;
}

export interface DthPlan {
  id: string;
  provider: string;
  name: string;
  price: number;
  validity: string;
  channels: string;
}

export interface PendingPaymentIntent {
  txType: TransactionType;
  category: TransactionCategory;
  title: string;
  subtitle: string;
  counterparty: string;
  upiId: string;
  amount: number;
  note?: string;
  billerId?: string;
  targetBankId?: string;
  fixedSourceId?: string;
  cashbackRate?: number;
}
