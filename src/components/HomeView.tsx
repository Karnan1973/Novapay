import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CreditCard,
  Droplets,
  Flame,
  Landmark,
  Lightbulb,
  Plus,
  QrCode,
  Shield,
  Smartphone,
  Tv,
  Wifi,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { ASSETS } from '../lib/constants';
import type { AppView, BillerCategory, TransferTab } from '../lib/types';
import { formatDueDate, formatINR } from '../lib/validation';

interface HomeViewProps {
  onNavigate: (view: AppView) => void;
  onOpenTransferTab: (tab: TransferTab) => void;
  onOpenBillCategory: (category: BillerCategory) => void;
  onOpenAddBank: () => void;
  onOpenLinkDebitCard: (mode: 'card' | 'ifsc' | 'manual') => void;
}

const BILL_GRID: { id: BillerCategory; label: string; icon: typeof Smartphone }[] = [
  { id: 'mobile', label: 'Mobile Recharge', icon: Smartphone },
  { id: 'dth', label: 'DTH & TV', icon: Tv },
  { id: 'electricity', label: 'Electricity', icon: Lightbulb },
  { id: 'broadband', label: 'Broadband', icon: Wifi },
  { id: 'water', label: 'Water', icon: Droplets },
  { id: 'gas', label: 'Piped Gas', icon: Flame },
  { id: 'fastag', label: 'FASTag', icon: CreditCard },
  { id: 'credit_card', label: 'Credit Card', icon: Landmark },
  { id: 'insurance', label: 'Insurance', icon: Shield },
  { id: 'rent', label: 'House Rent', icon: Building2 },
];

