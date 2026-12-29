import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithPopup,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  auth,
  clearDriveAccessToken,
  db,
  getDriveAccessToken,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
  reconnectFirestore,
  setDriveAccessToken,
} from '../lib/firebase';
import { resolveIfscDetails } from '../lib/constants';
import { seedStarterWorkspace } from '../lib/seedData';
import type {
  BankAccount,
  Biller,
  BillerCategory,
  BillReminder,
  CardNetwork,
  Contact,
  DebitCard,
  PendingPaymentIntent,
  ReminderFrequency,
  TransactionRecord,
  UserProfile,
} from '../lib/types';
import {
  addDaysToIso,
  CARD_EXPIRY_REGEX,
  cleanText,
  deriveUpiId,
  hashCardPin,
  hashUpiPin,
  IFSC_REGEX,
  makeInitials,
  makeSafeId,
  makeUtr,
  maskAccountNumber,
  maskCardNumber,
  todayIso,
  UPI_ID_REGEX,
} from '../lib/validation';

interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface WalletContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  profile: UserProfile | null;
  bankAccounts: BankAccount[];
  debitCards: DebitCard[];
  contacts: Contact[];
  billers: Biller[];
  transactions: TransactionRecord[];
  reminders: BillReminder[];
  pendingPayment: PendingPaymentIntent | null;
  selectedReceipt: TransactionRecord | null;
  toast: ToastMessage | null;
  isSeeding: boolean;
  signingIn: boolean;
  isOffline: boolean;
  retryingConnection: boolean;
  fatalError: Error | null;
  retryConnection: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  driveConnected: boolean;
  driveConnecting: boolean;
  connectGoogleDrive: () => Promise<string | null>;
  disconnectGoogleDrive: () => void;
  invalidateDriveToken: () => void;
  getActiveDriveToken: () => string | null;
  sendPhoneOtp: (
    e164Phone: string,
    containerId: string,
    recaptchaSize?: 'invisible' | 'normal',
  ) => Promise<void>;
  verifyPhoneOtp: (otp: string) => Promise<void>;
  resetPhoneOtp: () => void;
  phoneOtpSentTo: string | null;
  sendingOtp: boolean;
  verifyingOtp: boolean;
  logout: () => Promise<void>;
  openPayment: (intent: PendingPaymentIntent) => void;
  closePayment: () => void;
  openReceipt: (tx: TransactionRecord | null) => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  loadStarterData: () => Promise<void>;
  executePayment: (
    intent: PendingPaymentIntent,
    sourceId: string, // 'wallet' or bank account doc id
    pin: string,
  ) => Promise<TransactionRecord>;
  topUpWallet: (amount: number, sourceBankId: string, pin: string) => Promise<TransactionRecord>;
  addBankAccount: (input: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    accountType: 'savings' | 'current';
    initialBalance: number;
    accentColor: string;
    upiHandle: string;
  }) => Promise<void>;
  setPrimaryBank: (accountId: string) => Promise<void>;
  removeBankAccount: (accountId: string) => Promise<void>;
  addDebitCard: (input: {
    bankAccountId: string;
    ifsc?: string;
    branchName?: string;
    cardHolderName: string;
    last4: string;
    expiry: string;
    network: CardNetwork;
    pin: string;
    dailyLimit: number;
    accentColor: string;
  }) => Promise<void>;
  loadIfscDebitCardWithPin: (input: {
    ifsc: string;
    cardHolderName: string;
    atmPin: string;
    last4?: string;
    expiry?: string;
    network?: CardNetwork;
    dailyLimit?: number;
    bankName?: string;
    branchName?: string;
    accentColor?: string;
  }) => Promise<void>;
  updateDebitCardPin: (cardId: string, currentPin: string, newPin: string) => Promise<void>;
  toggleDebitCardFrozen: (card: DebitCard) => Promise<void>;
  updateDebitCardControls: (
    cardId: string,
    patch: { dailyLimit: number; onlineEnabled: boolean; contactlessEnabled: boolean },
  ) => Promise<void>;
  removeDebitCard: (cardId: string) => Promise<void>;
  addContact: (input: {
    name: string;
    phone: string;
    upiId: string;
    bankName: string;
    ifsc: string;
    accountNumber: string;
    transferType: 'upi' | 'mobile' | 'bank';
  }) => Promise<Contact>;
  toggleFavoriteContact: (contact: Contact) => Promise<void>;
  removeContact: (contactId: string) => Promise<void>;
  addBiller: (input: {
    category: BillerCategory;
    providerName: string;
    nickname: string;
    consumerNumber: string;
    operatorCircle: string;
    dueAmount: number;
    dueDate: string;
    autoPay: boolean;
  }) => Promise<void>;
  toggleBillerAutoPay: (biller: Biller) => Promise<void>;
  refreshBillerDue: (biller: Biller, newAmount: number) => Promise<void>;
  removeBiller: (billerId: string) => Promise<void>;
  addReminder: (input: {
    billerId: string;
    title: string;
    amount: number;
    dueDate: string;
    frequency: ReminderFrequency;
  }) => Promise<void>;
  toggleReminder: (reminder: BillReminder) => Promise<void>;
  removeReminder: (reminderId: string) => Promise<void>;
  updateProfileInfo: (input: { displayName: string; phone: string; upiId: string }) => Promise<void>;
  updateUpiPin: (currentPin: string, newPin: string) => Promise<void>;
  simulateReceiveMoney: (senderName: string, senderUpi: string, amount: number, note: string) => Promise<TransactionRecord>;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [retryingConnection, setRetryingConnection] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [phoneOtpSentTo, setPhoneOtpSentTo] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const ensuringProfileRef = useRef(false);
  const profileEnsuredUidRef = useRef<string | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaHostIdRef = useRef<string | null>(null);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [debitCards, setDebitCards] = useState<DebitCard[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [billers, setBillers] = useState<Biller[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [reminders, setReminders] = useState<BillReminder[]>([]);

  const [pendingPayment, setPendingPayment] = useState<PendingPaymentIntent | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<TransactionRecord | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}`;
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  // Ensure user profile document exists on first verified sign-in
  const ensureProfileDoc = useCallback(async (firebaseUser: User): Promise<boolean> => {
    const uid = firebaseUser.uid;
    if (ensuringProfileRef.current || profileEnsuredUidRef.current === uid) {
      return profileEnsuredUidRef.current === uid;
    }
    ensuringProfileRef.current = true;
    const userRef = doc(db, 'users', uid);
    try {
      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (error) {
        if (isFirestoreOfflineError(error)) {
          setIsOffline(true);
          return false;
        }
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }

      setIsOffline(false);
      if (!snap.exists()) {
        const defaultPinHash = await hashUpiPin('1234');
        const phoneNumber = cleanText(firebaseUser.phoneNumber || '', 20);
        const phoneDigits = phoneNumber.replace(/\D/g, '');
        const last10 = phoneDigits.slice(-10);
        const email = cleanText(
          firebaseUser.email || (last10 ? `phone_${last10}@navapay.app` : 'user@navapay.app'),
          120,
        );
        const displayName = cleanText(
          firebaseUser.displayName ||
            (last10 ? `User ${last10.slice(-4)}` : email.split('@')[0] || 'NavaPay User'),
          80,
        );
        const upiId = firebaseUser.email
          ? deriveUpiId(email, displayName)
          : deriveUpiId(last10 ? `${last10}@navapay.app` : email, displayName);
        try {
          await setDoc(userRef, {
            userId: uid,
            displayName,
            email,
            phone: phoneNumber,
            upiId,
            walletBalance: 2500,
            upiPinHash: defaultPinHash,
            defaultBankId: '',
            cashbackEarned: 0,
            isSeeded: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          if (isFirestoreOfflineError(error)) {
            setIsOffline(true);
            return false;
          }
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
        }
      }
      profileEnsuredUidRef.current = uid;
      return true;
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        setIsOffline(true);
        return false;
      }
      setFatalError(error instanceof Error ? error : new Error(String(error)));
      return false;
    } finally {
      ensuringProfileRef.current = false;
    }
  }, []);

  const retryConnection = useCallback(async () => {
    setRetryingConnection(true);
    try {
      const online = await reconnectFirestore();
      setIsOffline(!online);
      if (online) {
        const current = auth.currentUser;
        if (current) {
          await ensureProfileDoc(current);
        }
        showToast('Reconnected to NavaPay servers.', 'success');
      } else {
        showToast('Still unable to reach the database. Check your connection and retry.', 'error');
      }
    } finally {
      setRetryingConnection(false);
    }
  }, [ensureProfileDoc, showToast]);

  // Recover automatically when browser regains network connectivity
  useEffect(() => {
    const handleOnline = () => {
      void retryConnection();
    };
    const handleOffline = () => {
      setIsOffline(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [retryConnection]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setDataLoading(true);
        setAuthReady(true);
        const ok = await ensureProfileDoc(firebaseUser);
        if (!ok) {
          setDataLoading(false);
        }
      } else {
        clearDriveAccessToken();
        setDriveConnected(false);
        profileEnsuredUidRef.current = null;
        setProfile(null);
        setBankAccounts([]);
        setDebitCards([]);
        setContacts([]);
        setBillers([]);
        setTransactions([]);
        setReminders([]);
        setDataLoading(false);
        setIsOffline(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, [ensureProfileDoc]);

  const uid = user?.uid;

  // Safety valve so slow/blocked networks never trap the user on the splash screen
  useEffect(() => {
    if (!authReady || !uid || !dataLoading) return;
    const timer = window.setTimeout(() => {
      setDataLoading(false);
      setIsOffline(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [authReady, uid, dataLoading]);

  // Real-time bounded listeners gated on authReady & uid
  useEffect(() => {
    if (!authReady || !uid) return;

    const handleSnapshotError = (error: unknown, op: OperationType, path: string) => {
      if (isFirestoreOfflineError(error)) {
        setIsOffline(true);
        if (op === OperationType.GET) {
          setDataLoading(false);
        }
        return;
      }
      try {
        handleFirestoreError(error, op, path);
      } catch (wrapped) {
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    };

    const profileRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (!snap.metadata.fromCache) {
          setIsOffline(false);
        }
        if (snap.exists()) {
          profileEnsuredUidRef.current = uid;
          setProfile(snap.data() as UserProfile);
          setDataLoading(false);
        } else if (
          !snap.metadata.fromCache &&
          user &&
          !ensuringProfileRef.current &&
          profileEnsuredUidRef.current !== uid
        ) {
          void ensureProfileDoc(user).finally(() => setDataLoading(false));
        } else {
          setDataLoading(false);
        }
      },
      (error) => {
        setDataLoading(false);
        handleSnapshotError(error, OperationType.GET, `users/${uid}`);
      },
    );

    const banksQuery = query(
      collection(db, 'users', uid, 'bankAccounts'),
      where('userId', '==', uid),
      limit(20),
    );
    const unsubBanks = onSnapshot(
      banksQuery,
      (snap) => {
        if (!snap.metadata.fromCache) setIsOffline(false);
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BankAccount, 'id'>) }));
        rows.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
        setBankAccounts(rows);
      },
      (error) => handleSnapshotError(error, OperationType.LIST, `users/${uid}/bankAccounts`),
    );

    const cardsQuery = query(
      collection(db, 'users', uid, 'debitCards'),
      where('userId', '==', uid),
      limit(20),
    );
    const unsubCards = onSnapshot(
      cardsQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DebitCard, 'id'>) }));
        setDebitCards(rows);
      },
      (error) => handleSnapshotError(error, OperationType.LIST, `users/${uid}/debitCards`),
    );

    const contactsQuery = query(
      collection(db, 'users', uid, 'contacts'),
      where('userId', '==', uid),
      limit(50),
    );
    const unsubContacts = onSnapshot(
      contactsQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Contact, 'id'>) }));
        rows.sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name));
        setContacts(rows);
      },
      (error) => handleSnapshotError(error, OperationType.LIST, `users/${uid}/contacts`),
    );

    const billersQuery = query(
      collection(db, 'users', uid, 'billers'),
      where('userId', '==', uid),
      limit(50),
    );
    const unsubBillers = onSnapshot(
      billersQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Biller, 'id'>) }));
        rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        setBillers(rows);
      },
      (error) => handleSnapshotError(error, OperationType.LIST, `users/${uid}/billers`),
    );

    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('userId', '==', uid),
      limit(100),
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }));
        rows.sort((a, b) => {
          const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : Date.now();
          const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : Date.now();
          return tB - tA;
        });
        setTransactions(rows);
      },
      (error) => handleSnapshotError(error, OperationType.LIST, `users/${uid}/transactions`),
    );

    const remindersQuery = query(
      collection(db, 'users', uid, 'reminders'),
      where('userId', '==', uid),
      limit(50),
    );
    const unsubReminders = onSnapshot(
      remindersQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BillReminder, 'id'>) }));
        rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        setReminders(rows);
      },
      (error) => handleSnapshotError(error, OperationType.LIST, `users/${uid}/reminders`),
    );

    return () => {
      unsubProfile();
      unsubBanks();
      unsubCards();
      unsubContacts();
      unsubBillers();
      unsubTx();
      unsubReminders();
    };
  }, [authReady, uid, user, ensureProfileDoc]);

  const clearRecaptcha = useCallback(() => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore clear errors if DOM container was already detached.
      }
      recaptchaVerifierRef.current = null;
    }
    if (recaptchaHostIdRef.current) {
      const host = document.getElementById(recaptchaHostIdRef.current);
      if (host) {
        host.replaceChildren();
      }
    }
  }, []);

  useEffect(() => clearRecaptcha, [clearRecaptcha]);

  const resetPhoneOtp = useCallback(() => {
    confirmationResultRef.current = null;
    setPhoneOtpSentTo(null);
    clearRecaptcha();
  }, [clearRecaptcha]);

  const formatPhoneAuthError = (error: unknown): string => {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    const rawMsg = error instanceof Error ? error.message : String(error ?? '');
    const lowerMsg = rawMsg.toLowerCase();
    const projectId = firebaseConfig.projectId;
    switch (code) {
      case 'auth/operation-not-allowed': {
        if (lowerMsg.includes('region') || lowerMsg.includes('sms unable to be sent')) {
          return `SMS sending to this country is blocked by your Firebase SMS region policy for project "${projectId}". Open Firebase Console → Authentication → Settings → SMS region policy, allow this country (for example India +91), and click Save.`;
        }
        const detail = rawMsg
          .replace(/^Firebase:\s*/i, '')
          .replace(/\s*\(auth\/operation-not-allowed\)\.?/i, '')
          .trim();
        return `Firebase rejected Phone SMS sign-in for project "${projectId}"${detail ? ` (${detail})` : ''}. Double-check that Phone is enabled and saved in Firebase Console → Authentication → Sign-in method → Phone, and that your country (e.g. India +91) is allowed under Authentication → Settings → SMS region policy. Changes can take 1–2 minutes to take effect.`;
      }
      case 'auth/billing-not-enabled':
        return 'Live SMS delivery requires billing on your Firebase project. For free testing, add a test phone number and OTP in Firebase Console → Authentication → Sign-in method → Phone.';
      case 'auth/unauthorized-domain':
        return `This domain (${window.location.hostname}) is not authorized for Phone Auth. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
      case 'auth/invalid-phone-number':
        return 'Please enter a valid mobile number with country code.';
      case 'auth/too-many-requests':
        return 'Too many OTP requests right now. Please wait a few minutes and try again.';
      case 'auth/quota-exceeded':
        return 'SMS quota exceeded for this Firebase project. Try again later or use a Firebase test phone number.';
      case 'auth/invalid-verification-code':
        return 'Incorrect 6-digit OTP. Please check your SMS and try again.';
      case 'auth/code-expired':
        return 'This OTP has expired. Tap Resend OTP to receive a new SMS.';
      case 'auth/captcha-check-failed':
        return 'Security verification (reCAPTCHA) failed. Try switching to checkbox reCAPTCHA below, or retry in a moment.';
      case 'auth/invalid-app-credential':
      case 'auth/app-not-authorized':
        return `Firebase rejected the app verification token for "${window.location.hostname}". Confirm this domain is listed in Firebase Console → Authentication → Settings → Authorized domains, then retry with checkbox reCAPTCHA.`;
      case 'auth/internal-error':
        return `Firebase returned an internal error while sending SMS for project "${projectId}". Verify Blaze billing is enabled for live SMS (or use a Firebase test phone number), India (+91) is allowed in SMS region policy, and try checkbox reCAPTCHA.`;
      case 'auth/missing-phone-number':
        return 'Please enter your mobile number first.';
      case 'auth/network-request-failed':
        return 'Network error while sending OTP. Check your connection and try again.';
      case 'auth/recaptcha-timeout':
        return 'Security verification (reCAPTCHA) timed out. Switch to checkbox reCAPTCHA below and try again.';
      default: {
        const cleanDetail = rawMsg.replace(/^Firebase:\s*/i, '').trim();
        return cleanDetail || 'Could not complete mobile OTP verification.';
      }
    }
  };

  const sendPhoneOtp = useCallback(
    async (
      e164Phone: string,
      containerId: string,
      recaptchaSize: 'invisible' | 'normal' = 'invisible',
    ): Promise<void> => {
      const cleaned = e164Phone.replace(/[^\d+]/g, '');
      if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
        throw new Error('Enter a valid mobile number (with country code).');
      }
      setSendingOtp(true);
      recaptchaHostIdRef.current = containerId;
      let timeoutId: number | undefined;
      try {
        // Always destroy any previous verifier and mount into a brand-new DOM node
        // so grecaptcha never reports "reCAPTCHA has already been rendered in this element".
        clearRecaptcha();
        const hostEl = document.getElementById(containerId);
        if (!hostEl) {
          throw new Error('Verification widget is not ready. Please try again.');
        }
        hostEl.replaceChildren();
        const freshWidgetEl = document.createElement('div');
        hostEl.appendChild(freshWidgetEl);

        auth.useDeviceLanguage();
        const verifier = new RecaptchaVerifier(auth, freshWidgetEl, {
          size: recaptchaSize,
          'expired-callback': () => {
            clearRecaptcha();
          },
        });
        recaptchaVerifierRef.current = verifier;

        if (recaptchaSize === 'normal') {
          await verifier.render();
        }

        const timeoutMs = recaptchaSize === 'normal' ? 90000 : 25000;
        const result = await Promise.race([
          signInWithPhoneNumber(auth, cleaned, verifier),
          new Promise<never>((_, reject) => {
            timeoutId = window.setTimeout(() => {
              const timeoutErr = Object.assign(new Error('reCAPTCHA verification timed out.'), {
                code: 'auth/recaptcha-timeout',
              });
              reject(timeoutErr);
            }, timeoutMs);
          }),
        ]);
        confirmationResultRef.current = result;
        setPhoneOtpSentTo(cleaned);
        showToast(`OTP request accepted for ${cleaned}`, 'success');
      } catch (error) {
        console.warn('Phone Auth send error:', error);
        clearRecaptcha();
        throw new Error(formatPhoneAuthError(error));
      } finally {
        if (timeoutId !== undefined) {
          window.clearTimeout(timeoutId);
        }
        setSendingOtp(false);
      }
    },
    [clearRecaptcha, showToast],
  );

  const verifyPhoneOtp = useCallback(
    async (otp: string): Promise<void> => {
      const code = otp.replace(/\D/g, '');
      if (code.length !== 6) {
        throw new Error('Enter the 6-digit OTP received via SMS.');
      }
      const confirmation = confirmationResultRef.current;
      if (!confirmation) {
        throw new Error('Request an OTP first before verifying.');
      }
      setVerifyingOtp(true);
      try {
        await confirmation.confirm(code);
        confirmationResultRef.current = null;
        setPhoneOtpSentTo(null);
        clearRecaptcha();
        showToast('Mobile number verified. Signed in to NavaPay!', 'success');
      } catch (error) {
        throw new Error(formatPhoneAuthError(error));
      } finally {
        setVerifyingOtp(false);
      }
    },
    [clearRecaptcha, showToast],
  );

  const invalidateDriveToken = useCallback(() => {
    clearDriveAccessToken();
    setDriveConnected(false);
  }, []);

  const disconnectGoogleDrive = useCallback(() => {
    clearDriveAccessToken();
    setDriveConnected(false);
    showToast('Google Drive disconnected for this session', 'info');
  }, [showToast]);

  const getActiveDriveToken = useCallback(() => getDriveAccessToken(), []);

  const connectGoogleDrive = useCallback(async (): Promise<string | null> => {
    setDriveConnecting(true);
    try {
      const currentUser = auth.currentUser;
      const hasGoogleProvider =
        currentUser?.providerData?.some((p) => p.providerId === 'google.com') ?? false;
      let accessToken: string | null = null;

      if (currentUser && !hasGoogleProvider) {
        try {
          const result = await linkWithPopup(currentUser, googleProvider);
          accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? null;
        } catch (linkErr) {
          const code =
            typeof linkErr === 'object' && linkErr !== null && 'code' in linkErr
              ? String((linkErr as { code?: unknown }).code)
              : '';
          if (code === 'auth/credential-already-in-use') {
            accessToken =
              GoogleAuthProvider.credentialFromError(linkErr as FirebaseError)?.accessToken ?? null;
          } else if (code === 'auth/provider-already-linked') {
            const result = await reauthenticateWithPopup(currentUser, googleProvider);
            accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? null;
          } else {
            throw linkErr;
          }
        }
      } else if (currentUser && hasGoogleProvider) {
        try {
          const result = await reauthenticateWithPopup(currentUser, googleProvider);
          accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? null;
        } catch (reauthErr) {
          const code =
            typeof reauthErr === 'object' && reauthErr !== null && 'code' in reauthErr
              ? String((reauthErr as { code?: unknown }).code)
              : '';
          if (code === 'auth/user-mismatch') {
            const result = await signInWithPopup(auth, googleProvider);
            accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? null;
          } else {
            throw reauthErr;
          }
        }
      } else {
        const result = await signInWithPopup(auth, googleProvider);
        accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? null;
      }

      if (!accessToken) {
        throw new Error('Google did not return a Drive access token. Please allow Drive permission and try again.');
      }
      setDriveAccessToken(accessToken);
      setDriveConnected(true);
      showToast('Google Drive connected', 'success');
      return accessToken;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not connect Google Drive. Please allow popups and retry.';
      showToast(msg, 'error');
      return null;
    } finally {
      setDriveConnecting(false);
    }
  }, [showToast]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? null;
      if (token) {
        setDriveAccessToken(token);
        setDriveConnected(true);
      }
      showToast('Signed in to NavaPay', 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Could not complete Google sign-in. Please allow popups and retry.', 'error');
      }
    } finally {
      setSigningIn(false);
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    clearDriveAccessToken();
    setDriveConnected(false);
    await signOut(auth);
    resetPhoneOtp();
    setFatalError(null);
    setPendingPayment(null);
    setSelectedReceipt(null);
    showToast('Signed out safely', 'info');
  }, [resetPhoneOtp, showToast]);

  const loadStarterData = useCallback(async () => {
    if (!uid || !profile || profile.isSeeded) return;
    setIsSeeding(true);
    try {
      await seedStarterWorkspace(uid);
      showToast('Starter banks, contacts & bills loaded', 'success');
    } finally {
      setIsSeeding(false);
    }
  }, [uid, profile, showToast]);

  const executePayment = useCallback(
    async (intent: PendingPaymentIntent, sourceId: string, pin: string): Promise<TransactionRecord> => {
      if (!uid || !profile) {
        throw new Error('Please sign in first.');
      }
      const isCardSource = sourceId.startsWith('card:');
      if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
        throw new Error(isCardSource ? 'Enter your 4-digit Debit Card PIN.' : 'Enter your 4-digit UPI PIN.');
      }
      const amount = Math.round(Number(intent.amount) * 100) / 100;
      if (!Number.isFinite(amount) || amount < 1 || amount > 500000) {
        throw new Error('Amount must be between ₹1 and ₹5,00,000.');
      }

      const batch = writeBatch(db);
      const txId = makeSafeId('tx');
      const utr = makeUtr();
      const txRef = doc(db, 'users', uid, 'transactions', txId);

      let paymentMethod = 'NavaPay Wallet';
      let effectiveSourceId = sourceId;
      const cashback =
        intent.cashbackRate && intent.cashbackRate > 0
          ? Math.min(250, Math.round(amount * intent.cashbackRate))
          : 0;

      if (isCardSource) {
        const cardId = sourceId.slice(5);
        const card = debitCards.find((c) => c.id === cardId);
        if (!card) {
          throw new Error('Selected debit card not found.');
        }
        if (card.isFrozen) {
          throw new Error('This debit card is currently frozen. Unfreeze it in Wallet to pay.');
        }
        if (!card.onlineEnabled) {
          throw new Error('Online payments are disabled for this debit card.');
        }
        if (amount > card.dailyLimit) {
          throw new Error(`Amount exceeds your card daily limit of ₹${card.dailyLimit.toLocaleString('en-IN')}.`);
        }
        const cardHash = await hashCardPin(pin);
        if (cardHash !== card.pinHash) {
          throw new Error('Incorrect 4-digit Debit Card PIN.');
        }
        const linkedBank = bankAccounts.find((b) => b.id === card.bankAccountId);
        if (!linkedBank) {
          throw new Error('The bank account linked to this card could not be found.');
        }
        if (linkedBank.balance < amount) {
          throw new Error(`Insufficient balance in ${linkedBank.bankName}.`);
        }
        const netLabel = card.network === 'rupay' ? 'RuPay' : card.network === 'visa' ? 'VISA' : 'Mastercard';
        paymentMethod = `${netLabel} Debit •••• ${card.last4}`;
        effectiveSourceId = linkedBank.id;
        batch.update(doc(db, 'users', uid, 'bankAccounts', linkedBank.id), {
          balance: Math.round((linkedBank.balance - amount) * 100) / 100,
          updatedAt: serverTimestamp(),
        });
        if (cashback > 0) {
          batch.update(doc(db, 'users', uid), {
            walletBalance: Math.round((profile.walletBalance + cashback) * 100) / 100,
            cashbackEarned: Math.round((profile.cashbackEarned + cashback) * 100) / 100,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const pinHash = await hashUpiPin(pin);
        if (pinHash !== profile.upiPinHash) {
          throw new Error('Incorrect UPI PIN. Default demo PIN is 1234.');
        }

        if (sourceId === 'wallet') {
          if (profile.walletBalance < amount) {
            throw new Error('Insufficient NavaPay Wallet balance.');
          }
          batch.update(doc(db, 'users', uid), {
            walletBalance: Math.round((profile.walletBalance - amount) * 100) / 100,
            cashbackEarned: Math.round((profile.cashbackEarned + cashback) * 100) / 100,
            updatedAt: serverTimestamp(),
          });
        } else {
          const sourceBank = bankAccounts.find((b) => b.id === sourceId);
          if (!sourceBank) {
            throw new Error('Selected bank account not found.');
          }
          if (sourceBank.balance < amount) {
            throw new Error(`Insufficient balance in ${sourceBank.bankName}.`);
          }
          paymentMethod = `${sourceBank.bankName} ${sourceBank.accountMasked}`;
          batch.update(doc(db, 'users', uid, 'bankAccounts', sourceBank.id), {
            balance: Math.round((sourceBank.balance - amount) * 100) / 100,
            updatedAt: serverTimestamp(),
          });
          if (cashback > 0) {
            batch.update(doc(db, 'users', uid), {
              walletBalance: Math.round((profile.walletBalance + cashback) * 100) / 100,
              cashbackEarned: Math.round((profile.cashbackEarned + cashback) * 100) / 100,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      // If self-transfer to another linked bank account
      if (intent.targetBankId) {
        if (intent.targetBankId === effectiveSourceId) {
          throw new Error('Choose a different destination account.');
        }
        const targetBank = bankAccounts.find((b) => b.id === intent.targetBankId);
        if (!targetBank) {
          throw new Error('Destination bank account not found.');
        }
        batch.update(doc(db, 'users', uid, 'bankAccounts', targetBank.id), {
          balance: Math.round((targetBank.balance + amount) * 100) / 100,
          updatedAt: serverTimestamp(),
        });
      }

      // If paying a saved biller, mark bill paid and roll due date forward 30 days
      if (intent.billerId) {
        const biller = billers.find((b) => b.id === intent.billerId);
        if (biller) {
          batch.update(doc(db, 'users', uid, 'billers', biller.id), {
            dueAmount: biller.dueAmount,
            dueDate: addDaysToIso(biller.dueDate || todayIso(), 30),
            billStatus: 'paid',
            updatedAt: serverTimestamp(),
          });
        }
      }

      const payload = {
        userId: uid,
        txType: intent.txType,
        direction: 'debit' as const,
        category: intent.category,
        title: cleanText(intent.title, 80),
        subtitle: cleanText(intent.subtitle, 100),
        counterparty: cleanText(intent.counterparty, 80),
        upiId: cleanText(intent.upiId, 64),
        amount,
        cashback,
        status: 'completed' as const,
        paymentMethod: cleanText(paymentMethod, 60),
        sourceAccountId: cleanText(effectiveSourceId, 64),
        utr,
        note: cleanText(intent.note || '', 120),
        createdAt: serverTimestamp(),
      };

      batch.set(txRef, payload);

      try {
        await batch.commit();
      } catch (error) {
        if (isFirestoreOfflineError(error)) {
          setIsOffline(true);
          throw new Error('Cannot complete payment while offline. Check your connection and retry.');
        }
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${txId}`);
      }

      const receipt: TransactionRecord = {
        id: txId,
        ...payload,
        createdAt: null,
      };
      showToast(
        cashback > 0
          ? `Paid ₹${amount.toLocaleString('en-IN')} · Earned ₹${cashback} cashback`
          : `Paid ₹${amount.toLocaleString('en-IN')} successfully`,
        'success',
      );
      return receipt;
    },
    [uid, profile, bankAccounts, debitCards, billers, showToast],
  );

  const topUpWallet = useCallback(
    async (amount: number, sourceBankId: string, pin: string): Promise<TransactionRecord> => {
      if (!uid || !profile) throw new Error('Please sign in first.');
      const pinHash = await hashUpiPin(pin);
      if (pinHash !== profile.upiPinHash) {
        throw new Error('Incorrect UPI PIN. Default demo PIN is 1234.');
      }
      const cleanAmt = Math.round(Number(amount) * 100) / 100;
      if (!Number.isFinite(cleanAmt) || cleanAmt < 10 || cleanAmt > 100000) {
        throw new Error('Top-up amount must be between ₹10 and ₹1,00,000.');
      }
      const sourceBank = bankAccounts.find((b) => b.id === sourceBankId);
      if (!sourceBank) throw new Error('Link a bank account first to add money.');
      if (sourceBank.balance < cleanAmt) {
        throw new Error(`Insufficient balance in ${sourceBank.bankName}.`);
      }

      const txId = makeSafeId('tx');
      const utr = makeUtr();
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', uid, 'bankAccounts', sourceBank.id), {
        balance: Math.round((sourceBank.balance - cleanAmt) * 100) / 100,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', uid), {
        walletBalance: Math.round((profile.walletBalance + cleanAmt) * 100) / 100,
        cashbackEarned: profile.cashbackEarned,
        updatedAt: serverTimestamp(),
      });
      const payload = {
        userId: uid,
        txType: 'wallet_topup' as const,
        direction: 'credit' as const,
        category: 'wallet' as const,
        title: 'Added to NavaPay Wallet',
        subtitle: `From ${sourceBank.bankName} ${sourceBank.accountMasked}`,
        counterparty: 'NavaPay Wallet',
        upiId: profile.upiId,
        amount: cleanAmt,
        cashback: 0,
        status: 'completed' as const,
        paymentMethod: `${sourceBank.bankName} ${sourceBank.accountMasked}`,
        sourceAccountId: sourceBank.id,
        utr,
        note: 'Instant wallet load',
        createdAt: serverTimestamp(),
      };
      batch.set(doc(db, 'users', uid, 'transactions', txId), payload);

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${txId}`);
      }
      showToast(`Added ₹${cleanAmt.toLocaleString('en-IN')} to NavaPay Wallet`, 'success');
      return { id: txId, ...payload, createdAt: null };
    },
    [uid, profile, bankAccounts, showToast],
  );

  const simulateReceiveMoney = useCallback(
    async (senderName: string, senderUpi: string, amount: number, note: string): Promise<TransactionRecord> => {
      if (!uid || !profile) throw new Error('Please sign in first.');
      const cleanAmt = Math.round(Number(amount) * 100) / 100;
      if (!Number.isFinite(cleanAmt) || cleanAmt < 1 || cleanAmt > 500000) {
        throw new Error('Amount must be between ₹1 and ₹5,00,000.');
      }
      const primary = bankAccounts.find((b) => b.isPrimary) || bankAccounts[0];
      const txId = makeSafeId('tx');
      const utr = makeUtr();
      const batch = writeBatch(db);

      if (primary) {
        batch.update(doc(db, 'users', uid, 'bankAccounts', primary.id), {
          balance: Math.round((primary.balance + cleanAmt) * 100) / 100,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'users', uid), {
          walletBalance: Math.round((profile.walletBalance + cleanAmt) * 100) / 100,
          cashbackEarned: profile.cashbackEarned,
          updatedAt: serverTimestamp(),
        });
      }

      const payload = {
        userId: uid,
        txType: 'upi_receive' as const,
        direction: 'credit' as const,
        category: 'transfer' as const,
        title: `Received from ${cleanText(senderName, 50)}`,
        subtitle: cleanText(note || 'UPI collect request', 100),
        counterparty: cleanText(senderName, 80),
        upiId: cleanText(senderUpi, 64),
        amount: cleanAmt,
        cashback: 0,
        status: 'completed' as const,
        paymentMethod: primary ? `${primary.bankName} ${primary.accountMasked}` : 'NavaPay Wallet',
        sourceAccountId: primary ? primary.id : 'wallet',
        utr,
        note: cleanText(note, 120),
        createdAt: serverTimestamp(),
      };
      batch.set(doc(db, 'users', uid, 'transactions', txId), payload);

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${txId}`);
      }
      showToast(`Received ₹${cleanAmt.toLocaleString('en-IN')} from ${senderName}`, 'success');
      return { id: txId, ...payload, createdAt: null };
    },
    [uid, profile, bankAccounts, showToast],
  );

  const addBankAccount = useCallback(
    async (input: {
      bankName: string;
      accountNumber: string;
      ifsc: string;
      accountType: 'savings' | 'current';
      initialBalance: number;
      accentColor: string;
      upiHandle: string;
    }) => {
      if (!uid) throw new Error('Sign in required.');
      const normalizedIfsc = input.ifsc.trim().toUpperCase();
      if (!IFSC_REGEX.test(normalizedIfsc)) {
        throw new Error('IFSC must be 11 characters (e.g. HDFC0001204).');
      }
      const id = makeSafeId('bank');
      const isPrimary = bankAccounts.length === 0;
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid, 'bankAccounts', id), {
        userId: uid,
        bankName: cleanText(input.bankName, 60),
        accountMasked: maskAccountNumber(input.accountNumber),
        ifsc: normalizedIfsc,
        accountType: input.accountType,
        balance: Math.max(0, Math.min(50000000, Math.round(input.initialBalance))),
        upiHandle: cleanText(input.upiHandle, 64),
        isPrimary,
        accentColor: cleanText(input.accentColor, 16),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (isPrimary) {
        batch.update(doc(db, 'users', uid), {
          defaultBankId: id,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        showToast(`${input.bankName} linked successfully`, 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/bankAccounts/${id}`);
      }
    },
    [uid, bankAccounts.length, showToast],
  );

  const setPrimaryBank = useCallback(
    async (accountId: string) => {
      if (!uid) return;
      const batch = writeBatch(db);
      for (const acc of bankAccounts) {
        if (acc.isPrimary !== (acc.id === accountId)) {
          batch.update(doc(db, 'users', uid, 'bankAccounts', acc.id), {
            isPrimary: acc.id === accountId,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.update(doc(db, 'users', uid), {
        defaultBankId: accountId,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        showToast('Primary bank account updated', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/bankAccounts/${accountId}`);
      }
    },
    [uid, bankAccounts, showToast],
  );

  const removeBankAccount = useCallback(
    async (accountId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'bankAccounts', accountId));
        showToast('Bank account unlinked', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${uid}/bankAccounts/${accountId}`);
      }
    },
    [uid, showToast],
  );

  const addDebitCard = useCallback(
    async (input: {
      bankAccountId: string;
      ifsc?: string;
      branchName?: string;
      cardHolderName: string;
      last4: string;
      expiry: string;
      network: CardNetwork;
      pin: string;
      dailyLimit: number;
      accentColor: string;
    }) => {
      if (!uid) throw new Error('Sign in required.');
      const linkedBank = bankAccounts.find((b) => b.id === input.bankAccountId);
      if (!linkedBank) {
        throw new Error('Select a linked bank account for this card.');
      }
      const cleanLast4 = input.last4.replace(/\D/g, '').slice(-4);
      if (!/^[0-9]{4}$/.test(cleanLast4)) {
        throw new Error('Provide the last 4 digits of the debit card.');
      }
      if (!CARD_EXPIRY_REGEX.test(input.expiry)) {
        throw new Error('Expiry must be in MM/YY format.');
      }
      if (!/^\d{4}$/.test(input.pin)) {
        throw new Error('ATM PIN must be exactly 4 digits.');
      }
      const resolvedIfsc = (input.ifsc || linkedBank.ifsc || '').trim().toUpperCase();
      const pinHash = await hashCardPin(input.pin);
      const id = makeSafeId('card');
      const cardData: Record<string, unknown> = {
        userId: uid,
        bankAccountId: linkedBank.id,
        bankName: cleanText(linkedBank.bankName, 60),
        cardHolderName: cleanText(input.cardHolderName, 60),
        cardMasked: maskCardNumber(cleanLast4),
        last4: cleanLast4,
        expiry: input.expiry,
        network: input.network,
        pinHash,
        dailyLimit: Math.max(500, Math.min(500000, Math.round(input.dailyLimit))),
        isFrozen: false,
        onlineEnabled: true,
        contactlessEnabled: true,
        accentColor: cleanText(input.accentColor, 16),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (IFSC_REGEX.test(resolvedIfsc)) {
        cardData.ifsc = resolvedIfsc;
        const info = resolveIfscDetails(resolvedIfsc);
        cardData.branchName = cleanText(input.branchName || info?.branchName || '', 80);
      }
      try {
        await setDoc(doc(db, 'users', uid, 'debitCards', id), cardData);
        showToast(`Debit card •••• ${cleanLast4} loaded with ATM PIN`, 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/debitCards/${id}`);
      }
    },
    [uid, bankAccounts, showToast],
  );

  const loadIfscDebitCardWithPin = useCallback(
    async (input: {
      ifsc: string;
      cardHolderName: string;
      atmPin: string;
      last4?: string;
      expiry?: string;
      network?: CardNetwork;
      dailyLimit?: number;
      bankName?: string;
      branchName?: string;
      accentColor?: string;
    }) => {
      if (!uid || !profile) throw new Error('Sign in required.');
      const resolved = resolveIfscDetails(input.ifsc);
      if (!resolved) {
        throw new Error('Enter a valid 11-character IFSC code (e.g. HDFC0001204).');
      }
      if (!/^\d{4}$/.test(input.atmPin)) {
        throw new Error('ATM PIN must be exactly 4 digits.');
      }
      const bankName = cleanText(input.bankName || resolved.bankName, 60);
      const branchName = cleanText(input.branchName || resolved.branchName, 80);
      const accentColor = cleanText(input.accentColor || resolved.color, 16);
      const holder = cleanText(input.cardHolderName || profile.displayName || 'Card Holder', 60);
      const last4 = (input.last4?.replace(/\D/g, '').slice(-4) || '').padStart(
        4,
        String(Math.floor(1000 + Math.random() * 8999)),
      );
      const cleanLast4 = /^[0-9]{4}$/.test(last4) ? last4 : '4829';
      const expiry = input.expiry && CARD_EXPIRY_REGEX.test(input.expiry) ? input.expiry : '09/30';
      const network = input.network || resolved.network;
      const dailyLimit = Math.max(500, Math.min(500000, Math.round(input.dailyLimit || 50000)));
      const pinHash = await hashCardPin(input.atmPin);

      const batch = writeBatch(db);
      let linkedBank = bankAccounts.find((b) => b.ifsc.toUpperCase() === resolved.ifsc);
      let targetBankId = linkedBank?.id || '';

      if (!linkedBank) {
        targetBankId = makeSafeId('bank');
        const isFirstBank = bankAccounts.length === 0;
        const local = (profile.upiId || 'user@navapay').split('@')[0];
        batch.set(doc(db, 'users', uid, 'bankAccounts', targetBankId), {
          userId: uid,
          bankName,
          accountMasked: `•••• ${cleanLast4}`,
          ifsc: resolved.ifsc,
          accountType: 'savings',
          balance: 25000,
          upiHandle: cleanText(`${local}${resolved.handle}`, 64),
          isPrimary: isFirstBank,
          accentColor,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (isFirstBank) {
          batch.update(doc(db, 'users', uid), {
            defaultBankId: targetBankId,
            updatedAt: serverTimestamp(),
          });
        }
      }

      const cardId = makeSafeId('card');
      batch.set(doc(db, 'users', uid, 'debitCards', cardId), {
        userId: uid,
        bankAccountId: targetBankId,
        bankName,
        ifsc: resolved.ifsc,
        branchName,
        cardHolderName: holder,
        cardMasked: maskCardNumber(cleanLast4),
        last4: cleanLast4,
        expiry,
        network,
        pinHash,
        dailyLimit,
        isFrozen: false,
        onlineEnabled: true,
        contactlessEnabled: true,
        accentColor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        showToast(`${bankName} (${resolved.ifsc}) debit card loaded with ATM PIN`, 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/debitCards/${cardId}`);
      }
    },
    [uid, profile, bankAccounts, showToast],
  );

  const updateDebitCardPin = useCallback(
    async (cardId: string, currentPin: string, newPin: string) => {
      if (!uid) throw new Error('Sign in required.');
      const card = debitCards.find((c) => c.id === cardId);
      if (!card) throw new Error('Debit card not found.');
      const curHash = await hashCardPin(currentPin);
      if (curHash !== card.pinHash) {
        throw new Error('Current Debit Card PIN is incorrect.');
      }
      if (!/^\d{4}$/.test(newPin)) {
        throw new Error('New Card PIN must be exactly 4 digits.');
      }
      const nextHash = await hashCardPin(newPin);
      try {
        await updateDoc(doc(db, 'users', uid, 'debitCards', cardId), {
          pinHash: nextHash,
          updatedAt: serverTimestamp(),
        });
        showToast(`Card •••• ${card.last4} PIN updated`, 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/debitCards/${cardId}`);
      }
    },
    [uid, debitCards, showToast],
  );

  const toggleDebitCardFrozen = useCallback(
    async (card: DebitCard) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'debitCards', card.id), {
          isFrozen: !card.isFrozen,
          updatedAt: serverTimestamp(),
        });
        showToast(
          !card.isFrozen ? `Card •••• ${card.last4} frozen` : `Card •••• ${card.last4} unfrozen`,
          'info',
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/debitCards/${card.id}`);
      }
    },
    [uid, showToast],
  );

  const updateDebitCardControls = useCallback(
    async (
      cardId: string,
      patch: { dailyLimit: number; onlineEnabled: boolean; contactlessEnabled: boolean },
    ) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'debitCards', cardId), {
          dailyLimit: Math.max(500, Math.min(500000, Math.round(patch.dailyLimit))),
          onlineEnabled: patch.onlineEnabled,
          contactlessEnabled: patch.contactlessEnabled,
          updatedAt: serverTimestamp(),
        });
        showToast('Card spend controls updated', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/debitCards/${cardId}`);
      }
    },
    [uid, showToast],
  );

  const removeDebitCard = useCallback(
    async (cardId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'debitCards', cardId));
        showToast('Debit card removed', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${uid}/debitCards/${cardId}`);
      }
    },
    [uid, showToast],
  );

  const addContact = useCallback(
    async (input: {
      name: string;
      phone: string;
      upiId: string;
      bankName: string;
      ifsc: string;
      accountNumber: string;
      transferType: 'upi' | 'mobile' | 'bank';
    }): Promise<Contact> => {
      if (!uid) throw new Error('Sign in required.');
      const id = makeSafeId('contact');
      const payload = {
        userId: uid,
        name: cleanText(input.name, 60),
        phone: cleanText(input.phone.replace(/\D/g, ''), 15),
        upiId: cleanText(input.upiId, 64),
        bankName: cleanText(input.bankName, 60),
        ifsc: cleanText(input.ifsc.toUpperCase(), 11),
        accountMasked: input.accountNumber ? maskAccountNumber(input.accountNumber) : '',
        transferType: input.transferType,
        initials: makeInitials(input.name),
        isFavorite: false,
        createdAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'users', uid, 'contacts', id), payload);
        showToast(`Saved ${payload.name}`, 'success');
        return { id, ...payload, createdAt: null };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/contacts/${id}`);
      }
    },
    [uid, showToast],
  );

  const toggleFavoriteContact = useCallback(
    async (contact: Contact) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'contacts', contact.id), {
          isFavorite: !contact.isFavorite,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/contacts/${contact.id}`);
      }
    },
    [uid],
  );

  const removeContact = useCallback(
    async (contactId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'contacts', contactId));
        showToast('Contact removed', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${uid}/contacts/${contactId}`);
      }
    },
    [uid, showToast],
  );

  const addBiller = useCallback(
    async (input: {
      category: BillerCategory;
      providerName: string;
      nickname: string;
      consumerNumber: string;
      operatorCircle: string;
      dueAmount: number;
      dueDate: string;
      autoPay: boolean;
    }) => {
      if (!uid) throw new Error('Sign in required.');
      const id = makeSafeId('biller');
      try {
        await setDoc(doc(db, 'users', uid, 'billers', id), {
          userId: uid,
          category: input.category,
          providerName: cleanText(input.providerName, 60),
          nickname: cleanText(input.nickname, 40),
          consumerNumber: cleanText(input.consumerNumber, 40),
          operatorCircle: cleanText(input.operatorCircle, 40),
          dueAmount: Math.max(0, Math.min(500000, Math.round(input.dueAmount))),
          dueDate: input.dueDate,
          billStatus: 'due',
          autoPay: input.autoPay,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`${input.nickname} saved to billers`, 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/billers/${id}`);
      }
    },
    [uid, showToast],
  );

  const toggleBillerAutoPay = useCallback(
    async (biller: Biller) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'billers', biller.id), {
          autoPay: !biller.autoPay,
          updatedAt: serverTimestamp(),
        });
        showToast(`AutoPay ${!biller.autoPay ? 'enabled' : 'paused'} for ${biller.nickname}`, 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/billers/${biller.id}`);
      }
    },
    [uid, showToast],
  );

  const refreshBillerDue = useCallback(
    async (biller: Biller, newAmount: number) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'billers', biller.id), {
          dueAmount: Math.max(0, Math.min(500000, Math.round(newAmount))),
          dueDate: addDaysToIso(todayIso(), 5),
          billStatus: 'due',
          updatedAt: serverTimestamp(),
        });
        showToast(`Fetched latest bill for ${biller.nickname}`, 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/billers/${biller.id}`);
      }
    },
    [uid, showToast],
  );

  const removeBiller = useCallback(
    async (billerId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'billers', billerId));
        showToast('Biller removed', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${uid}/billers/${billerId}`);
      }
    },
    [uid, showToast],
  );

  const addReminder = useCallback(
    async (input: {
      billerId: string;
      title: string;
      amount: number;
      dueDate: string;
      frequency: ReminderFrequency;
    }) => {
      if (!uid) throw new Error('Sign in required.');
      const id = makeSafeId('rem');
      try {
        await setDoc(doc(db, 'users', uid, 'reminders', id), {
          userId: uid,
          billerId: input.billerId,
          title: cleanText(input.title, 60),
          amount: Math.max(0, Math.min(500000, Math.round(input.amount))),
          dueDate: input.dueDate,
          frequency: input.frequency,
          enabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Bill reminder scheduled', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/reminders/${id}`);
      }
    },
    [uid, showToast],
  );

  const toggleReminder = useCallback(
    async (reminder: BillReminder) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'reminders', reminder.id), {
          enabled: !reminder.enabled,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/reminders/${reminder.id}`);
      }
    },
    [uid],
  );

  const removeReminder = useCallback(
    async (reminderId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'reminders', reminderId));
        showToast('Reminder deleted', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${uid}/reminders/${reminderId}`);
      }
    },
    [uid, showToast],
  );

  const updateProfileInfo = useCallback(
    async (input: { displayName: string; phone: string; upiId: string }) => {
      if (!uid || !profile) throw new Error('Sign in required.');
      const normalizedUpi = cleanText(input.upiId.toLowerCase(), 64);
      if (!UPI_ID_REGEX.test(normalizedUpi)) {
        throw new Error('Enter a valid UPI ID (e.g. name@navapay).');
      }
      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: cleanText(input.displayName, 80),
          phone: cleanText(input.phone, 20),
          upiId: normalizedUpi,
          updatedAt: serverTimestamp(),
        });
        showToast('Profile updated', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [uid, profile, showToast],
  );

  const updateUpiPin = useCallback(
    async (currentPin: string, newPin: string) => {
      if (!uid || !profile) throw new Error('Sign in required.');
      const currentHash = await hashUpiPin(currentPin);
      if (currentHash !== profile.upiPinHash) {
        throw new Error('Current PIN is incorrect. Default demo PIN is 1234.');
      }
      if (!/^\d{4}$/.test(newPin)) {
        throw new Error('New UPI PIN must be exactly 4 digits.');
      }
      const nextHash = await hashUpiPin(newPin);
      try {
        await updateDoc(doc(db, 'users', uid), {
          upiPinHash: nextHash,
          updatedAt: serverTimestamp(),
        });
        showToast('UPI PIN changed successfully', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [uid, profile, showToast],
  );

  const value = useMemo<WalletContextValue>(
    () => ({
      user,
      authReady,
      dataLoading,
      profile,
      bankAccounts,
      debitCards,
      contacts,
      billers,
      transactions,
      reminders,
      pendingPayment,
      selectedReceipt,
      toast,
      isSeeding,
      signingIn,
      isOffline,
      retryingConnection,
      fatalError,
      retryConnection,
      signInWithGoogle,
      driveConnected,
      driveConnecting,
      connectGoogleDrive,
      disconnectGoogleDrive,
      invalidateDriveToken,
      getActiveDriveToken,
      sendPhoneOtp,
      verifyPhoneOtp,
      resetPhoneOtp,
      phoneOtpSentTo,
      sendingOtp,
      verifyingOtp,
      logout,
      openPayment: setPendingPayment,
      closePayment: () => setPendingPayment(null),
      openReceipt: setSelectedReceipt,
      showToast,
      loadStarterData,
      executePayment,
      topUpWallet,
      addBankAccount,
      setPrimaryBank,
      removeBankAccount,
      addDebitCard,
      loadIfscDebitCardWithPin,
      updateDebitCardPin,
      toggleDebitCardFrozen,
      updateDebitCardControls,
      removeDebitCard,
      addContact,
      toggleFavoriteContact,
      removeContact,
      addBiller,
      toggleBillerAutoPay,
      refreshBillerDue,
      removeBiller,
      addReminder,
      toggleReminder,
      removeReminder,
      updateProfileInfo,
      updateUpiPin,
      simulateReceiveMoney,
    }),
    [
      user,
      authReady,
      dataLoading,
      profile,
      bankAccounts,
      debitCards,
      contacts,
      billers,
      transactions,
      reminders,
      pendingPayment,
      selectedReceipt,
      toast,
      isSeeding,
      signingIn,
      isOffline,
      retryingConnection,
      fatalError,
      retryConnection,
      signInWithGoogle,
      driveConnected,
      driveConnecting,
      connectGoogleDrive,
      disconnectGoogleDrive,
      invalidateDriveToken,
      getActiveDriveToken,
      sendPhoneOtp,
      verifyPhoneOtp,
      resetPhoneOtp,
      phoneOtpSentTo,
      sendingOtp,
      verifyingOtp,
      logout,
      showToast,
      loadStarterData,
      executePayment,
      topUpWallet,
      addBankAccount,
      setPrimaryBank,
      removeBankAccount,
      addDebitCard,
      loadIfscDebitCardWithPin,
      updateDebitCardPin,
      toggleDebitCardFrozen,
      updateDebitCardControls,
      removeDebitCard,
      addContact,
      toggleFavoriteContact,
      removeContact,
      addBiller,
      toggleBillerAutoPay,
      refreshBillerDue,
      removeBiller,
      addReminder,
      toggleReminder,
      removeReminder,
      updateProfileInfo,
      updateUpiPin,
      simulateReceiveMoney,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
