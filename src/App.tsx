import { useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthView } from './components/AuthView';
import { BillsView } from './components/BillsView';
import { DriveView } from './components/DriveView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { AddBankModal } from './components/modals/AddBankModal';
import { AddDebitCardModal } from './components/modals/AddDebitCardModal';
import { PaymentSheet } from './components/modals/PaymentSheet';
import { ReceiptModal } from './components/modals/ReceiptModal';
import { TransferView } from './components/TransferView';
import { WalletView } from './components/WalletView';
import { useWallet, WalletProvider } from './context/WalletContext';
import type { AppView, BillerCategory, TransferTab } from './lib/types';

function NavaPayRouter() {
  const { user, authReady, dataLoading, fatalError } = useWallet();
  const [activeView, setActiveView] = useState<AppView>('home');
  const [transferTab, setTransferTab] = useState<TransferTab>('upi');
  const [billCategory, setBillCategory] = useState<BillerCategory | 'saved' | 'reminders'>('saved');
  const [showAddBank, setShowAddBank] = useState(false);
  const [debitCardMode, setDebitCardMode] = useState<'card' | 'ifsc' | 'manual' | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  if (!authReady || (user && dataLoading)) {
    return (
      <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <p className="font-display text-2xl font-extrabold tracking-tight text-[#4C1D95]">
            NavaPay
          </p>
          <p className="text-xs text-slate-500">Loading your wallet &amp; bills…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  return (
    <>
      <AppShell
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        {activeView === 'home' && (
          <HomeView
            onNavigate={(view) => {
              setActiveView(view);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenTransferTab={(tab) => {
              setTransferTab(tab);
              setActiveView('transfer');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenBillCategory={(cat) => {
              setBillCategory(cat);
              setActiveView('bills');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAddBank={() => setShowAddBank(true)}
            onOpenLinkDebitCard={(mode) => setDebitCardMode(mode)}
          />
        )}

        {activeView === 'transfer' && (
          <TransferView
            key={transferTab}
            initialTab={transferTab}
            onOpenAddBank={() => setShowAddBank(true)}
          />
        )}

        {activeView === 'bills' && (
          <BillsView
            key={billCategory}
            initialCategory={billCategory}
          />
        )}

        {activeView === 'history' && <HistoryView />}

        {activeView === 'wallet' && (
          <WalletView
            onOpenAddBank={() => setShowAddBank(true)}
            onOpenLinkDebitCard={(mode) => setDebitCardMode(mode)}
          />
        )}

        {activeView === 'drive' && <DriveView />}
      </AppShell>

      <PaymentSheet />
      <ReceiptModal />
      {showAddBank && <AddBankModal onClose={() => setShowAddBank(false)} />}
      {debitCardMode && (
        <AddDebitCardModal
          initialMode={debitCardMode}
          onClose={() => setDebitCardMode(null)}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WalletProvider>
        <NavaPayRouter />
      </WalletProvider>
    </ErrorBoundary>
  );
}
