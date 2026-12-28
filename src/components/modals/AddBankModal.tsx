import { useEffect, useMemo, useState } from 'react';
import { Landmark, Loader2, Search, X } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import {
  BANK_CATEGORIES,
  BANK_SEARCH_DIRECTORY,
  lookupIfscLive,
  resolveIfscDetails,
  type BankCategory,
  type ResolvedIfscInfo,
} from '../../lib/constants';

interface AddBankModalProps {
  onClose: () => void;
}

export function AddBankModal({ onClose }: AddBankModalProps) {
  const { addBankAccount } = useWallet();
  const [selectedBank, setSelectedBank] = useState<ResolvedIfscInfo>(BANK_SEARCH_DIRECTORY[0]);
  const [bankQuery, setBankQuery] = useState('');
  const [bankCategory, setBankCategory] = useState<'All' | BankCategory>('All');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState(BANK_SEARCH_DIRECTORY[0].ifsc);
  const [liveInfo, setLiveInfo] = useState<ResolvedIfscInfo | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [accountType, setAccountType] = useState<'savings' | 'current'>('savings');
  const [balance, setBalance] = useState('45000');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredBanks = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    return BANK_SEARCH_DIRECTORY.filter((b) => {
      if (bankCategory !== 'All' && b.category !== bankCategory) return false;
      if (!q) return true;
      return (
        b.bankName.toLowerCase().includes(q) ||
        b.ifsc.toLowerCase().includes(q) ||
        b.branchName.toLowerCase().includes(q) ||
        (b.city || '').toLowerCase().includes(q) ||
        (b.state || '').toLowerCase().includes(q)
      );
    });
  }, [bankQuery, bankCategory]);

  useEffect(() => {
    const clean = ifsc.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean)) {
      setLiveInfo(null);
      setLookingUp(false);
      return;
    }
    const ac = new AbortController();
    setLookingUp(true);
    void lookupIfscLive(clean, ac.signal).then((info) => {
      if (!ac.signal.aborted && info) {
        setLiveInfo(info);
        setSelectedBank(info);
      }
      if (!ac.signal.aborted) {
        setLookingUp(false);
      }
    });
    return () => ac.abort();
  }, [ifsc]);

  const resolvedInfo =
    liveInfo && liveInfo.ifsc === ifsc.trim().toUpperCase()
      ? liveInfo
      : resolveIfscDetails(ifsc) || selectedBank;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await addBankAccount({
        bankName: resolvedInfo.bankName,
        accountNumber,
        ifsc,
        accountType,
        initialBalance: Number(balance) || 0,
        accentColor: resolvedInfo.color,
        upiHandle: resolvedInfo.handle,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link bank account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Link bank account"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <h2 className="font-display text-base font-bold text-[#17122B]">
            Link Indian bank account ({BANK_SEARCH_DIRECTORY.length} banks)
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

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600">
              Search bank by name, IFSC prefix, city, or state
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bankQuery}
                onChange={(e) => setBankQuery(e.target.value)}
                placeholder="Search SBI, HDFC, KVBL, TMBL, Airtel…"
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
                const active = selectedBank.ifsc === bank.ifsc;
                return (
                  <button
                    key={bank.ifsc}
                    type="button"
                    onClick={() => {
                      setSelectedBank(bank);
                      setIfsc(bank.ifsc);
                    }}
                    className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#4C1D95]'
                        : 'border-slate-200 text-[#17122B] hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold truncate">{bank.bankName}</p>
                    <p className="font-mono text-[10px] text-slate-500 truncate">
                      {bank.ifsc} · {bank.category}
                    </p>
                  </button>
                );
              })}
              {filteredBanks.length === 0 && (
                <p className="col-span-2 py-3 text-center text-xs text-slate-500">
                  No preset match — enter any 11-char IFSC code below for live lookup.
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              IFSC code (live lookup for 1,60,000+ branches)
            </label>
            <div className="relative">
              <input
                type="text"
                maxLength={11}
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 pr-10 text-sm font-mono uppercase focus:outline-none focus:border-[#5B21B6]"
                required
              />
              {lookingUp && (
                <Loader2 className="h-4 w-4 text-[#5B21B6] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
              )}
            </div>
            {!lookingUp && resolvedInfo && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase()) && (
              <p className="mt-1.5 text-xs text-emerald-700 flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {resolvedInfo.source === 'live' ? 'Verified: ' : ''}
                  {resolvedInfo.bankName} · {resolvedInfo.branchName}
                </span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Account number</label>
            <input
              type="text"
              inputMode="numeric"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="e.g. 501004829104"
              className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Account type</label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as 'savings' | 'current')}
                className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
              >
                <option value="savings">Savings</option>
                <option value="current">Current</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Opening balance (₹)</label>
              <input
                type="number"
                min="0"
                max="50000000"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving ? 'Linking account…' : `Link ${resolvedInfo.bankName}`}
          </button>
        </form>
      </div>
    </div>
  );
}
