import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  CreditCard,
  KeyRound,
  Landmark,
  Lock,
  Plus,
  Search,
  Snowflake,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import type { DebitCard } from '../lib/types';
import { formatINR } from '../lib/validation';

interface WalletViewProps {
  onOpenAddBank: () => void;
  onOpenLinkDebitCard: (mode: 'card' | 'ifsc' | 'manual') => void;
}

export function WalletView({ onOpenAddBank, onOpenLinkDebitCard }: WalletViewProps) {
  const {
    profile,
    bankAccounts,
    debitCards,
    topUpWallet,
    setPrimaryBank,
    removeBankAccount,
    updateDebitCardPin,
    toggleDebitCardFrozen,
    updateDebitCardControls,
    removeDebitCard,
    updateProfileInfo,
    updateUpiPin,
    showToast,
  } = useWallet();

  // Debit card modals/editors
  const [cardSearch, setCardSearch] = useState('');
  const [pinCard, setPinCard] = useState<DebitCard | null>(null);
  const [cardCurrentPin, setCardCurrentPin] = useState('');
  const [cardNewPin, setCardNewPin] = useState('');
  const [cardPinError, setCardPinError] = useState('');
  const [savingCardPin, setSavingCardPin] = useState(false);

  // Top-up state
  const [topupAmount, setTopupAmount] = useState('1000');
  const [sourceBankId, setSourceBankId] = useState(bankAccounts[0]?.id || '');
  const [topupPin, setTopupPin] = useState('');
  const [topupError, setTopupError] = useState('');
  const [toppingUp, setToppingUp] = useState(false);

  // Profile state
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [upiId, setUpiId] = useState(profile?.upiId || '');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setUpiId(profile.upiId || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!sourceBankId && bankAccounts.length > 0) {
      setSourceBankId(bankAccounts[0].id);
    }
  }, [bankAccounts, sourceBankId]);

  // PIN change state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  if (!profile) return null;

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopupError('');
    const chosenBank = sourceBankId || bankAccounts[0]?.id;
    if (!chosenBank) {
      setTopupError('Link a bank account first.');
      return;
    }
    setToppingUp(true);
    try {
      await topUpWallet(Number(topupAmount), chosenBank, topupPin);
      setTopupPin('');
    } catch (err) {
      setTopupError(err instanceof Error ? err.message : 'Top-up failed.');
    } finally {
      setToppingUp(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      await updateProfileInfo({
        displayName: displayName || profile.displayName,
        phone,
        upiId: upiId || profile.upiId,
      });
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setSavingPin(true);
    try {
      await updateUpiPin(currentPin, newPin);
      setCurrentPin('');
      setNewPin('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'PIN update failed.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(profile.upiId);
      showToast('UPI ID copied', 'info');
    } catch {
      showToast(profile.upiId, 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#17122B]">Wallet &amp; bank accounts</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Top up your NavaPay Wallet, link banks, manage your UPI ID, and update your PIN.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onOpenLinkDebitCard(bankAccounts.length > 0 ? 'manual' : 'card')}
            className="h-10 px-4 rounded-xl bg-[#F5F3FF] text-[#4C1D95] text-xs font-semibold hover:bg-[#EDE9FE] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <CreditCard className="h-4 w-4" />
            Link debit card
          </button>
          <button
            type="button"
            onClick={onOpenAddBank}
            className="h-10 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Link bank account
          </button>
        </div>
      </div>

      {/* Wallet Top-up + My QR */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-[#F5F3FF] text-[#5B21B6] flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">NavaPay Wallet balance</p>
                <p className="font-mono text-2xl font-bold text-[#17122B] tabular-nums">
                  {formatINR(profile.walletBalance, true)}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Cashback earned</p>
              <p className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                {formatINR(profile.cashbackEarned)}
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleTopUp(e)} className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Add amount (₹)</label>
                <input
                  type="number"
                  min="10"
                  max="100000"
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Source bank</label>
                <select
                  value={sourceBankId || bankAccounts[0]?.id || ''}
                  onChange={(e) => setSourceBankId(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                >
                  {bankAccounts.length === 0 ? (
                    <option value="">No bank linked</option>
                  ) : (
                    bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bankName} {b.accountMasked}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">4-digit UPI PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={topupPin}
                  onChange={(e) => setTopupPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="1234"
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
            </div>

            {topupError && <p className="text-xs font-medium text-rose-600">{topupError}</p>}

            <button
              type="submit"
              disabled={toppingUp || bankAccounts.length === 0}
              className="h-11 px-6 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {toppingUp ? 'Adding money…' : `Add ${formatINR(Number(topupAmount) || 0)} to Wallet`}
            </button>
          </form>
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col items-center justify-center text-center gap-3">
          <div className="p-3 bg-white rounded-2xl border border-slate-200">
            <QRCodeSVG
              value={`upi://pay?pa=${encodeURIComponent(profile.upiId)}&pn=${encodeURIComponent(profile.displayName)}&cu=INR`}
              size={140}
              fgColor="#1B1033"
              level="M"
            />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-[#17122B]">{profile.displayName}</p>
            <button
              type="button"
              onClick={() => void handleCopyUpi()}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-mono text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
            >
              {profile.upiId}
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Debit Cards with PIN */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#17122B]">
              ATM &amp; debit cards with PIN ({debitCards.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Search by ATM card number or IFSC code to link the issuing bank and set a 4-digit ATM PIN.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onOpenLinkDebitCard(bankAccounts.length > 0 ? 'manual' : 'card')}
              className="h-9 px-3.5 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Link debit card
            </button>
            <button
              type="button"
              onClick={() => onOpenLinkDebitCard('card')}
              className="h-9 px-3.5 rounded-xl bg-[#F5F3FF] text-[#4C1D95] text-xs font-semibold hover:bg-[#EDE9FE] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              Search ATM card
            </button>
            <button
              type="button"
              onClick={() => onOpenLinkDebitCard('ifsc')}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-[#17122B] text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Load by IFSC
            </button>
          </div>
        </div>

        {debitCards.length > 0 && (
          <div className="relative max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={cardSearch}
              onChange={(e) => setCardSearch(e.target.value)}
              placeholder="Search cards by bank, IFSC, or last 4"
              className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-xs focus:outline-none focus:border-[#5B21B6]"
            />
          </div>
        )}

        {debitCards.length === 0 ? (
          <div className="py-8 text-center rounded-2xl bg-[#F5F6FA]">
            <CreditCard className="h-6 w-6 text-[#5B21B6] mx-auto" />
            <p className="mt-2 text-sm font-medium text-[#17122B]">No ATM debit cards linked yet</p>
            <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
              Link a debit card with a 4-digit ATM PIN directly to your bank, search by card number, or load via IFSC code.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onOpenLinkDebitCard(bankAccounts.length > 0 ? 'manual' : 'card')}
                className="h-9 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] cursor-pointer"
              >
                Link debit card with ATM PIN
              </button>
              <button
                type="button"
                onClick={() => onOpenLinkDebitCard('card')}
                className="h-9 px-4 rounded-xl bg-[#F5F3FF] text-[#4C1D95] text-xs font-semibold hover:bg-[#EDE9FE] cursor-pointer"
              >
                Search ATM card
              </button>
              <button
                type="button"
                onClick={() => onOpenLinkDebitCard('ifsc')}
                className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-[#17122B] text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Load by IFSC code
              </button>
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {debitCards
              .filter((card) => {
                const q = cardSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  card.bankName.toLowerCase().includes(q) ||
                  (card.ifsc || '').toLowerCase().includes(q) ||
                  card.last4.includes(q) ||
                  card.cardHolderName.toLowerCase().includes(q)
                );
              })
              .map((card) => {
              const netLabel =
                card.network === 'rupay' ? 'RuPay' : card.network === 'visa' ? 'VISA' : 'Mastercard';
              return (
                <div key={card.id} className="space-y-3">
                  {/* Card Visual */}
                  <div
                    className={`rounded-2xl p-5 text-white flex flex-col justify-between min-h-[168px] transition-opacity ${
                      card.isFrozen ? 'opacity-65' : ''
                    }`}
                    style={{ backgroundColor: card.accentColor || '#2E1065' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-white/95 truncate block">{card.bankName}</span>
                        {card.ifsc && (
                          <span className="font-mono text-[11px] text-white/75 truncate block mt-0.5">
                            IFSC: {card.ifsc}
                            {card.branchName ? ` · ${card.branchName}` : ''}
                          </span>
                        )}
                      </div>
                      <span className="font-display text-xs font-extrabold uppercase tracking-wider shrink-0">
                        {netLabel}
                      </span>
                    </div>

                    <p className="font-mono text-lg tracking-widest tabular-nums">
                      {card.cardMasked}
                    </p>

                    <div className="flex items-end justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] text-white/65">Card Holder</p>
                        <p className="font-semibold truncate">{card.cardHolderName}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[10px] text-white/65">
                          {card.isFrozen ? 'Frozen' : 'Valid Thru'}
                        </p>
                        <p className="font-mono font-semibold">{card.expiry}</p>
                      </div>
                    </div>
                  </div>

                  {/* Card Security & PIN Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPinCard(card);
                          setCardCurrentPin('');
                          setCardNewPin('');
                          setCardPinError('');
                        }}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#17122B] hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-[#5B21B6]" />
                        ATM PIN
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleDebitCardFrozen(card)}
                        className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          card.isFrozen
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Snowflake className="h-3.5 w-3.5" />
                        {card.isFrozen ? 'Unfreeze' : 'Freeze'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateDebitCardControls(card.id, {
                            dailyLimit: card.dailyLimit,
                            onlineEnabled: !card.onlineEnabled,
                            contactlessEnabled: card.contactlessEnabled,
                          })
                        }
                        className={`h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          card.onlineEnabled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-500'
                        }`}
                      >
                        Online {card.onlineEnabled ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateDebitCardControls(card.id, {
                            dailyLimit: card.dailyLimit,
                            onlineEnabled: card.onlineEnabled,
                            contactlessEnabled: !card.contactlessEnabled,
                          })
                        }
                        className={`h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          card.contactlessEnabled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-500'
                        }`}
                      >
                        Tap {card.contactlessEnabled ? 'On' : 'Off'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeDebitCard(card.id)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label="Remove debit card"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 px-1 font-mono tabular-nums">
                    Daily limit: {formatINR(card.dailyLimit)} · PIN protected
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Linked Bank Accounts */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-base font-bold text-[#17122B]">
            Linked bank accounts ({bankAccounts.length})
          </h3>
        </div>
        {bankAccounts.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-600">No bank accounts linked yet.</p>
            <button
              type="button"
              onClick={onOpenAddBank}
              className="mt-3 h-9 px-4 rounded-xl bg-[#F5F3FF] text-[#4C1D95] text-xs font-semibold hover:bg-[#EDE9FE] cursor-pointer"
            >
              Link your first bank
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-xl text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: acc.accentColor || '#1E3A8A' }}
                    >
                      <Landmark className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#17122B] truncate">{acc.bankName}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {acc.accountMasked} · {acc.ifsc}
                      </p>
                    </div>
                  </div>
                  <p className="font-mono text-base font-bold text-[#17122B] tabular-nums shrink-0">
                    {formatINR(acc.balance)}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {acc.isPrimary ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                      Primary UPI bank
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void setPrimaryBank(acc.id)}
                      className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
                    >
                      Set as primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void removeBankAccount(acc.id)}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    aria-label="Unlink bank account"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Profile & UPI PIN Settings */}
      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={(e) => void handleSaveProfile(e)} className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-[#5B21B6]" />
            <h3 className="font-display text-base font-bold text-[#17122B]">UPI profile</h3>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Display name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={profile.displayName}
              className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">UPI ID</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder={profile.upiId}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98401 22310"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
              />
            </div>
          </div>
          {profileError && <p className="text-xs font-medium text-rose-600">{profileError}</p>}
          <button
            type="submit"
            disabled={savingProfile}
            className="h-10 px-5 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] disabled:opacity-50 cursor-pointer"
          >
            {savingProfile ? 'Saving…' : 'Save profile'}
          </button>
        </form>

        <form onSubmit={(e) => void handleChangePin(e)} className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#5B21B6]" />
            <h3 className="font-display text-base font-bold text-[#17122B]">Change UPI PIN</h3>
          </div>
          <p className="text-xs text-slate-500">
            Your simulated 4-digit PIN is hashed with SHA-256 before saving. Default demo PIN is 1234.
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Current PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                placeholder="1234"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">New 4-digit PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
          </div>
          {pinError && <p className="text-xs font-medium text-rose-600">{pinError}</p>}
          <button
            type="submit"
            disabled={savingPin}
            className="h-10 px-5 rounded-xl bg-[#17122B] text-white text-xs font-semibold hover:bg-[#2E1065] disabled:opacity-50 cursor-pointer"
          >
            {savingPin ? 'Updating…' : 'Update UPI PIN'}
          </button>
        </form>
      </div>

      {/* Change Debit Card PIN Modal */}
      {pinCard && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Change debit card PIN"
        >
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#5B21B6]" />
                <h2 className="font-display text-base font-bold text-[#17122B]">
                  Change PIN · •••• {pinCard.last4}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPinCard(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setCardPinError('');
                setSavingCardPin(true);
                try {
                  await updateDebitCardPin(pinCard.id, cardCurrentPin, cardNewPin);
                  setPinCard(null);
                } catch (err) {
                  setCardPinError(err instanceof Error ? err.message : 'Could not update Card PIN.');
                } finally {
                  setSavingCardPin(false);
                }
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Current 4-digit Card PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={cardCurrentPin}
                  onChange={(e) => setCardCurrentPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">New 4-digit Card PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={cardNewPin}
                  onChange={(e) => setCardNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
              {cardPinError && <p className="text-xs font-medium text-rose-600">{cardPinError}</p>}
              <button
                type="submit"
                disabled={savingCardPin}
                className="w-full h-11 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-50 cursor-pointer"
              >
                {savingCardPin ? 'Updating PIN…' : 'Save new Card PIN'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
