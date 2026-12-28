import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { addDaysToIso, makeUtr, todayIso } from './validation';

/**
 * Seeds exactly 10 starter documents (2 bank accounts, 3 contacts, 3 billers, 2 transactions)
 * via a single atomic writeBatch, strictly guarded by user.isSeeded === false.
 */
export async function seedStarterWorkspace(userId: string): Promise<string> {
  const path = `users/${userId}`;
  const batch = writeBatch(db);
  const bank1Id = 'bank_hdfc_4829';
  const bank2Id = 'bank_sbi_7310';
  const today = todayIso();

  // 1 & 2: Linked Bank Accounts (2 docs)
  batch.set(doc(db, 'users', userId, 'bankAccounts', bank1Id), {
    userId,
    bankName: 'HDFC Bank',
    accountMasked: '•••• 4829',
    ifsc: 'HDFC0001204',
    accountType: 'savings',
    balance: 48250,
    upiHandle: 'hdfc@okhdfcbank',
    isPrimary: true,
    accentColor: '#1E3A8A',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', userId, 'bankAccounts', bank2Id), {
    userId,
    bankName: 'State Bank of India',
    accountMasked: '•••• 7310',
    ifsc: 'SBIN0004192',
    accountType: 'savings',
    balance: 19400,
    upiHandle: 'sbi@oksbi',
    isPrimary: false,
    accentColor: '#0369A1',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3, 4, 5: Saved Contacts (3 docs)
  batch.set(doc(db, 'users', userId, 'contacts', 'contact_priya'), {
    userId,
    name: 'Priya Sundaram',
    phone: '9840211920',
    upiId: 'priya.sundaram@okaxis',
    bankName: 'Axis Bank',
    ifsc: 'UTIB0000411',
    accountMasked: '•••• 9102',
    transferType: 'upi',
    initials: 'PS',
    isFavorite: true,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', userId, 'contacts', 'contact_arjun'), {
    userId,
    name: 'Arjun Menon',
    phone: '9444088312',
    upiId: 'arjun.menon@oksbi',
    bankName: 'State Bank of India',
    ifsc: 'SBIN0002218',
    accountMasked: '•••• 3314',
    transferType: 'mobile',
    initials: 'AM',
    isFavorite: true,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', userId, 'contacts', 'contact_kaveri'), {
    userId,
    name: 'Kaveri Pharmacy',
    phone: '9894510294',
    upiId: 'kaveripharma@icici',
    bankName: 'ICICI Bank',
    ifsc: 'ICIC0001822',
    accountMasked: '•••• 6048',
    transferType: 'bank',
    initials: 'KP',
    isFavorite: false,
    createdAt: serverTimestamp(),
  });

  // 6, 7, 8: Saved Billers (3 docs)
  batch.set(doc(db, 'users', userId, 'billers', 'biller_tangedco'), {
    userId,
    category: 'electricity',
    providerName: 'TANGEDCO (TN)',
    nickname: 'Home Electricity',
    consumerNumber: '05-114-008-429',
    operatorCircle: 'Domestic LT',
    dueAmount: 1480,
    dueDate: addDaysToIso(today, 4),
    billStatus: 'due',
    autoPay: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', userId, 'billers', 'biller_tataplay'), {
    userId,
    category: 'dth',
    providerName: 'Tata Play',
    nickname: 'Living Room TV',
    consumerNumber: '1029384756',
    operatorCircle: 'Tamil Family Sports HD',
    dueAmount: 399,
    dueDate: addDaysToIso(today, 2),
    billStatus: 'due',
    autoPay: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', userId, 'billers', 'biller_jiofiber'), {
    userId,
    category: 'broadband',
    providerName: 'JioFiber',
    nickname: 'Home WiFi',
    consumerNumber: 'JF-904418273',
    operatorCircle: '150 Mbps Unlimited',
    dueAmount: 999,
    dueDate: addDaysToIso(today, 12),
    billStatus: 'paid',
    autoPay: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 9 & 10: Sample Receipts (2 docs)
  batch.set(doc(db, 'users', userId, 'transactions', 'tx_starter_1'), {
    userId,
    txType: 'utility_bill',
    direction: 'debit',
    category: 'broadband',
    title: 'JioFiber Broadband Bill',
    subtitle: 'Home WiFi · JF-904418273',
    counterparty: 'JioFiber',
    upiId: 'jiofiber@billdesk',
    amount: 999,
    cashback: 15,
    status: 'completed',
    paymentMethod: 'HDFC Bank •••• 4829',
    sourceAccountId: bank1Id,
    utr: makeUtr(),
    note: 'Monthly 150 Mbps plan',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', userId, 'transactions', 'tx_starter_2'), {
    userId,
    txType: 'upi_receive',
    direction: 'credit',
    category: 'transfer',
    title: 'Received from Priya Sundaram',
    subtitle: 'Dinner split',
    counterparty: 'Priya Sundaram',
    upiId: 'priya.sundaram@okaxis',
    amount: 1250,
    cashback: 0,
    status: 'completed',
    paymentMethod: 'HDFC Bank •••• 4829',
    sourceAccountId: bank1Id,
    utr: makeUtr(),
    note: 'Thanks for covering dinner!',
    createdAt: serverTimestamp(),
  });

  // Update user sentinel flag & defaultBankId
  batch.update(doc(db, 'users', userId), {
    isSeeded: true,
    defaultBankId: bank1Id,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return bank1Id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
