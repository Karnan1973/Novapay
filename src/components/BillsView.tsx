import { useMemo, useState } from 'react';
import {
  Bell,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Tv,
  Zap,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import {
  ASSETS,
  BILL_CATEGORY_META,
  DTH_PLANS,
  MOBILE_RECHARGE_PLANS,
  TELECOM_CIRCLES,
} from '../lib/constants';
import type { BillerCategory, ReminderFrequency } from '../lib/types';
import { addDaysToIso, formatDueDate, formatINR, PHONE_REGEX, todayIso } from '../lib/validation';
import { AddBillerModal } from './modals/AddBillerModal';

interface BillsViewProps {
  initialCategory?: BillerCategory | 'saved' | 'reminders';
}

type BillsTab = 'saved' | 'mobile' | 'dth' | 'utilities' | 'reminders';

export function BillsView({ initialCategory = 'saved' }: BillsViewProps) {
  const {
    billers,
    reminders,
    openPayment,
    toggleBillerAutoPay,
    refreshBillerDue,
    removeBiller,
    addReminder,
    toggleReminder,
    removeReminder,
  } = useWallet();

  const deriveTab = (cat: BillerCategory | 'saved' | 'reminders'): BillsTab => {
    if (cat === 'mobile') return 'mobile';
    if (cat === 'dth') return 'dth';
    if (cat === 'reminders') return 'reminders';
    if (cat === 'saved') return 'saved';
    return 'utilities';
  };

  const [tab, setTab] = useState<BillsTab>(deriveTab(initialCategory));
  const [addBillerCat, setAddBillerCat] = useState<BillerCategory | null>(null);

  // Mobile recharge state
  const [mobNumber, setMobNumber] = useState('');
  const [mobOperator, setMobOperator] = useState('Jio');
  const [mobCircle, setMobCircle] = useState(TELECOM_CIRCLES[0]);
  const [planFilter, setPlanFilter] = useState<'all' | 'unlimited' | 'data' | 'annual' | 'topup'>('all');
  const [mobError, setMobError] = useState('');

  // DTH state
  const [dthProvider, setDthProvider] = useState('Tata Play');
  const [dthSubscriberId, setDthSubscriberId] = useState('');
  const [dthError, setDthError] = useState('');

  // Utility quick-pay state
  const [utilCat, setUtilCat] = useState<BillerCategory>(
    initialCategory !== 'saved' && initialCategory !== 'mobile' && initialCategory !== 'dth' && initialCategory !== 'reminders'
      ? initialCategory
      : 'electricity',
  );
  const [utilProvider, setUtilProvider] = useState(BILL_CATEGORY_META[utilCat].providers[0]);
  const [utilConsumer, setUtilConsumer] = useState('');
  const [utilAmount, setUtilAmount] = useState(String(BILL_CATEGORY_META[utilCat].defaultAmount));

  // Reminder creation state
  const [remBillerId, setRemBillerId] = useState(billers[0]?.id || '');
  const [remTitle, setRemTitle] = useState('');
  const [remAmount, setRemAmount] = useState('');
  const [remDate, setRemDate] = useState(addDaysToIso(todayIso(), 5));
  const [remFreq, setRemFreq] = useState<ReminderFrequency>('monthly');
  const [remError, setRemError] = useState('');

  const filteredMobilePlans = useMemo(() => {
    return MOBILE_RECHARGE_PLANS.filter((p) => {
      const opMatch = p.operator === mobOperator || p.operator === 'All';
      const typeMatch = planFilter === 'all' || p.type === planFilter;
      return opMatch && typeMatch;
    });
  }, [mobOperator, planFilter]);

  const filteredDthPlans = useMemo(() => {
    return DTH_PLANS.filter((p) => p.provider === dthProvider);
  }, [dthProvider]);

  const handleMobileRecharge = (price: number, label: string) => {
    setMobError('');
    const digits = mobNumber.replace(/\D/g, '');
    if (!PHONE_REGEX.test(digits)) {
      setMobError('Enter a valid 10-digit mobile number above before selecting a plan.');
      return;
    }
    openPayment({
      txType: 'mobile_recharge',
      category: 'mobile',
      title: `${mobOperator} Prepaid Recharge`,
      subtitle: `+91 ${digits} · ${mobCircle} · ${label}`,
      counterparty: `${mobOperator} (${digits})`,
      upiId: `${mobOperator.toLowerCase()}@recharges`,
      amount: price,
      note: label,
      cashbackRate: price >= 250 ? 0.02 : 0.01,
    });
  };

  const handleDthRecharge = (price: number, packName: string) => {
    setDthError('');
    if (dthSubscriberId.trim().length < 6) {
      setDthError('Enter your Subscriber / VC ID (at least 6 characters).');
      return;
    }
    openPayment({
      txType: 'dth_recharge',
      category: 'dth',
      title: `${dthProvider} TV Recharge`,
      subtitle: `ID ${dthSubscriberId.trim()} · ${packName}`,
      counterparty: dthProvider,
      upiId: 'dth@billdesk',
      amount: price,
      note: packName,
      cashbackRate: 0.02,
    });
  };

  const handleUtilPay = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(utilAmount);
    if (utilConsumer.trim().length < 3 || !Number.isFinite(amt) || amt < 1) return;
    openPayment({
      txType: 'utility_bill',
      category: utilCat,
      title: `${utilProvider} ${BILL_CATEGORY_META[utilCat].shortLabel}`,
      subtitle: `Account ${utilConsumer.trim()}`,
      counterparty: utilProvider,
      upiId: `${utilCat}@billdesk`,
      amount: amt,
      note: `${BILL_CATEGORY_META[utilCat].label} payment`,
      cashbackRate: 0.015,
    });
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setRemError('');
    const biller = billers.find((b) => b.id === (remBillerId || billers[0]?.id));
    if (!biller) {
      setRemError('Add a saved biller first to attach a reminder.');
      return;
    }
    try {
      await addReminder({
        billerId: biller.id,
        title: remTitle.trim() || `${biller.nickname} Due`,
        amount: Number(remAmount) || biller.dueAmount,
        dueDate: remDate,
        frequency: remFreq,
      });
      setRemTitle('');
      setRemAmount('');
    } catch (err) {
      setRemError(err instanceof Error ? err.message : 'Could not save reminder.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#17122B]">
            Recharge, TV &amp; utility bills
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Browse prepaid plans, DTH packs, pay utility boards, and automate bill reminders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddBillerCat('electricity')}
          className="h-10 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add biller
        </button>
      </div>

      {/* Interactive Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-slate-200/80 rounded-xl overflow-x-auto">
        {[
          { id: 'saved' as const, label: `Saved Billers (${billers.length})` },
          { id: 'mobile' as const, label: 'Mobile Recharge' },
          { id: 'dth' as const, label: 'DTH & TV' },
          { id: 'utilities' as const, label: 'Utilities & FASTag' },
          { id: 'reminders' as const, label: `Reminders (${reminders.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === item.id ? 'bg-[#5B21B6] text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-[#17122B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Saved Billers */}
      {tab === 'saved' && (
        <section className="space-y-4">
          {billers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
              <p className="font-display text-base font-bold text-[#17122B]">No saved billers yet</p>
              <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
                Save your electricity board, broadband account, DTH TV subscriber ID, or FASTag to check dues and pay with one tap.
              </p>
              <button
                type="button"
                onClick={() => setAddBillerCat('electricity')}
                className="mt-5 h-10 px-5 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] cursor-pointer"
              >
                Add first biller
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {billers.map((b) => (
                <div key={b.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">
                        {BILL_CATEGORY_META[b.category].label} · {b.providerName}
                      </p>
                      <h3 className="mt-1 font-display text-base font-bold text-[#17122B] truncate">
                        {b.nickname}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 mt-0.5 truncate">
                        {b.consumerNumber} · {b.operatorCircle}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-lg font-bold text-[#17122B] tabular-nums">
                        {formatINR(b.dueAmount)}
                      </p>
                      <p
                        className={`text-xs font-semibold mt-0.5 ${
                          b.billStatus === 'paid'
                            ? 'text-emerald-700'
                            : b.billStatus === 'overdue'
                              ? 'text-rose-600'
                              : 'text-amber-700'
                        }`}
                      >
                        {b.billStatus === 'paid' ? 'Paid' : `Due ${formatDueDate(b.dueDate)}`}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleBillerAutoPay(b)}
                        className={`h-8 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          b.autoPay
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        AutoPay {b.autoPay ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void refreshBillerDue(
                            b,
                            Math.max(199, Math.round(b.dueAmount * (0.9 + Math.random() * 0.25))),
                          )
                        }
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        title="Fetch latest bill cycle"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Fetch bill
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void removeBiller(b.id)}
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove biller"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openPayment({
                            txType:
                              b.category === 'mobile'
                                ? 'mobile_recharge'
                                : b.category === 'dth'
                                  ? 'dth_recharge'
                                  : 'utility_bill',
                            category: b.category,
                            title: `${b.providerName} Bill`,
                            subtitle: `${b.nickname} · ${b.consumerNumber}`,
                            counterparty: b.providerName,
                            upiId: `${b.category}@billdesk`,
                            amount: b.dueAmount,
                            billerId: b.id,
                            cashbackRate: 0.02,
                          })
                        }
                        className="h-8 px-3.5 rounded-lg bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {b.billStatus === 'paid' ? 'Pay again' : 'Pay now'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Mobile Recharge */}
      {tab === 'mobile' && (
        <section className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-[#5B21B6]" />
              <h3 className="font-display text-base font-bold text-[#17122B]">Prepaid mobile recharge</h3>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">10-digit Mobile Number</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={mobNumber}
                  onChange={(e) => {
                    setMobNumber(e.target.value.replace(/\D/g, ''));
                    setMobError('');
                  }}
                  placeholder="9840122310"
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Operator</label>
                <select
                  value={mobOperator}
                  onChange={(e) => setMobOperator(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                >
                  {['Jio', 'Airtel', 'Vi', 'BSNL'].map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Circle</label>
                <select
                  value={mobCircle}
                  onChange={(e) => setMobCircle(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                >
                  {TELECOM_CIRCLES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {mobError && <p className="text-xs font-medium text-rose-600">{mobError}</p>}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {[
                  { id: 'all' as const, label: 'All Plans' },
                  { id: 'unlimited' as const, label: 'Unlimited 5G' },
                  { id: 'data' as const, label: 'Data' },
                  { id: 'annual' as const, label: 'Annual' },
                  { id: 'topup' as const, label: 'Top-up' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPlanFilter(f.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      planFilter === f.id ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500">{filteredMobilePlans.length} plans available</span>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredMobilePlans.map((plan) => (
                <div
                  key={plan.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-mono text-lg font-bold text-[#17122B] tabular-nums">
                        {formatINR(plan.price)}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">{plan.data}</span>
                      <span className="text-xs text-slate-500">· {plan.validity} · {plan.calls}</span>
                    </div>
                    {plan.benefit && <p className="text-xs text-slate-500">{plan.benefit}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMobileRecharge(plan.price, `${plan.data} · ${plan.validity}`)}
                    className="h-9 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer shrink-0 self-start sm:self-auto whitespace-nowrap"
                  >
                    Recharge {formatINR(plan.price)}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* DTH & TV Recharge */}
      {tab === 'dth' && (
        <section className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Tv className="h-5 w-5 text-[#5B21B6]" />
              <h3 className="font-display text-base font-bold text-[#17122B]">DTH &amp; Cable TV recharge</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">DTH Provider</label>
                <select
                  value={dthProvider}
                  onChange={(e) => setDthProvider(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                >
                  {['Tata Play', 'Airtel Digital TV', 'Sun Direct', 'Dish TV', 'd2h'].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Subscriber / VC Number</label>
                <input
                  type="text"
                  value={dthSubscriberId}
                  onChange={(e) => {
                    setDthSubscriberId(e.target.value);
                    setDthError('');
                  }}
                  placeholder="1029384756"
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                />
              </div>
            </div>
            {dthError && <p className="text-xs font-medium text-rose-600">{dthError}</p>}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDthPlans.map((pack) => (
              <div key={pack.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">{pack.provider}</p>
                  <h4 className="mt-1 font-display text-base font-bold text-[#17122B]">{pack.name}</h4>
                  <p className="mt-1 text-xs text-slate-600">{pack.channels} · {pack.validity}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="font-mono text-lg font-bold text-[#17122B] tabular-nums">
                    {formatINR(pack.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDthRecharge(pack.price, pack.name)}
                    className="h-9 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] cursor-pointer"
                  >
                    Select pack
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Utilities & FASTag */}
      {tab === 'utilities' && (
        <section className="grid lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleUtilPay} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-[#5B21B6]" />
              <h3 className="font-display text-base font-bold text-[#17122B]">Pay utility bill</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['electricity', 'broadband', 'water', 'gas', 'fastag', 'credit_card', 'insurance', 'rent'] as BillerCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setUtilCat(cat);
                    setUtilProvider(BILL_CATEGORY_META[cat].providers[0]);
                    setUtilAmount(String(BILL_CATEGORY_META[cat].defaultAmount));
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap truncate ${
                    utilCat === cat
                      ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#4C1D95]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {BILL_CATEGORY_META[cat].shortLabel}
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Provider / Board</label>
                <select
                  value={utilProvider}
                  onChange={(e) => setUtilProvider(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                >
                  {BILL_CATEGORY_META[utilCat].providers.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {BILL_CATEGORY_META[utilCat].accountLabel}
                </label>
                <input
                  type="text"
                  value={utilConsumer}
                  onChange={(e) => setUtilConsumer(e.target.value)}
                  placeholder={BILL_CATEGORY_META[utilCat].accountPlaceholder}
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Bill amount (₹)</label>
              <input
                type="number"
                min="1"
                value={utilAmount}
                onChange={(e) => setUtilAmount(e.target.value)}
                className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                required
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 h-11 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer"
              >
                Pay {formatINR(Number(utilAmount) || 0)}
              </button>
              <button
                type="button"
                onClick={() => setAddBillerCat(utilCat)}
                className="h-11 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-[#17122B] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Save biller instead
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-[#1B1033] text-white min-h-[290px] flex items-end">
            <img
              src={ASSETS.fastagHighway}
              alt="Expressway toll plaza for FASTag top-ups"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#17122B]/95 via-[#17122B]/45 to-transparent" />
            <div className="relative z-10 p-6 space-y-2">
              <p className="text-xs font-medium text-violet-200">Highway &amp; Transit</p>
              <h4 className="font-display text-xl font-bold">Instant FASTag Recharge</h4>
              <p className="text-xs text-slate-200 leading-relaxed">
                Keep your highway wallet funded with instant ₹500 or ₹1,000 top-ups across ICICI, HDFC, Axis, IDFC First, and SBI FASTag.
              </p>
              <button
                type="button"
                onClick={() => {
                  setUtilCat('fastag');
                  setUtilProvider(BILL_CATEGORY_META.fastag.providers[0]);
                  setUtilAmount('500');
                }}
                className="mt-2 h-9 px-4 rounded-xl bg-white text-[#1B1033] text-xs font-bold hover:bg-violet-50 cursor-pointer"
              >
                Top up ₹500 FASTag
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Reminders */}
      {tab === 'reminders' && (
        <section className="grid lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={(e) => void handleCreateReminder(e)} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-[#5B21B6]" />
              <h3 className="font-display text-base font-bold text-[#17122B]">Schedule bill reminder</h3>
            </div>
            {billers.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Save a biller first so your reminder stays linked to the right utility or TV account.
              </p>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Linked biller</label>
                  <select
                    value={remBillerId || billers[0]?.id}
                    onChange={(e) => setRemBillerId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                  >
                    {billers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nickname} ({b.providerName})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Reminder label</label>
                  <input
                    type="text"
                    value={remTitle}
                    onChange={(e) => setRemTitle(e.target.value)}
                    placeholder="Pay home electricity"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Expected ₹</label>
                    <input
                      type="number"
                      min="0"
                      value={remAmount}
                      onChange={(e) => setRemAmount(e.target.value)}
                      placeholder="1480"
                      className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Repeat</label>
                    <select
                      value={remFreq}
                      onChange={(e) => setRemFreq(e.target.value as ReminderFrequency)}
                      className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:border-[#5B21B6]"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="one_time">One time</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Due date</label>
                  <input
                    type="date"
                    value={remDate}
                    onChange={(e) => setRemDate(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                    required
                  />
                </div>
                {remError && <p className="text-xs font-medium text-rose-600">{remError}</p>}
                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] cursor-pointer"
                >
                  Save reminder
                </button>
              </>
            )}
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6">
            <h3 className="font-display text-base font-bold text-[#17122B] mb-4">Active reminders</h3>
            {reminders.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No reminders scheduled yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reminders.map((rem) => (
                  <div key={rem.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${rem.enabled ? 'text-[#17122B]' : 'text-slate-400'}`}>
                        {rem.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Due {formatDueDate(rem.dueDate)} · {rem.frequency.replace('_', ' ')} · {formatINR(rem.amount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleReminder(rem)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                          rem.enabled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-500'
                        }`}
                      >
                        {rem.enabled ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeReminder(rem.id)}
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="Delete reminder"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {addBillerCat && (
        <AddBillerModal
          initialCategory={addBillerCat}
          onClose={() => setAddBillerCat(null)}
        />
      )}
    </div>
  );
}
