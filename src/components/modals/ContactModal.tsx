import { useState } from 'react';
import { X } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { INDIAN_BANKS } from '../../lib/constants';
import { IFSC_REGEX, PHONE_REGEX, UPI_ID_REGEX } from '../../lib/validation';

interface ContactModalProps {
  initialType?: 'upi' | 'mobile' | 'bank';
  onClose: () => void;
}

export function ContactModal({ initialType = 'upi', onClose }: ContactModalProps) {
  const { addContact } = useWallet();
  const [transferType, setTransferType] = useState<'upi' | 'mobile' | 'bank'>(initialType);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState(INDIAN_BANKS[0].name);
  const [ifsc, setIfsc] = useState(`${INDIAN_BANKS[0].ifscPrefix}1024`);
  const [accountNumber, setAccountNumber] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Enter the beneficiary name.');
      return;
    }
    if (transferType === 'upi' && !UPI_ID_REGEX.test(upiId.trim().toLowerCase())) {
      setError('Enter a valid UPI ID (e.g. name@okaxis).');
      return;
    }
    if (transferType === 'mobile' && !PHONE_REGEX.test(phone.replace(/\D/g, ''))) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (transferType === 'bank') {
      if (accountNumber.replace(/\D/g, '').length < 8) {
        setError('Enter at least 8 digits of the account number.');
        return;
      }
      if (!IFSC_REGEX.test(ifsc.trim().toUpperCase())) {
        setError('Enter a valid 11-character IFSC code.');
        return;
      }
    }
    setSaving(true);
    try {
      await addContact({
        name: name.trim(),
        phone: phone.replace(/\D/g, ''),
        upiId:
          transferType === 'upi'
            ? upiId.trim().toLowerCase()
            : transferType === 'mobile'
              ? `${phone.replace(/\D/g, '')}@navapay`
              : '',
        bankName: transferType === 'bank' ? bankName : '',
        ifsc: transferType === 'bank' ? ifsc.trim().toUpperCase() : '',
        accountNumber: transferType === 'bank' ? accountNumber.replace(/\D/g, '') : '',
        transferType,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save contact.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add beneficiary"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-display text-base font-bold text-[#17122B]">Save new contact</h2>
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
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['upi', 'mobile', 'bank'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTransferType(t)}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer capitalize ${
                  transferType === t ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600'
                }`}
              >
                {t === 'upi' ? 'UPI ID' : t === 'mobile' ? 'Mobile' : 'Bank A/C'}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Meera Krishnan"
              className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
              required
            />
          </div>

          {transferType === 'upi' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">UPI ID</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="meera@okhdfcbank"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
          )}

          {transferType === 'mobile' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile number</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="9840122310"
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>
          )}

          {transferType === 'bank' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Bank name</label>
                <select
                  value={bankName}
                  onChange={(e) => {
                    const bank = INDIAN_BANKS.find((b) => b.name === e.target.value);
                    setBankName(e.target.value);
                    if (bank) setIfsc(`${bank.ifscPrefix}1024`);
                  }}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                >
                  {INDIAN_BANKS.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Account number</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="50100994821"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">IFSC code</label>
                  <input
                    type="text"
                    maxLength={11}
                    value={ifsc}
                    onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono uppercase focus:outline-none focus:border-[#5B21B6]"
                    required
                  />
                </div>
              </div>
            </>
          )}

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save beneficiary'}
          </button>
        </form>
      </div>
    </div>
  );
}