export function HomeView({
  onNavigate,
  onOpenTransferTab,
  onOpenBillCategory,
  onOpenAddBank,
  onOpenLinkDebitCard,
}: HomeViewProps) {
  const {
    profile,
    bankAccounts,
    billers,
    transactions,
    contacts,
    isSeeding,
    loadStarterData,
    openPayment,
    openReceipt,
  } = useWallet();

  const totalBankBalance = bankAccounts.reduce((acc, b) => acc + b.balance, 0);
  const dueBillers = billers.filter((b) => b.billStatus !== 'paid');
  const recentTx = transactions.slice(0, 6);

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* One-time starter data banner when account is brand new */}
      {profile && !profile.isSeeded && bankAccounts.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-bold text-[#17122B]">
              Welcome to NavaPay — set up your account
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Load sample HDFC &amp; SBI bank accounts, 3 contacts, and upcoming utility bills in one click, or link your own bank account manually.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAddBank}
              className="h-9 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#17122B] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              Link bank
            </button>
            <button
              type="button"
              disabled={isSeeding}
              onClick={() => void loadStarterData()}
              className="h-9 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {isSeeding ? 'Loading…' : 'Load starter setup'}
            </button>
          </div>
        </div>
      )}

      {/* Hero Wallet & Linked Balance Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-[#1B1033] text-white">
        <img
          src={ASSETS.heroBanner}
          alt="NavaPay account backdrop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#17102E]/95 via-[#1B1033]/85 to-[#2E1065]/40" />

        <div className="relative z-10 p-6 lg:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-violet-200">
              NavaPay Wallet · {profile?.upiId || 'Setting up…'}
            </p>
            <p className="mt-2 font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
              {formatINR(profile?.walletBalance ?? 0, true)}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-violet-100/90">
              <span className="tabular-nums">
                Linked Banks: <strong className="font-mono text-white">{formatINR(totalBankBalance)}</strong>
              </span>
              <span className="tabular-nums">
                Cashback Earned: <strong className="font-mono text-emerald-300">{formatINR(profile?.cashbackEarned ?? 0)}</strong>
              </span>
              <span className="tabular-nums">
                Bills Due: <strong className="font-mono text-amber-300">{dueBillers.length}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="h-10 px-4 rounded-xl bg-white text-[#1B1033] text-xs font-bold hover:bg-violet-50 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Add money
            </button>
            <button
              type="button"
              onClick={() => onOpenTransferTab('upi')}
              className="h-10 px-4 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowUpRight className="h-4 w-4" />
              Send money
            </button>
            <button
              type="button"
              onClick={() => onOpenLinkDebitCard(bankAccounts.length > 0 ? 'manual' : 'card')}
              className="h-10 px-4 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CreditCard className="h-4 w-4" />
              Link debit card
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Primary Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Transfer Money Grid */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-base font-bold text-[#17122B]">Transfer money</h2>
              <button
                type="button"
                onClick={() => onNavigate('transfer')}
                className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer whitespace-nowrap"
              >
                Open hub →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'To Mobile', tab: 'mobile' as const, icon: Smartphone },
                { label: 'To UPI ID', tab: 'upi' as const, icon: QrCode },
                { label: 'To Bank A/C', tab: 'bank' as const, icon: Landmark },
                { label: 'To Self', tab: 'self' as const, icon: ArrowLeftRight },
              ].map((action) => (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => onOpenTransferTab(action.tab)}
                  className="group flex flex-col items-center justify-center gap-2.5 py-5 px-3 rounded-2xl bg-[#F5F6FA] hover:bg-[#F5F3FF] transition-colors cursor-pointer min-h-[104px]"
                >
                  <div className="h-11 w-11 rounded-xl bg-white text-[#5B21B6] group-hover:bg-[#5B21B6] group-hover:text-white transition-colors flex items-center justify-center shadow-xs">
                    <action.icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#17122B] whitespace-nowrap">
                    {action.label}
                  </span>
                </button>
              ))}
            </div>

            {contacts.length > 0 && (
              <div className="mt-5 pt-5 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-3">Quick pay people</p>
                <div className="flex items-center gap-4 overflow-x-auto pb-1">
                  {contacts.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        openPayment({
                          txType: c.transferType === 'bank' ? 'bank_transfer' : 'upi_send',
                          category: 'transfer',
                          title: `Paid ${c.name}`,
                          subtitle: c.upiId || c.phone || `${c.bankName} ${c.accountMasked}`,
                          counterparty: c.name,
                          upiId: c.upiId || c.phone,
                          amount: 500,
                          note: 'Quick transfer',
                          cashbackRate: 0.01,
                        })
                      }
                      className="flex flex-col items-center gap-1.5 shrink-0 w-16 group cursor-pointer"
                    >
                      <div className="h-11 w-11 rounded-full bg-[#EDE9FE] text-[#4C1D95] group-hover:bg-[#5B21B6] group-hover:text-white transition-colors flex items-center justify-center font-display text-xs font-bold">
                        {c.initials}
                      </div>
                      <span className="text-[11px] font-medium text-slate-700 truncate w-full text-center">
                        {c.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Recharge & Utility Bills Grid */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-base font-bold text-[#17122B]">
                Recharge &amp; bill payments
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('bills')}
                className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer whitespace-nowrap"
              >
                All billers →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {BILL_GRID.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenBillCategory(item.id)}
                  className="flex flex-col items-center justify-center gap-2 py-4 px-2 rounded-2xl hover:bg-[#F5F3FF] transition-colors cursor-pointer min-h-[88px] group"
                >
                  <div className="h-10 w-10 rounded-xl bg-[#F5F6FA] group-hover:bg-white text-[#5B21B6] flex items-center justify-center transition-colors">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-[#17122B] text-center leading-tight">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Upcoming Bills & Recent Receipts */}
        <div className="lg:col-span-4 space-y-6">
          {/* Upcoming Bills */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-bold text-[#17122B]">Upcoming bills</h2>
              <button
                type="button"
                onClick={() => onNavigate('bills')}
                className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
              >
                Manage
              </button>
            </div>

            {dueBillers.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm font-medium text-slate-700">All bills cleared</p>
                <p className="mt-1 text-xs text-slate-500">
                  Save electricity, TV, or broadband accounts to pay in one tap.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenBillCategory('electricity')}
                  className="mt-4 h-9 px-4 rounded-xl bg-[#F5F3FF] text-[#4C1D95] text-xs font-semibold hover:bg-[#EDE9FE] cursor-pointer"
                >
                  Add a biller
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {dueBillers.slice(0, 4).map((b) => (
                  <div key={b.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#17122B] truncate">{b.nickname}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {b.providerName} · Due {formatDueDate(b.dueDate)}
                      </p>
                    </div>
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
                      className="h-8 px-3 rounded-lg bg-[#5B21B6] text-white text-xs font-mono font-semibold hover:bg-[#4C1D95] transition-colors shrink-0 cursor-pointer tabular-nums"
                    >
                      Pay {formatINR(b.dueAmount)}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Activity */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-bold text-[#17122B]">Recent activity</h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
              >
                View all
              </button>
            </div>

            {recentTx.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Your payments, recharges, and bill receipts will appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentTx.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => openReceipt(tx)}
                    className="w-full py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                          tx.direction === 'credit'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {tx.direction === 'credit' ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#17122B] truncate">{tx.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {tx.paymentMethod} · {tx.status}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                        tx.direction === 'credit' ? 'text-emerald-700' : 'text-[#17122B]'
                      }`}
                    >
                      {tx.direction === 'credit' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
