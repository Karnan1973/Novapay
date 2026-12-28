import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Landmark,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Smartphone,
  Star,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { INDIAN_BANKS } from '../lib/constants';
import type { TransferTab } from '../lib/types';
import { formatINR, IFSC_REGEX, PHONE_REGEX, UPI_ID_REGEX } from '../lib/validation';
import { ContactModal } from './modals/ContactModal';
import { QrModal } from './modals/QrModal';

interface TransferViewProps {
  initialTab?: TransferTab;
  onOpenAddBank: () => void;
}

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

export function TransferView({ initialTab = 'upi', onOpenAddBank }: TransferViewProps) {
  const {
    contacts,
    bankAccounts,
    openPayment,
    toggleFavoriteContact,
    removeContact,
  } = useWallet();

  const [tab, setTab] = useState<TransferTab>(initialTab);
  const [search, setSearch] = useState('');
  const [showContactModal, setShowContactModal] = useState(false);
  const [qrMode, setQrMode] = useState<'scan' | 'receive' | null>(null);

  // Direct transfer form state
  const [recipientName, setRecipientName] = useState('');
  const [mobile, setMobile] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState(INDIAN_BANKS[0].name);
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState(`${INDIAN_BANKS[0].ifscPrefix}1024`);
  const [sourceSelfId, setSourceSelfId] = useState(bankAccounts[0]?.id || '');
  const [targetSelfId, setTargetSelfId] = useState(bankAccounts[1]?.id || '');
  const [amount, setAmount] = useState('500');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.upiId.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.bankName.toLowerCase().includes(q),
    );
  }, [contacts, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < 1 || amt > 500000) {
      setError('Enter an amount between ₹1 and ₹5,00,000.');
      return;
    }

    if (tab === 'mobile') {
      const digits = mobile.replace(/\D/g, '');
      if (!PHONE_REGEX.test(digits)) {
        setError('Enter a valid 10-digit Indian mobile number.');
        return;
      }
      openPayment({
        txType: 'upi_send',
        category: 'transfer',
        title: `Paid ${recipientName.trim() || digits}`,
        subtitle: `Mobile · +91 ${digits}`,
        counterparty: recipientName.trim() || `+91 ${digits}`,
        upiId: `${digits}@navapay`,
        amount: amt,
        note: note.trim(),
        cashbackRate: amt >= 250 ? 0.01 : 0,
      });
      return;
    }

    if (tab === 'upi') {
      const cleanUpi = upiId.trim().toLowerCase();
      if (!UPI_ID_REGEX.test(cleanUpi)) {
        setError('Enter a valid UPI ID (e.g. name@okaxis).');
        return;
      }
      openPayment({
        txType: 'upi_send',
        category: 'transfer',
        title: `Paid ${recipientName.trim() || cleanUpi.split('@')[0]}`,
        subtitle: cleanUpi,
        counterparty: recipientName.trim() || cleanUpi.split('@')[0],
        upiId: cleanUpi,
        amount: amt,
        note: note.trim(),
        cashbackRate: amt >= 250 ? 0.01 : 0,
      });
      return;
    }

    if (tab === 'bank') {
      const digits = accountNumber.replace(/\D/g, '');
      const cleanIfsc = ifsc.trim().toUpperCase();
      if (digits.length < 8) {
        setError('Enter at least 8 digits of the account number.');
        return;
      }
      if (!IFSC_REGEX.test(cleanIfsc)) {
        setError('Enter a valid 11-character IFSC code (e.g. HDFC0001204).');
        return;
      }
      openPayment({
        txType: 'bank_transfer',
        category: 'transfer',
        title: `Bank transfer to ${recipientName.trim() || bankName}`,
        subtitle: `${bankName} •••• ${digits.slice(-4)} · ${cleanIfsc}`,
        counterparty: recipientName.trim() || `${bankName} A/C`,
        upiId: cleanIfsc,
        amount: amt,
        note: note.trim(),
      });
      return;
    }

    if (tab === 'self') {
      const src = bankAccounts.find((b) => b.id === sourceSelfId) || bankAccounts[0];
      const tgt = bankAccounts.find((b) => b.id === targetSelfId) || bankAccounts.find((b) => b.id !== src?.id);
      if (!src || !tgt || src.id === tgt.id) {
        setError('Link at least two bank accounts to transfer between self accounts.');
        return;
      }
      openPayment({
        txType: 'self_transfer',
        category: 'transfer',
        title: `Self transfer to ${tgt.bankName}`,
        subtitle: `${src.bankName} ${src.accountMasked} → ${tgt.bankName} ${tgt.accountMasked}`,
        counterparty: `${tgt.bankName} ${tgt.accountMasked}`,
        upiId: tgt.upiHandle,
        amount: amt,
        note: note.trim() || 'Self account transfer',
        fixedSourceId: src.id,
        targetBankId: tgt.id,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#17122B]">Send &amp; receive money</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Instant UPI, mobile number, bank IFSC, and self-account transfers.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setQrMode('scan')}
            className="h-10 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ScanLine className="h-4 w-4" />
            Scan QR
          </button>
          <button
            type="button"
            onClick={() => setQrMode('receive')}
            className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-[#17122B] text-xs font-semibold hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <QrCode className="h-4 w-4" />
            Receive / My QR
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Transfer Form */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl mb-6">
            {[
              { id: 'upi' as const, label: 'UPI ID', icon: QrCode },
              { id: 'mobile' as const, label: 'Mobile', icon: Smartphone },
              { id: 'bank' as const, label: 'Bank A/C', icon: Landmark },
              { id: 'self' as const, label: 'Self', icon: ArrowLeftRight },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setError('');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id ? 'bg-white text-[#4C1D95] shadow-xs' : 'text-slate-600 hover:text-[#17122B]'
                }`}
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => handleSubmit(e)} className="space-y-4">
            {tab === 'upi' && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Recipient UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="priya.sundaram@okaxis"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Name (optional)</label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Priya Sundaram"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                  />
                </div>
              </div>
            )}

            {tab === 'mobile' && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">10-digit Mobile Number</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder="9840211920"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Contact name</label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                  />
                </div>
              </div>
            )}

            {tab === 'bank' && (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Beneficiary bank</label>
                    <select
                      value={bankName}
                      onChange={(e) => {
                        const found = INDIAN_BANKS.find((b) => b.name === e.target.value);
                        setBankName(e.target.value);
                        if (found) setIfsc(`${found.ifscPrefix}1024`);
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
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Account holder name</label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                      required
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Account number</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="501004829104"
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
              </div>
            )}

            {tab === 'self' && (
              <div>
                {bankAccounts.length < 2 ? (
                  <div className="rounded-2xl bg-[#F5F6FA] p-5 text-center space-y-3">
                    <p className="text-sm font-medium text-[#17122B]">
                      Link at least two bank accounts for self transfers.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAddBank}
                      className="h-9 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Link bank account
                    </button>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">From account</label>
                      <select
                        value={sourceSelfId || bankAccounts[0]?.id}
                        onChange={(e) => setSourceSelfId(e.target.value)}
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
                      <label className="block text-xs font-semibold text-slate-600 mb-1">To account</label>
                      <select
                        value={targetSelfId || bankAccounts[1]?.id}
                        onChange={(e) => setTargetSelfId(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                      >
                        {bankAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.bankName} {acc.accountMasked} ({formatINR(acc.balance)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  max="500000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full h-12 rounded-xl border border-slate-200 px-4 text-lg font-mono font-semibold tabular-nums focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Note (optional)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Dinner split, rent, invoice…"
                  className="w-full h-12 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(String(val))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer tabular-nums ${
                    Number(amount) === val
                      ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#4C1D95]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {formatINR(val)}
                </button>
              ))}
            </div>

            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer"
            >
              Proceed to pay {formatINR(Number(amount) || 0)}
            </button>
          </form>
        </section>

        {/* Saved Beneficiaries */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#17122B]">Saved contacts</h3>
            <button
              type="button"
              onClick={() => setShowContactModal(true)}
              className="h-8 px-3 rounded-lg bg-[#F5F3FF] text-[#4C1D95] text-xs font-semibold hover:bg-[#EDE9FE] flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, UPI ID, or mobile"
              className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:outline-none focus:border-[#5B21B6]"
            />
          </div>

          {filteredContacts.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No contacts found</p>
              <p className="text-xs text-slate-500 mt-1">
                Save frequent UPI handles or bank beneficiaries for 1-tap transfers.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto pr-1">
              {filteredContacts.map((c) => (
                <div key={c.id} className="py-3 first:pt-0 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (c.transferType === 'bank') {
                        setTab('bank');
                        setRecipientName(c.name);
                        setBankName(c.bankName || INDIAN_BANKS[0].name);
                        setIfsc(c.ifsc || 'HDFC0001024');
                      } else if (c.transferType === 'mobile' && c.phone) {
                        setTab('mobile');
                        setRecipientName(c.name);
                        setMobile(c.phone);
                      } else {
                        setTab('upi');
                        setRecipientName(c.name);
                        setUpiId(c.upiId);
                      }
                      openPayment({
                        txType: c.transferType === 'bank' ? 'bank_transfer' : 'upi_send',
                        category: 'transfer',
                        title: `Paid ${c.name}`,
                        subtitle: c.upiId || c.phone || `${c.bankName} ${c.accountMasked}`,
                        counterparty: c.name,
                        upiId: c.upiId || c.phone || c.ifsc,
                        amount: Math.max(1, Number(amount) || 500),
                        note: note.trim(),
                        cashbackRate: 0.01,
                      });
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <div className="h-10 w-10 rounded-full bg-[#EDE9FE] text-[#4C1D95] group-hover:bg-[#5B21B6] group-hover:text-white transition-colors flex items-center justify-center font-display text-xs font-bold shrink-0">
                      {c.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#17122B] truncate">{c.name}</p>
                      <p className="text-xs font-mono text-slate-500 truncate">
                        {c.upiId || c.phone || `${c.bankName} ${c.accountMasked}`}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleFavoriteContact(c)}
                      className={`h-8 w-8 rounded-lg flex items-center justify-center hover:bg-slate-100 cursor-pointer ${
                        c.isFavorite ? 'text-amber-500' : 'text-slate-400'
                      }`}
                      aria-label="Toggle favorite"
                    >
                      <Star className="h-4 w-4" fill={c.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeContact(c.id)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label="Remove contact"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {showContactModal && (
        <ContactModal
          initialType={tab === 'self' ? 'upi' : tab}
          onClose={() => setShowContactModal(false)}
        />
      )}
      {qrMode && <QrModal initialTab={qrMode} onClose={() => setQrMode(null)} />}
    </div>
  );
}
