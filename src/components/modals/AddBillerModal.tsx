import { useState } from 'react';
import { X } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { BILL_CATEGORY_META } from '../../lib/constants';
import type { BillerCategory } from '../../lib/types';
import { addDaysToIso, todayIso } from '../../lib/validation';

interface AddBillerModalProps {
  initialCategory?: BillerCategory;
  onClose: () => void;
}

const CATEGORIES: BillerCategory[] = [
  'electricity',
  'dth',
  'mobile',
  'broadband',
  'water',
  'gas',
  'fastag',
  'credit_card',
  'insurance',
  'rent',
];

export function AddBillerModal({ initialCategory = 'electricity', onClose }: AddBillerModalProps) {
  const { addBiller } = useWallet();
  const [category, setCategory] = useState<BillerCategory>(initialCategory);
  const meta = BILL_CATEGORY_META[category];

  const [providerName, setProviderName] = useState(meta.providers[0]);
  const [nickname, setNickname] = useState('');
  const [consumerNumber, setConsumerNumber] = useState('');
  const [operatorCircle, setOperatorCircle] = useState(meta.sampleCircle);
  const [dueAmount, setDueAmount] = useState(String(meta.defaultAmount));
  const [dueDate, setDueDate] = useState(addDaysToIso(todayIso(), 6));
  const [autoPay, setAutoPay] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCategoryChange = (next: BillerCategory) => {
    setCategory(next);
    const nextMeta = BILL_CATEGORY_META[next];
    setProviderName(nextMeta.providers[0]);
    setOperatorCircle(nextMeta.sampleCircle);
    setDueAmount(String(nextMeta.defaultAmount));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (consumerNumber.trim().length < 3) {
      setError('Enter a valid consumer or account number.');
      return;
    }
    const amt = Number(dueAmount);
    if (!Number.isFinite(amt) || amt < 0) {
      setError('Enter a valid bill amount.');
      return;
    }
    setSaving(true);
    try {
      await addBiller({
        category,
        providerName,
        nickname: nickname.trim() || `${providerName} ${meta.shortLabel}`,
        consumerNumber: consumerNumber.trim(),
        operatorCircle: operatorCircle.trim(),
        dueAmount: amt,
        dueDate,
        autoPay,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save biller.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add biller"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <h2 className="font-display text-base font-bold text-[#17122B]">Add bill or connection</h2>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as BillerCategory)}
                className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {BILL_CATEGORY_META[c].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Provider / Board</label>
              <select
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
              >
                {meta.providers.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nickname</label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder={`e.g. Home ${meta.shortLabel}`}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">{meta.accountLabel}</label>
              <input
                type="text"
                value={consumerNumber}
                onChange={(e) => setConsumerNumber(e.target.value)}
                placeholder={meta.accountPlaceholder}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Current due (₹)</label>
              <input
                type="number"
                min="0"
                value={dueAmount}
                onChange={(e) => setDueAmount(e.target.value)}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Due date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Circle / Plan note</label>
            <input
              type="text"
              value={operatorCircle}
              onChange={(e) => setOperatorCircle(e.target.value)}
              className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
            />
          </div>

          <label className="flex items-center gap-3 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoPay}
              onChange={(e) => setAutoPay(e.target.checked)}
              className="h-4 w-4 rounded accent-[#5B21B6]"
            />
            <span className="text-sm text-[#17122B]">Enable AutoPay reminders before due date</span>
          </label>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving ? 'Saving biller…' : 'Save biller'}
          </button>
        </form>
      </div>
    </div>
  );
}
