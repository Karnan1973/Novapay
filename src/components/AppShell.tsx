import { useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Clock,
  HardDrive,
  Home,
  LogOut,
  QrCode,
  ReceiptText,
  RefreshCw,
  ScanLine,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { ASSETS } from '../lib/constants';
import type { AppView } from '../lib/types';
import { QrModal } from './modals/QrModal';

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'transfer', label: 'Pay', icon: ArrowLeftRight },
  { id: 'bills', label: 'Bills', icon: ReceiptText },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

export function AppShell({ activeView, onNavigate, children }: AppShellProps) {
  const { profile, user, logout, toast, isOffline, retryingConnection, retryConnection } = useWallet();
  const [qrMode, setQrMode] = useState<'scan' | 'receive' | null>(null);

  const pageTitle =
    activeView === 'home'
      ? 'Overview'
      : activeView === 'transfer'
        ? 'Money Transfers'
        : activeView === 'bills'
          ? 'Recharge & Bills'
          : activeView === 'history'
            ? 'Transaction History'
            : activeView === 'drive'
              ? 'Google Drive'
              : 'Wallet & Banks';

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-[#17122B] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-100">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-xl font-extrabold tracking-tight text-[#4C1D95] cursor-pointer whitespace-nowrap"
          >
            NavaPay
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F5F3FF] text-[#4C1D95]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#17122B]'
                }`}
              >
                <item.icon className={`h-4.5 w-4.5 ${active ? 'text-[#5B21B6]' : 'text-slate-500'}`} />
                {item.label === 'Pay' ? 'Money Transfers' : item.label === 'Bills' ? 'Recharge & Bills' : item.label}
              </button>
            );
          })}

          <div className="pt-5 mt-5 border-t border-slate-100 space-y-1">
            <button
              type="button"
              onClick={() => setQrMode('scan')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#17122B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ScanLine className="h-4.5 w-4.5 text-slate-500" />
              Scan &amp; Pay QR
            </button>
            <button
              type="button"
              onClick={() => setQrMode('receive')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#17122B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode className="h-4.5 w-4.5 text-slate-500" />
              My QR Code
            </button>
            <button
              type="button"
              onClick={() => onNavigate('drive')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'drive'
                  ? 'bg-[#F5F3FF] text-[#4C1D95]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#17122B]'
              }`}
            >
              <HardDrive
                className={`h-4.5 w-4.5 ${activeView === 'drive' ? 'text-[#5B21B6]' : 'text-slate-500'}`}
              />
              Google Drive
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center gap-3">
            <img
              src={user?.photoURL || ASSETS.userAvatar}
              alt={profile?.displayName || 'Account avatar'}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover bg-slate-200 shrink-0"
              onError={(e) => {
                e.currentTarget.src = ASSETS.userAvatar;
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#17122B] truncate">
                {profile?.displayName || user?.displayName || 'Account'}
              </p>
              <p className="text-[11px] font-mono text-slate-500 truncate">
                {profile?.upiId || ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="lg:hidden font-display text-lg font-extrabold tracking-tight text-[#4C1D95] whitespace-nowrap shrink-0 cursor-pointer"
            >
              NavaPay
            </button>
            <h1 className="hidden lg:block font-display text-lg font-bold text-[#17122B] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQrMode('scan')}
              className="h-9 px-3.5 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>Scan &amp; Pay</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('drive')}
              className={`lg:hidden h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer ${
                activeView === 'drive'
                  ? 'border-[#5B21B6] bg-[#F5F3FF] text-[#5B21B6]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              aria-label="Google Drive"
            >
              <HardDrive className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setQrMode('receive')}
              className="lg:hidden h-9 w-9 rounded-xl border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-50 cursor-pointer"
              aria-label="My QR Code"
            >
              <QrCode className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Conditional Offline / Reconnect Banner */}
        {isOffline && (
          <div
            role="alert"
            className="bg-amber-50 border-b border-amber-200 px-4 lg:px-8 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 min-w-0 text-amber-900">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
              <p className="text-xs font-medium truncate">
                Cannot reach Cloud Firestore right now. Changes will sync once reconnected.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void retryConnection()}
              disabled={retryingConnection}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retryingConnection ? 'animate-spin' : ''}`} />
              {retryingConnection ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <main className="flex-1 px-4 py-5 lg:px-8 lg:py-8 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom 5-Tab Bar (compact h-16) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-safe"
        aria-label="Primary navigation"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer min-h-[44px] ${
                  active ? 'text-[#5B21B6]' : 'text-slate-500'
                }`}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold tracking-tight leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* QR Modal */}
      {qrMode && <QrModal initialTab={qrMode} onClose={() => setQrMode(null)} />}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 lg:right-8 z-50 px-4 py-3 rounded-xl text-xs font-semibold shadow-lg transition-transform max-w-xs ${
            toast.tone === 'error'
              ? 'bg-rose-600 text-white'
              : toast.tone === 'info'
                ? 'bg-[#17122B] text-white'
                : 'bg-emerald-700 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
