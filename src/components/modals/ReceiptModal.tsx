import { CheckCircle2, Copy, Printer, X } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { CATEGORY_LABELS } from '../../lib/constants';
import { formatINR } from '../../lib/validation';

export function ReceiptModal() {
  const { selectedReceipt, openReceipt, showToast } = useWallet();
  if (!selectedReceipt) return null;

  const tx = selectedReceipt;
  const dateLabel = tx.createdAt?.toDate
    ? tx.createdAt.toDate().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  const handleCopyUtr = async () => {
    try {
      await navigator.clipboard.writeText(tx.utr);
      showToast('UTR reference copied', 'info');
    } catch {
      showToast(`UTR: ${tx.utr}`, 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction receipt"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-display text-base font-bold text-[#17122B]">Transaction receipt</h2>
          <button
            type="button"
            onClick={() => openReceipt(null)}
            className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close receipt"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {tx.status.charAt(0).toUpperCase() + tx.status.slice(1)} · {CATEGORY_LABELS[tx.category] || tx.category}
              </p>
              <h3 className="mt-1.5 font-display text-lg font-bold text-[#17122B]">{tx.title}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{dateLabel}</p>
            </div>
            <p
              className={`font-mono text-2xl font-bold tabular-nums shrink-0 ${
                tx.direction === 'credit' ? 'text-emerald-700' : 'text-[#17122B]'
              }`}
            >
              {tx.direction === 'credit' ? '+' : '-'}
              {formatINR(tx.amount)}
            </p>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Counterparty</dt>
              <dd className="font-medium text-[#17122B] text-right truncate">{tx.counterparty}</dd>
            </div>
            {tx.upiId && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">UPI / Reference</dt>
                <dd className="font-mono text-xs text-[#17122B] text-right truncate">{tx.upiId}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Paid via</dt>
              <dd className="font-medium text-[#17122B] text-right">{tx.paymentMethod}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">UTR number</dt>
              <dd className="flex items-center gap-2 font-mono text-xs font-medium text-[#17122B]">
                {tx.utr}
                <button
                  type="button"
                  onClick={() => void handleCopyUtr()}
                  className="text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
                  aria-label="Copy UTR"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </dd>
            </div>
            {tx.cashback > 0 && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Cashback earned</dt>
                <dd className="font-mono font-semibold text-emerald-700">{formatINR(tx.cashback)}</dd>
              </div>
            )}
            {tx.note && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Note</dt>
                <dd className="text-[#17122B] text-right max-w-[220px] truncate">{tx.note}</dd>
              </div>
            )}
          </dl>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-11 rounded-xl border border-slate-200 text-sm font-semibold text-[#17122B] hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
            <button
              type="button"
              onClick={() => openReceipt(null)}
              className="h-11 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
