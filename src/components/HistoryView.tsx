import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownLeft, ArrowUpRight, Download, HardDrive, Loader2, Search, X } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { CATEGORY_LABELS } from '../lib/constants';
import {
  DriveAuthError,
  ensureNavaPayFolder,
  NAVAPAY_FOLDER_NAME,
  uploadTextFileToDrive,
} from '../lib/googleDrive';
import { formatINR } from '../lib/validation';

const CHART_COLORS = ['#5B21B6', '#7C3AED', '#0EA5E9', '#059669', '#D97706', '#64748B'];

export function HistoryView() {
  const {
    transactions,
    openReceipt,
    showToast,
    connectGoogleDrive,
    getActiveDriveToken,
    invalidateDriveToken,
  } = useWallet();
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState<'all' | 'debit' | 'credit'>('all');
  const [confirmSaveDrive, setConfirmSaveDrive] = useState(false);
  const [savingToDrive, setSavingToDrive] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const dirMatch = direction === 'all' || tx.direction === direction;
      const qMatch =
        !q ||
        tx.title.toLowerCase().includes(q) ||
        tx.counterparty.toLowerCase().includes(q) ||
        tx.utr.toLowerCase().includes(q) ||
        tx.paymentMethod.toLowerCase().includes(q);
      return dirMatch && qMatch;
    });
  }, [transactions, search, direction]);

  const totalOut = useMemo(
    () => transactions.filter((t) => t.direction === 'debit').reduce((s, t) => s + t.amount, 0),
    [transactions],
  );
  const totalIn = useMemo(
    () => transactions.filter((t) => t.direction === 'credit').reduce((s, t) => s + t.amount, 0),
    [transactions],
  );

  const categorySpendData = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.direction !== 'debit') continue;
      const label = CATEGORY_LABELS[tx.category] || tx.category;
      map.set(label, (map.get(label) || 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [transactions]);

  const buildCsvString = () => {
    const header = ['Date', 'Title', 'Counterparty', 'Category', 'Direction', 'Amount (INR)', 'Cashback', 'Method', 'UTR', 'Status'];
    const rows = filtered.map((tx) => [
      tx.createdAt?.toDate ? tx.createdAt.toDate().toISOString() : new Date().toISOString(),
      tx.title,
      tx.counterparty,
      CATEGORY_LABELS[tx.category] || tx.category,
      tx.direction,
      String(tx.amount),
      String(tx.cashback),
      tx.paymentMethod,
      tx.utr,
      tx.status,
    ]);
    return [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      showToast('No transactions to export', 'info');
      return;
    }
    const csv = buildCsvString();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'navapay-statement.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('Statement exported as CSV', 'success');
  };

  const handleConfirmSaveToDrive = async () => {
    setConfirmSaveDrive(false);
    if (filtered.length === 0) {
      showToast('No transactions to save', 'info');
      return;
    }
    setSavingToDrive(true);
    try {
      const token = getActiveDriveToken() || (await connectGoogleDrive());
      if (!token) return;
      const folderId = await ensureNavaPayFolder(token);
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `NavaPay-Statement-${stamp}.csv`;
      await uploadTextFileToDrive(token, {
        name: filename,
        mimeType: 'text/csv',
        content: buildCsvString(),
        folderId,
      });
      showToast(`Saved "${filename}" to ${NAVAPAY_FOLDER_NAME}`, 'success');
    } catch (err) {
      if (err instanceof DriveAuthError) {
        invalidateDriveToken();
      }
      showToast(err instanceof Error ? err.message : 'Could not save to Google Drive.', 'error');
    } finally {
      setSavingToDrive(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#17122B]">Transactions &amp; insights</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Search receipts by merchant or UTR, review spending, and download statements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={savingToDrive || filtered.length === 0}
            onClick={() => setConfirmSaveDrive(true)}
            className="h-10 px-4 rounded-xl border border-[#5B21B6]/25 bg-[#F5F3FF] text-xs font-semibold text-[#4C1D95] hover:bg-[#EDE9FE] disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {savingToDrive ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <HardDrive className="h-4 w-4" />
            )}
            Save to Drive
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#17122B] hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Row */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <p className="text-xs font-medium text-slate-500">Total paid out</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#17122B] tabular-nums">
            {formatINR(totalOut)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <p className="text-xs font-medium text-slate-500">Total received &amp; loaded</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatINR(totalIn)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <p className="text-xs font-medium text-slate-500">Receipts stored</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#17122B] tabular-nums">
            {transactions.length}
          </p>
        </div>
      </div>

      {/* Spending Breakdown Chart */}
      {categorySpendData.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-6">
          <h3 className="font-display text-base font-bold text-[#17122B] mb-4">Spending by category</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categorySpendData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  formatter={(val: unknown) => [formatINR(Number(val)), 'Spent']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 8px 20px rgba(23,18,43,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {categorySpendData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Search & Ledger */}
      <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, UTR, or bank"
              className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:outline-none focus:border-[#5B21B6]"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            {[
              { id: 'all' as const, label: 'All' },
              { id: 'debit' as const, label: 'Paid' },
              { id: 'credit' as const, label: 'Received' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDirection(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  direction === item.id ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No transactions match your current filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((tx) => {
              const dt = tx.createdAt?.toDate
                ? tx.createdAt.toDate().toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Just now';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => openReceipt(tx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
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
                      <p className="text-sm font-semibold text-[#17122B] truncate">{tx.title}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {dt} · {tx.paymentMethod} · <span className="font-mono">{tx.utr}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono text-sm font-bold tabular-nums ${
                        tx.direction === 'credit' ? 'text-emerald-700' : 'text-[#17122B]'
                      }`}
                    >
                      {tx.direction === 'credit' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {tx.cashback > 0 ? `+${formatINR(tx.cashback)} cashback` : tx.status}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {confirmSaveDrive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Save statement to Google Drive"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#17122B]">
                Save statement to Google Drive?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmSaveDrive(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will save <strong>{filtered.length}</strong> filtered transaction(s) as a CSV file inside your Google Drive folder{' '}
              <strong>{NAVAPAY_FOLDER_NAME}</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSaveDrive(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSaveToDrive()}
                className="h-10 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] cursor-pointer"
              >
                Confirm &amp; save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
