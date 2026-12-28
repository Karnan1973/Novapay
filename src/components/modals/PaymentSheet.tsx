import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Delete,
  Landmark,
  Lock,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import type { PendingPaymentIntent, TransactionRecord } from '../../lib/types';
import { formatINR } from '../../lib/validation';

interface DeductionSummary {
  accountLabel: string;
  amount: number;
  previousBalance: number;
  newBalance: number;
}

export function PaymentSheet() {
  const { pendingPayment, closePayment, bankAccounts, debitCards, profile, executePayment, openReceipt } = useWallet();
  const [step, setStep] = useState<'confirm' | 'pin' | 'success'>('confirm');
  const [sourceId, setSourceId] = useState<string>('wallet');
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [completedTx, setCompletedTx] = useState<TransactionRecord | null>(null);
  const [deduction, setDeduction] = useState<DeductionSummary | null>(null);

  // Track which payment intent instance has been initialized so live Firestore
  // balance updates after payment commit NEVER reset the sheet back to 'confirm'.
  const initializedIntentRef = useRef<PendingPaymentIntent | null>(null);

  useEffect(() => {
    if (!pendingPayment) {
      initializedIntentRef.current = null;
      return;
    }
    if (initializedIntentRef.current === pendingPayment) {
      return;
    }
    initializedIntentRef.current = pendingPayment;
    setStep('confirm');
    setPin('');
    setError('');
    setCompletedTx(null);
    setDeduction(null);
    if (pendingPayment.fixedSourceId) {
      setSourceId(pendingPayment.fixedSourceId);
    } else {
      const primary = bankAccounts.find((b) => b.isPrimary) || bankAccounts[0];
      if (primary && primary.balance >= pendingPayment.amount) {
        setSourceId(primary.id);
      } else {
        const activeCard = debitCards.find((c) => {
          if (c.isFrozen || !c.onlineEnabled || c.dailyLimit < pendingPayment.amount) return false;
          const bank = bankAccounts.find((b) => b.id === c.bankAccountId);
          return Boolean(bank && bank.balance >= pendingPayment.amount);
        });
        if (activeCard) {
          setSourceId(`card:${activeCard.id}`);
        } else {
          setSourceId('wallet');
        }
      }
    }
  }, [pendingPayment, bankAccounts, debitCards]);

  const isCardSource = sourceId.startsWith('card:');
  const selectedCard = isCardSource ? debitCards.find((c) => c.id === sourceId.slice(5)) : null;
  const selectedCardBank = selectedCard
    ? bankAccounts.find((b) => b.id === selectedCard.bankAccountId)
    : null;
  const selectedBank = !isCardSource && sourceId !== 'wallet'
    ? bankAccounts.find((b) => b.id === sourceId)
    : null;

  const estimatedCashback =
    pendingPayment && pendingPayment.cashbackRate && pendingPayment.cashbackRate > 0
      ? Math.min(250, Math.round(pendingPayment.amount * pendingPayment.cashbackRate))
      : 0;

  const activeSourceBalance = isCardSource
    ? selectedCardBank?.balance ?? 0
    : sourceId === 'wallet'
      ? profile?.walletBalance ?? 0
      : selectedBank?.balance ?? 0;

  const activeSourceLabel = isCardSource
    ? selectedCardBank
      ? `${selectedCardBank.bankName} ${selectedCardBank.accountMasked} (via •••• ${selectedCard?.last4 || ''})`
      : selectedCard
        ? `${selectedCard.bankName} Debit •••• ${selectedCard.last4}`
        : 'Debit Card'
    : sourceId === 'wallet'
      ? 'NavaPay Wallet'
      : selectedBank
        ? `${selectedBank.bankName} ${selectedBank.accountMasked}`
        : 'Bank Account';

  const sourceIssue = (() => {
    if (!pendingPayment) return '';
    if (isCardSource) {
      if (!selectedCard) return 'Selected debit card is no longer available.';
      if (selectedCard.isFrozen) return 'This debit card is frozen. Unfreeze it in Wallet to pay.';
      if (!selectedCard.onlineEnabled) return 'Online payments are off for this debit card.';
      if (pendingPayment.amount > selectedCard.dailyLimit) {
        return `Amount exceeds this card's daily limit of ${formatINR(selectedCard.dailyLimit)}.`;
      }
      if (!selectedCardBank) return 'Linked bank account for this debit card was not found.';
      if (selectedCardBank.balance < pendingPayment.amount) {
        return `Insufficient balance in ${selectedCardBank.bankName} (${formatINR(selectedCardBank.balance)}).`;
      }
      return '';
    }
    if (sourceId === 'wallet') {
      if ((profile?.walletBalance ?? 0) < pendingPayment.amount) {
        return `Insufficient Wallet balance (${formatINR(profile?.walletBalance ?? 0, true)}).`;
      }
      return '';
    }
    if (selectedBank && selectedBank.balance < pendingPayment.amount) {
      return `Insufficient balance in ${selectedBank.bankName} (${formatINR(selectedBank.balance)}).`;
    }
    return '';
  })();

  const submitPin = async (pinToSubmit: string) => {
    if (!pendingPayment || submitting) return;
    if (pinToSubmit.length !== 4) {
      setError(isCardSource ? 'Enter all 4 digits of your Debit Card PIN.' : 'Enter all 4 digits of your UPI PIN.');
      return;
    }
    const prevBal = activeSourceBalance;
    const acctLabel = activeSourceLabel;
    const deductAmt = Math.round(Number(pendingPayment.amount) * 100) / 100;
    const nextBal = Math.round((prevBal - deductAmt + (sourceId === 'wallet' ? estimatedCashback : 0)) * 100) / 100;

    setSubmitting(true);
    setError('');
    try {
      const receipt = await executePayment(pendingPayment, sourceId, pinToSubmit);
      setDeduction({
        accountLabel: acctLabel,
        amount: deductAmt,
        previousBalance: prevBal,
        newBalance: Math.max(0, nextBal),
      });
      setCompletedTx(receipt);
      setStep('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed. Please retry.');
      setPin('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (submitting || pin.length >= 4) return;
    setError('');
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      window.setTimeout(() => {
        void submitPin(next);
      }, 120);
    }
  };

  const handleBackspace = () => {
    if (submitting) return;
    setPin((p) => p.slice(0, -1));
  };

  // Physical keyboard support during PIN entry
  useEffect(() => {
    if (!pendingPayment || step !== 'pin') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (submitting) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length === 4) {
        e.preventDefault();
        void submitPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!pendingPayment || !profile) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm payment"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl max-h-[92vh] overflow-y-auto">
        {/* Grab handle on mobile */}
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <h2 className="font-display text-base font-bold text-[#17122B]">
              {step === 'confirm' && 'Confirm payment'}
              {step === 'pin' && (isCardSource ? 'Enter 4-digit ATM PIN' : 'Enter UPI PIN')}
              {step === 'success' && 'Payment completed'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[260px]">
              {pendingPayment.counterparty}
            </p>
          </div>
          <button
            type="button"
            onClick={closePayment}
            className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            aria-label="Close payment sheet"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === 'confirm' && (
          <div className="p-6 space-y-5">
            <div className="flex items-baseline justify-between pb-4 border-b border-slate-100">
              <div>
                <p className="text-sm font-semibold text-[#17122B]">{pendingPayment.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{pendingPayment.subtitle}</p>
              </div>
              <p className="font-mono text-2xl font-semibold text-[#17122B] tabular-nums shrink-0 pl-4">
                {formatINR(pendingPayment.amount)}
              </p>
            </div>

            {estimatedCashback > 0 && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 rounded-xl px-3.5 py-2.5">
                You will earn {formatINR(estimatedCashback)} cashback into your NavaPay Wallet after payment.
              </p>
            )}

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2.5">Pay using</p>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {!pendingPayment.fixedSourceId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSourceId('wallet');
                      setError('');
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      sourceId === 'wallet'
                        ? 'border-[#5B21B6] bg-[#F5F3FF]'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-[#5B21B6] text-white flex items-center justify-center shrink-0">
                        <Wallet className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#17122B] truncate">NavaPay Wallet</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          Balance {formatINR(profile.walletBalance, true)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-full border-2 shrink-0 ${
                        sourceId === 'wallet' ? 'border-[#5B21B6] bg-[#5B21B6]' : 'border-slate-300'
                      }`}
                    />
                  </button>
                )}

                {bankAccounts.map((acc) => {
                  if (pendingPayment.targetBankId === acc.id) return null;
                  if (pendingPayment.fixedSourceId && pendingPayment.fixedSourceId !== acc.id) return null;
                  const active = sourceId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setSourceId(acc.id);
                        setError('');
                      }}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active ? 'border-[#5B21B6] bg-[#F5F3FF]' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-9 w-9 rounded-lg text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: acc.accentColor || '#1E3A8A' }}
                        >
                          <Landmark className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#17122B] truncate">
                            {acc.bankName} {acc.accountMasked}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            Balance {formatINR(acc.balance)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`h-4 w-4 rounded-full border-2 shrink-0 ${
                          active ? 'border-[#5B21B6] bg-[#5B21B6]' : 'border-slate-300'
                        }`}
                      />
                    </button>
                  );
                })}

                {!pendingPayment.fixedSourceId && debitCards.map((card) => {
                  const key = `card:${card.id}`;
                  const active = sourceId === key;
                  const netLabel = card.network === 'rupay' ? 'RuPay' : card.network === 'visa' ? 'VISA' : 'Mastercard';
                  const linkedBank = bankAccounts.find((b) => b.id === card.bankAccountId);
                  const disabled = card.isFrozen || !card.onlineEnabled;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSourceId(key);
                        setError('');
                      }}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors ${
                        disabled
                          ? 'opacity-50 cursor-not-allowed border-slate-200 bg-slate-50'
                          : active
                            ? 'border-[#5B21B6] bg-[#F5F3FF] cursor-pointer'
                            : 'border-slate-200 hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-9 w-9 rounded-lg text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: card.accentColor || '#2E1065' }}
                        >
                          <CreditCard className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#17122B] truncate">
                            {netLabel} Debit •••• {card.last4}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {card.isFrozen
                              ? 'Frozen · Unfreeze in Wallet'
                              : !card.onlineEnabled
                                ? 'Online payments off'
                                : `${card.bankName}${linkedBank ? ` · Bal ${formatINR(linkedBank.balance)}` : ''} · Limit ${formatINR(card.dailyLimit)}`}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`h-4 w-4 rounded-full border-2 shrink-0 ${
                          active ? 'border-[#5B21B6] bg-[#5B21B6]' : 'border-slate-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {isCardSource && selectedCardBank && !sourceIssue && (
              <div className="rounded-xl bg-[#F5F3FF] border border-violet-200/70 px-3.5 py-2.5 text-xs text-[#4C1D95] flex items-center justify-between gap-2">
                <span className="truncate">Auto-deduct from {selectedCardBank.bankName}</span>
                <span className="font-mono font-semibold tabular-nums shrink-0">
                  {formatINR(selectedCardBank.balance)} → {formatINR(selectedCardBank.balance - pendingPayment.amount)}
                </span>
              </div>
            )}

            {(error || sourceIssue) && (
              <p className="text-xs font-medium text-rose-600">{error || sourceIssue}</p>
            )}

            <button
              type="button"
              disabled={Boolean(sourceIssue)}
              onClick={() => {
                setError('');
                setPin('');
                setStep('pin');
              }}
              className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-45 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              Proceed to pay {formatINR(pendingPayment.amount)}
            </button>
            <p className="text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {isCardSource
                ? 'Simulated card flow · Auto-deducts after 4-digit ATM PIN'
                : 'Simulated UPI flow · Default PIN is 1234'}
            </p>
          </div>
        )}

        {step === 'pin' && (
          <div className="p-6 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-500 pb-3 border-b border-slate-100">
              <span className="truncate pr-2">
                To {pendingPayment.counterparty} · {isCardSource ? `Card •••• ${selectedCard?.last4 || ''}` : activeSourceLabel}
              </span>
              <span className="font-mono font-semibold text-[#17122B] tabular-nums shrink-0">
                {formatINR(pendingPayment.amount)}
              </span>
            </div>

            <div className="text-center space-y-3 py-1">
              <p className="text-sm font-semibold text-[#17122B]">
                {isCardSource
                  ? `Enter 4-digit ATM PIN for •••• ${selectedCard?.last4 || ''}`
                  : 'Enter 4-digit UPI PIN'}
              </p>
              <div className="flex items-center justify-center gap-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`h-11 w-11 rounded-xl border-2 flex items-center justify-center font-mono text-xl font-bold transition-colors ${
                      pin.length > idx
                        ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#5B21B6]'
                        : 'border-slate-200 bg-slate-50 text-slate-300'
                    }`}
                  >
                    {pin.length > idx ? '•' : ''}
                  </div>
                ))}
              </div>
              {error ? (
                <p className="text-xs font-medium text-rose-600">{error}</p>
              ) : (
                <p className="text-xs text-slate-500">
                  {isCardSource
                    ? `Auto-deducts ${formatINR(pendingPayment.amount)} from ${selectedCardBank?.bankName || 'linked bank'} on 4th digit`
                    : 'Default demo PIN is 1234 · Auto-submits on 4th digit'}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDigit(d)}
                  className="h-12 rounded-xl border border-slate-200 text-lg font-display font-semibold text-[#17122B] hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError('');
                  setPin('');
                  setStep('confirm');
                }}
                className="h-12 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDigit('0')}
                className="h-12 rounded-xl border border-slate-200 text-lg font-display font-semibold text-[#17122B] hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleBackspace}
                className="h-12 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                aria-label="Backspace"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              disabled={submitting || pin.length !== 4}
              onClick={() => void submitPin(pin)}
              className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-45 transition-colors cursor-pointer"
            >
              {submitting ? 'Deducting & authorizing…' : 'Confirm & pay'}
            </button>
          </div>
        )}

        {step === 'success' && completedTx && (
          <div className="p-6 text-center space-y-5">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <p className="font-mono text-3xl font-bold text-[#17122B] tabular-nums">
                {formatINR(completedTx.amount)}
              </p>
              <p className="mt-1 text-sm font-semibold text-emerald-700">{completedTx.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {completedTx.paymentMethod} · UTR {completedTx.utr}
              </p>

              {deduction && (
                <div className="mt-4 rounded-xl bg-[#F5F6FA] border border-slate-200 px-4 py-3 text-left text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Deducted from</span>
                    <span className="font-semibold text-[#17122B] truncate">{deduction.accountLabel}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="text-slate-500 font-sans">Balance updated</span>
                    <span className="font-semibold text-emerald-700">
                      {formatINR(deduction.previousBalance)} → {formatINR(deduction.newBalance)}
                    </span>
                  </div>
                </div>
              )}

              {completedTx.cashback > 0 && (
                <p className="mt-3 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2 inline-block">
                  Cashback earned: {formatINR(completedTx.cashback)}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  closePayment();
                  openReceipt(completedTx);
                }}
                className="h-11 rounded-xl border border-slate-200 text-sm font-semibold text-[#17122B] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                View receipt
              </button>
              <button
                type="button"
                onClick={closePayment}
                className="h-11 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
