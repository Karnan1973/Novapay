import { useEffect, useMemo, useState } from 'react';
import { CreditCard, Eye, EyeOff, Landmark, Loader2, Lock, Search, ShieldCheck, X } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import {
  BANK_CATEGORIES,
  BANK_SEARCH_DIRECTORY,
  lookupIfscLive,
  resolveBankByAtmCard,
  resolveIfscDetails,
  SAMPLE_ATM_CARDS,
  SAMPLE_IFSC_CODES,
  type BankCategory,
  type ResolvedIfscInfo,
} from '../../lib/constants';
import type { CardNetwork } from '../../lib/types';
import { CARD_EXPIRY_REGEX, formatINR } from '../../lib/validation';

interface AddDebitCardModalProps {
  initialMode?: 'card' | 'ifsc' | 'manual';
  onClose: () => void;
}

const CARD_THEMES = [
  { label: 'Royal Plum', value: '#2E1065' },
  { label: 'Deep Navy', value: '#0F294A' },
  { label: 'Midnight Slate', value: '#1E293B' },
  { label: 'Emerald Dark', value: '#064E3B' },
];

export function AddDebitCardModal({ initialMode = 'card', onClose }: AddDebitCardModalProps) {
  const { bankAccounts, profile, addDebitCard, loadIfscDebitCardWithPin } = useWallet();
  const [mode, setMode] = useState<'card' | 'ifsc' | 'manual'>(initialMode);

  // ATM Card Search & Bank Link state
  const [cardNumber, setCardNumber] = useState('');
  const [bankQuery, setBankQuery] = useState('');
  const [bankCategory, setBankCategory] = useState<'All' | BankCategory>('All');
  const [selectedSearchBank, setSelectedSearchBank] = useState<ResolvedIfscInfo | null>(null);

  // IFSC Loader state (supports live lookup of 160,000+ Indian branches + 66-bank directory)
  const [ifscInput, setIfscInput] = useState(SAMPLE_IFSC_CODES[0].ifsc);
  const [ifscSearchQuery, setIfscSearchQuery] = useState('');
  const [liveIfscInfo, setLiveIfscInfo] = useState<ResolvedIfscInfo | null>(null);
  const [lookingUpIfsc, setLookingUpIfsc] = useState(false);

  const localIfscInfo = useMemo(() => resolveIfscDetails(ifscInput), [ifscInput]);
  const resolvedIfsc =
    liveIfscInfo && liveIfscInfo.ifsc === ifscInput.trim().toUpperCase()
      ? liveIfscInfo
      : localIfscInfo;

  // Live IFSC lookup whenever user enters a valid 11-char Indian IFSC code
  useEffect(() => {
    const clean = ifscInput.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean)) {
      setLiveIfscInfo(null);
      setLookingUpIfsc(false);
      return;
    }
    const ac = new AbortController();
    setLookingUpIfsc(true);
    void lookupIfscLive(clean, ac.signal).then((info) => {
      if (!ac.signal.aborted && info) {
        setLiveIfscInfo(info);
        setNetwork(info.network);
        setAccentColor(info.color);
      }
      if (!ac.signal.aborted) {
        setLookingUpIfsc(false);
      }
    });
    return () => ac.abort();
  }, [ifscInput]);

  // Card BIN Lookup derived state
  const binResult = useMemo(() => resolveBankByAtmCard(cardNumber), [cardNumber]);
  const activeCardBank = selectedSearchBank || binResult.bank;

  const filterDirectory = (rawQuery: string, category: 'All' | BankCategory) => {
    const q = rawQuery.trim().toLowerCase();
    return BANK_SEARCH_DIRECTORY.filter((b) => {
      if (category !== 'All' && b.category !== category) return false;
      if (!q) return true;
      return (
        b.bankName.toLowerCase().includes(q) ||
        b.ifsc.toLowerCase().includes(q) ||
        b.branchName.toLowerCase().includes(q) ||
        (b.city || '').toLowerCase().includes(q) ||
        (b.state || '').toLowerCase().includes(q) ||
        (b.category || '').toLowerCase().includes(q)
      );
    });
  };

  const filteredBanks = useMemo(
    () => filterDirectory(bankQuery, bankCategory),
    [bankQuery, bankCategory],
  );

  const filteredIfscBanks = useMemo(
    () => filterDirectory(ifscSearchQuery, bankCategory),
    [ifscSearchQuery, bankCategory],
  );

  // Shared card state
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id || '');
  const [cardHolderName, setCardHolderName] = useState(profile?.displayName || '');
  const [expiry, setExpiry] = useState('09/30');
  const [network, setNetwork] = useState<CardNetwork>(SAMPLE_IFSC_CODES[0].network);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [dailyLimit, setDailyLimit] = useState('50000');
  const [accentColor, setAccentColor] = useState(SAMPLE_IFSC_CODES[0].color);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleExpiryInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      setExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setExpiry(digits);
    }
  };

  const handleCardNumberInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 16);
    const grouped = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardNumber(grouped);
    const lookup = resolveBankByAtmCard(digits);
    if (digits.length >= 1) {
      setNetwork(lookup.network);
    }
    if (lookup.matchedByBin && lookup.bank) {
      setSelectedSearchBank(lookup.bank);
      setAccentColor(lookup.bank.color);
    }
    setError('');
  };

  const handleSelectSampleCard = (sampleNumber: string) => {
    handleCardNumberInput(sampleNumber);
  };

  const handleSelectSampleIfsc = (sampleIfsc: string) => {
    setIfscInput(sampleIfsc);
    const info = resolveIfscDetails(sampleIfsc);
    if (info) {
      setNetwork(info.network);
      setAccentColor(info.color);
    }
    setError('');
  };

  const handleFillDemoPin = () => {
    setPin('1234');
    setConfirmPin('1234');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (cardHolderName.trim().length < 2) {
      setError('Enter the name printed on the ATM / debit card.');
      return;
    }
    if (!CARD_EXPIRY_REGEX.test(expiry.trim())) {
      setError('Enter expiry date as MM/YY (e.g. 09/30).');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('Set a 4-digit numeric ATM PIN.');
      return;
    }
    if (pin !== confirmPin) {
      setError('ATM PIN entries do not match.');
      return;
    }
    const limitNum = Number(dailyLimit);
    if (!Number.isFinite(limitNum) || limitNum < 500 || limitNum > 500000) {
      setError('Daily limit must be between ₹500 and ₹5,00,000.');
      return;
    }

    setSaving(true);
    try {
      const digits = cardNumber.replace(/\D/g, '');
      if (mode === 'card') {
        if (digits.length < 12) {
          setError('Enter at least 12–16 digits of the ATM card number (or pick a sample card).');
          setSaving(false);
          return;
        }
        if (!activeCardBank) {
          setError('Search and select the issuing bank below to link this ATM card.');
          setSaving(false);
          return;
        }
        await loadIfscDebitCardWithPin({
          ifsc: activeCardBank.ifsc,
          cardHolderName: cardHolderName.trim(),
          atmPin: pin,
          last4: digits.slice(-4),
          expiry: expiry.trim(),
          network,
          dailyLimit: limitNum,
          bankName: activeCardBank.bankName,
          branchName: activeCardBank.branchName,
          accentColor: activeCardBank.color,
        });
        onClose();
        return;
      }

      if (mode === 'ifsc') {
        if (!resolvedIfsc) {
          setError('Enter a valid 11-character IFSC code (e.g. HDFC0001204).');
          setSaving(false);
          return;
        }
        await loadIfscDebitCardWithPin({
          ifsc: resolvedIfsc.ifsc,
          cardHolderName: cardHolderName.trim(),
          atmPin: pin,
          last4: digits.slice(-4) || undefined,
          expiry: expiry.trim(),
          network,
          dailyLimit: limitNum,
          bankName: resolvedIfsc.bankName,
          branchName: resolvedIfsc.branchName,
          accentColor: resolvedIfsc.color,
        });
        onClose();
        return;
      }

      const chosenBankId = bankAccountId || bankAccounts[0]?.id;
      if (!chosenBankId) {
        setError('Please link a bank account first, or use Card Search / IFSC Code.');
        setSaving(false);
        return;
      }
      if (digits.length < 4) {
        setError('Enter the card number or at least the last 4 digits.');
        setSaving(false);
        return;
      }
      await addDebitCard({
        bankAccountId: chosenBankId,
        cardHolderName: cardHolderName.trim(),
        last4: digits.slice(-4),
        expiry: expiry.trim(),
        network,
        pin,
        dailyLimit: limitNum,
        accentColor,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link ATM debit card.');
    } finally {
      setSaving(false);
    }
  };

  const selectedManualBank = bankAccounts.find((b) => b.id === (bankAccountId || bankAccounts[0]?.id));
  const previewBankName =
    mode === 'card'
      ? activeCardBank?.bankName || 'Search Issuing Bank'
      : mode === 'ifsc'
        ? resolvedIfsc?.bankName || 'Enter Valid IFSC'
        : selectedManualBank?.bankName || 'Linked Bank';
  const previewIfsc =
    mode === 'card'
      ? activeCardBank?.ifsc || ''
      : mode === 'ifsc'
        ? ifscInput.trim().toUpperCase()
        : selectedManualBank?.ifsc || '';
  const previewBranch =
    mode === 'card'
      ? activeCardBank?.branchName || ''
      : mode === 'ifsc'
        ? resolvedIfsc?.branchName || ''
        : '';
  const previewColor =
    mode === 'card'
      ? activeCardBank?.color || '#2E1065'
      : mode === 'ifsc'
        ? resolvedIfsc?.color || accentColor
        : accentColor;
  const previewLast4 = cardNumber.replace(/\D/g, '').slice(-4).padStart(4, '•');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search ATM card and link bank with PIN"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <h2 className="font-display text-base font-bold text-[#17122B]">
            Link ATM card, bank &amp; PIN
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {/* 3-Mode Switch */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('card');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'card' ? 'bg-white text-[#4C1D95] shadow-xs' : 'text-slate-600'
              }`}
            >
              Card Search
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('ifsc');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'ifsc' ? 'bg-white text-[#4C1D95] shadow-xs' : 'text-slate-600'
              }`}
            >
              IFSC Code
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('manual');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'manual' ? 'bg-white text-[#4C1D95] shadow-xs' : 'text-slate-600'
              }`}
            >
              Linked Bank
            </button>
          </div>

          {/* Live Card Preview */}
          <div
            className="rounded-2xl p-5 text-white flex flex-col justify-between min-h-[156px]"
            style={{ backgroundColor: previewColor }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/95">
                  <CreditCard className="h-4 w-4 shrink-0" />
                  <span className="truncate">{previewBankName}</span>
                </div>
                {previewIfsc && (
                  <p className="mt-1 font-mono text-[11px] text-white/75 truncate">
                    IFSC: {previewIfsc}
                    {previewBranch ? ` · ${previewBranch}` : ''}
                  </p>
                )}
              </div>
              <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white/95 shrink-0">
                {network === 'rupay' ? 'RuPay' : network === 'visa' ? 'VISA' : 'Mastercard'}
              </span>
            </div>
            <p className="font-mono text-lg tracking-widest tabular-nums">
              •••• •••• •••• {previewLast4}
            </p>
            <div className="flex items-end justify-between text-xs">
              <div className="min-w-0 pr-2">
                <p className="text-[10px] text-white/65">Card Holder</p>
                <p className="font-semibold truncate max-w-[210px]">{cardHolderName || 'YOUR NAME'}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] text-white/65">Valid Thru</p>
                <p className="font-mono font-semibold">{expiry || 'MM/YY'}</p>
              </div>
            </div>
          </div>

          {/* Mode: ATM Card Number Search & Bank Link */}
          {mode === 'card' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ATM card number (auto-detects bank &amp; network)
                </label>
                <div className="relative">
                  <CreditCard className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cardNumber}
                    onChange={(e) => handleCardNumberInput(e.target.value)}
                    placeholder="4532 0188 4210 4829"
                    className="w-full h-11 rounded-xl border border-slate-200 pl-10 pr-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                    required
                  />
                </div>
                {binResult.matchedByBin && binResult.bank ? (
                  <p className="mt-1.5 text-xs text-emerald-700 flex items-center gap-1.5">
                    <Landmark className="h-3.5 w-3.5 shrink-0" />
                    Matched: {binResult.bank.bankName} · {binResult.bank.ifsc} ({network.toUpperCase()})
                  </p>
                ) : cardNumber.replace(/\D/g, '').length >= 4 ? (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Network detected: {network.toUpperCase()} — pick your issuing bank below to link.
                  </p>
                ) : null}
              </div>

              <div>
                <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Try sample ATM card numbers
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {SAMPLE_ATM_CARDS.map((sample) => (
                    <button
                      key={sample.sampleNumber}
                      type="button"
                      onClick={() => handleSelectSampleCard(sample.sampleNumber)}
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        cardNumber.replace(/\D/g, '') === sample.sampleNumber
                          ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#4C1D95]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-[11px] font-bold truncate">{sample.label}</p>
                      <p className="font-mono text-[10px] text-slate-500 truncate">
                        {sample.sampleNumber.slice(0, 4)} {sample.sampleNumber.slice(4, 6)}•• •••• {sample.sampleNumber.slice(-4)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Search & Link Bank across all 66 Indian banks */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-600">
                    Search &amp; link issuing bank ({filteredBanks.length}/{BANK_SEARCH_DIRECTORY.length} banks)
                  </label>
                </div>
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bankQuery}
                    onChange={(e) => setBankQuery(e.target.value)}
                    placeholder="Search bank name, IFSC prefix, city, or state"
                    className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-xs focus:outline-none focus:border-[#5B21B6]"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {BANK_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBankCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        bankCategory === cat
                          ? 'bg-[#5B21B6] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {filteredBanks.map((bank) => {
                    const selected = activeCardBank?.ifsc === bank.ifsc;
                    return (
                      <button
                        key={bank.ifsc}
                        type="button"
                        onClick={() => {
                          setSelectedSearchBank(bank);
                          setAccentColor(bank.color);
                          setNetwork(bank.network);
                          setError('');
                        }}
                        className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#4C1D95]'
                            : 'border-slate-200 text-[#17122B] hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-xs font-semibold truncate">{bank.bankName}</p>
                        <p className="font-mono text-[10px] text-slate-500 truncate">
                          {bank.ifsc} · {bank.category || 'Bank'}
                        </p>
                      </button>
                    );
                  })}
                  {filteredBanks.length === 0 && (
                    <p className="col-span-2 py-3 text-center text-xs text-slate-500">
                      No matching bank found — enter any 11-char IFSC in the IFSC Code tab.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Mode: IFSC Code & Full Indian Banks Directory */}
          {mode === 'ifsc' && (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Enter any Indian bank IFSC code (live lookup for 1,60,000+ branches)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    maxLength={11}
                    value={ifscInput}
                    onChange={(e) => {
                      const up = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                      setIfscInput(up);
                      const info = resolveIfscDetails(up);
                      if (info) {
                        setNetwork(info.network);
                        setAccentColor(info.color);
                      }
                      setError('');
                    }}
                    placeholder="SBIN0004192 or TMBL0000012"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 pr-10 text-sm font-mono uppercase focus:outline-none focus:border-[#5B21B6]"
                    required
                  />
                  {lookingUpIfsc && (
                    <Loader2 className="h-4 w-4 text-[#5B21B6] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
                  )}
                </div>
                {lookingUpIfsc ? (
                  <p className="mt-1.5 text-xs text-[#5B21B6]">
                    Verifying IFSC branch details…
                  </p>
                ) : resolvedIfsc ? (
                  <p className="mt-1.5 text-xs text-emerald-700 flex items-center gap-1.5">
                    <Landmark className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {resolvedIfsc.source === 'live' ? 'Verified: ' : 'Detected: '}
                      {resolvedIfsc.bankName} · {resolvedIfsc.branchName}
                      {resolvedIfsc.state ? `, ${resolvedIfsc.state}` : ''}
                    </span>
                  </p>
                ) : ifscInput.length > 0 ? (
                  <p className="mt-1.5 text-xs text-amber-700">
                    Enter 11 characters: 4 letters, 0, then 6 alphanumeric chars (e.g. HDFC0001204).
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Browse all Indian banks ({filteredIfscBanks.length}/{BANK_SEARCH_DIRECTORY.length})
                  </p>
                </div>
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={ifscSearchQuery}
                    onChange={(e) => setIfscSearchQuery(e.target.value)}
                    placeholder="Search SBI, HDFC, KVBL, TMBL, Airtel, city…"
                    className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-xs focus:outline-none focus:border-[#5B21B6]"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {BANK_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBankCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        bankCategory === cat
                          ? 'bg-[#5B21B6] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                  {filteredIfscBanks.map((sample) => (
                    <button
                      key={sample.ifsc}
                      type="button"
                      onClick={() => handleSelectSampleIfsc(sample.ifsc)}
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        ifscInput === sample.ifsc
                          ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#4C1D95]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-[11px] font-semibold truncate">{sample.bankName}</p>
                      <p className="font-mono text-[10px] text-slate-500 truncate">
                        {sample.ifsc} · {sample.city || sample.category}
                      </p>
                    </button>
                  ))}
                  {filteredIfscBanks.length === 0 && (
                    <p className="col-span-2 py-3 text-center text-xs text-slate-500">
                      No preset bank matches — type the exact 11-character IFSC above to look it up live.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Mode: Manual Link to Existing Bank */}
          {mode === 'manual' && (
            bankAccounts.length === 0 ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2.5">
                <p className="text-xs font-semibold text-amber-900">No linked bank account found</p>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Link a debit card and create its bank account in one step using Card Search or IFSC Code.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('card');
                      setError('');
                    }}
                    className="h-8 px-3 rounded-lg bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] cursor-pointer"
                  >
                    Use Card Search
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('ifsc');
                      setError('');
                    }}
                    className="h-8 px-3 rounded-lg border border-amber-300 bg-white text-amber-900 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                  >
                    Use IFSC Code
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Linked bank account</label>
                  <select
                    value={bankAccountId || bankAccounts[0]?.id || ''}
                    onChange={(e) => setBankAccountId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                  >
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.bankName} {acc.accountMasked} ({formatINR(acc.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Card finish</label>
                  <div className="flex items-center gap-2 h-11">
                    {CARD_THEMES.map((theme) => (
                      <button
                        key={theme.value}
                        type="button"
                        onClick={() => setAccentColor(theme.value)}
                        aria-label={theme.label}
                        className={`h-8 w-8 rounded-full border-2 transition-transform cursor-pointer ${
                          accentColor === theme.value ? 'border-[#5B21B6] scale-110' : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: theme.value }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )
          )}

          {/* Card Number input for IFSC & Manual modes */}
          {mode !== 'card' && (
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {mode === 'ifsc' ? 'Last 4 digits (optional — auto if blank)' : 'Card number (only last 4 stored)'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(e) => handleCardNumberInput(e.target.value)}
                  placeholder={mode === 'ifsc' ? 'Leave blank or enter last 4' : '4532 8901 2345 6789'}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                  required={mode === 'manual'}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Expiry (MM/YY)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={expiry}
                  onChange={(e) => handleExpiryInput(e.target.value)}
                  placeholder="09/30"
                  maxLength={5}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
            </div>
          )}

          {/* Holder, Expiry (card mode), Network, Daily Limit */}
          <div className="grid sm:grid-cols-3 gap-3">
            {mode === 'card' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Expiry (MM/YY)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={expiry}
                  onChange={(e) => handleExpiryInput(e.target.value)}
                  placeholder="09/30"
                  maxLength={5}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
            )}
            <div className={mode === 'card' ? 'sm:col-span-2' : 'sm:col-span-1'}>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Cardholder name</label>
              <input
                type="text"
                value={cardHolderName}
                onChange={(e) => setCardHolderName(e.target.value)}
                placeholder="Name on ATM card"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
            {mode !== 'card' && (
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Network</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl h-11">
                  {(['rupay', 'visa', 'mastercard'] as const).map((net) => (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setNetwork(net)}
                      className={`text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                        network === net ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {net === 'rupay' ? 'RuPay' : net === 'visa' ? 'VISA' : 'MC'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {mode !== 'card' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Daily limit (₹)</label>
                <input
                  type="number"
                  min="500"
                  max="500000"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
            )}
          </div>

          {mode === 'card' && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Card network</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl h-11">
                  {(['rupay', 'visa', 'mastercard'] as const).map((net) => (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setNetwork(net)}
                      className={`text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                        network === net ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {net === 'rupay' ? 'RuPay' : net === 'visa' ? 'VISA' : 'MC'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Daily limit (₹)</label>
                <input
                  type="number"
                  min="500"
                  max="500000"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
            </div>
          )}

          {/* ATM PIN setup */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#5B21B6]" />
                Set 4-digit ATM PIN
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  className="text-xs font-semibold text-slate-500 hover:text-[#17122B] inline-flex items-center gap-1 cursor-pointer"
                >
                  {showPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPin ? 'Hide' : 'Show'}
                </button>
                <button
                  type="button"
                  onClick={handleFillDemoPin}
                  className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
                >
                  Use demo PIN (1234)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter ATM PIN"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Confirm ATM PIN"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            Only the masked last 4 digits, IFSC, and SHA-256 hash of your ATM PIN are stored. Never enter real bank credentials.
          </p>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving
              ? 'Linking ATM card & bank…'
              : mode === 'card'
                ? 'Link ATM card & bank with PIN'
                : mode === 'ifsc'
                  ? 'Load IFSC debit card with ATM PIN'
                  : 'Save debit card with ATM PIN'}
          </button>
        </form>
      </div>
    </div>
  );
}
