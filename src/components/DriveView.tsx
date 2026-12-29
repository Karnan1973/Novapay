import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FileText,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Unplug,
  Upload,
  X,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { CATEGORY_LABELS } from '../lib/constants';
import {
  deleteDriveFile,
  downloadDriveFile,
  DriveAuthError,
  ensureNavaPayFolder,
  findNavaPayFolderId,
  formatDriveFileSize,
  formatDriveMimeLabel,
  listDriveFiles,
  NAVAPAY_FOLDER_NAME,
  renameDriveFile,
  uploadFileBlobToDrive,
  uploadTextFileToDrive,
  type DriveFileItem,
} from '../lib/googleDrive';

function GoogleLogoSvg() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="h-5 w-5 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === 'application/vnd.google-apps.folder') {
    return <Folder className="h-5 w-5 text-amber-600" />;
  }
  if (mimeType === 'text/csv' || mimeType === 'application/vnd.google-apps.spreadsheet') {
    return <FileSpreadsheet className="h-5 w-5 text-emerald-600" />;
  }
  if (mimeType === 'application/json') {
    return <FileJson className="h-5 w-5 text-[#5B21B6]" />;
  }
  if (mimeType.startsWith('image/')) {
    return <ImageIcon className="h-5 w-5 text-sky-600" />;
  }
  return <FileText className="h-5 w-5 text-slate-600" />;
}

export function DriveView() {
  const {
    transactions,
    driveConnected,
    driveConnecting,
    connectGoogleDrive,
    disconnectGoogleDrive,
    invalidateDriveToken,
    getActiveDriveToken,
    showToast,
  } = useWallet();

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'navapay'>('all');
  const [navapayFolderId, setNavapayFolderId] = useState<string | null>(null);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Explicit confirmation modals for mutating / destructive Drive operations
  const [pendingDelete, setPendingDelete] = useState<DriveFileItem | null>(null);
  const [pendingRename, setPendingRename] = useState<DriveFileItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [pendingSaveType, setPendingSaveType] = useState<'csv' | 'json' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAuthError = useCallback(
    (err: unknown): boolean => {
      if (err instanceof DriveAuthError) {
        invalidateDriveToken();
        setFiles([]);
        setError(err.message);
        return true;
      }
      return false;
    },
    [invalidateDriveToken],
  );

  const loadFiles = useCallback(
    async (opts?: { searchOverride?: string; filterOverride?: 'all' | 'navapay' }) => {
      const token = getActiveDriveToken();
      if (!token) {
        setFiles([]);
        return;
      }
      const nextFilter = opts?.filterOverride ?? scopeFilter;
      const nextSearch = opts?.searchOverride ?? search;
      setLoading(true);
      setError(null);
      try {
        let folderId = navapayFolderId;
        if (nextFilter === 'navapay' && !folderId) {
          folderId = await findNavaPayFolderId(token);
          setNavapayFolderId(folderId);
          if (!folderId) {
            setFiles([]);
            setLoading(false);
            return;
          }
        }
        const rows = await listDriveFiles(token, {
          search: nextSearch,
          folderId: nextFilter === 'navapay' ? folderId : null,
          pageSize: 40,
        });
        setFiles(rows);
      } catch (err) {
        if (!handleAuthError(err)) {
          setError(err instanceof Error ? err.message : 'Unable to load Google Drive files.');
        }
      } finally {
        setLoading(false);
      }
    },
    [getActiveDriveToken, handleAuthError, navapayFolderId, scopeFilter, search],
  );

  useEffect(() => {
    if (driveConnected) {
      void loadFiles();
    } else {
      setFiles([]);
      setNavapayFolderId(null);
    }
  }, [driveConnected, scopeFilter]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadFiles({ searchOverride: search });
  };

  const handleConnect = async () => {
    setError(null);
    await connectGoogleDrive();
  };

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    const token = getActiveDriveToken();
    if (!token) {
      setError('Reconnect Google Drive before uploading files.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const folderId = await ensureNavaPayFolder(token);
      setNavapayFolderId(folderId);
      await uploadFileBlobToDrive(token, { file, folderId });
      showToast(`Uploaded "${file.name}" to ${NAVAPAY_FOLDER_NAME}`, 'success');
      await loadFiles();
    } catch (err) {
      if (!handleAuthError(err)) {
        const msg = err instanceof Error ? err.message : 'Upload failed.';
        setError(msg);
        showToast(msg, 'error');
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmSaveStatement = async () => {
    const saveType = pendingSaveType;
    setPendingSaveType(null);
    if (!saveType) return;
    const token = getActiveDriveToken();
    if (!token) {
      setError('Reconnect Google Drive before saving statements.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const folderId = await ensureNavaPayFolder(token);
      setNavapayFolderId(folderId);
      const stamp = new Date().toISOString().slice(0, 10);

      if (saveType === 'csv') {
        const header = [
          'Date',
          'Title',
          'Counterparty',
          'Category',
          'Direction',
          'Amount (INR)',
          'Cashback',
          'Method',
          'UTR',
          'Status',
        ];
        const rows = transactions.map((tx) => [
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
        const csv = [header, ...rows]
          .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
          .join('\n');
        const name = `NavaPay-Statement-${stamp}.csv`;
        await uploadTextFileToDrive(token, {
          name,
          mimeType: 'text/csv',
          content: csv,
          folderId,
        });
        showToast(`Saved "${name}" to Google Drive`, 'success');
      } else {
        const backup = JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            transactionCount: transactions.length,
            transactions: transactions.map((tx) => ({
              id: tx.id,
              title: tx.title,
              counterparty: tx.counterparty,
              category: CATEGORY_LABELS[tx.category] || tx.category,
              direction: tx.direction,
              amount: tx.amount,
              cashback: tx.cashback,
              paymentMethod: tx.paymentMethod,
              utr: tx.utr,
              status: tx.status,
              note: tx.note,
              date: tx.createdAt?.toDate
                ? tx.createdAt.toDate().toISOString()
                : new Date().toISOString(),
            })),
          },
          null,
          2,
        );
        const name = `NavaPay-Receipts-Backup-${stamp}.json`;
        await uploadTextFileToDrive(token, {
          name,
          mimeType: 'application/json',
          content: backup,
          folderId,
        });
        showToast(`Saved "${name}" to Google Drive`, 'success');
      }
      await loadFiles();
    } catch (err) {
      if (!handleAuthError(err)) {
        const msg = err instanceof Error ? err.message : 'Could not save backup to Drive.';
        setError(msg);
        showToast(msg, 'error');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (file: DriveFileItem) => {
    const token = getActiveDriveToken();
    if (!token) {
      setError('Reconnect Google Drive to download files.');
      return;
    }
    setBusyFileId(file.id);
    try {
      await downloadDriveFile(token, file);
      showToast(`Downloaded "${file.name}"`, 'success');
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(err instanceof Error ? err.message : 'Download failed.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleConfirmRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingRename) return;
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === pendingRename.name) {
      setPendingRename(null);
      return;
    }
    const token = getActiveDriveToken();
    if (!token) {
      setPendingRename(null);
      setError('Reconnect Google Drive to rename files.');
      return;
    }
    const target = pendingRename;
    setPendingRename(null);
    setBusyFileId(target.id);
    try {
      await renameDriveFile(token, target.id, trimmed);
      showToast(`Renamed to "${trimmed}"`, 'success');
      await loadFiles();
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(err instanceof Error ? err.message : 'Rename failed.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const token = getActiveDriveToken();
    if (!token) {
      setPendingDelete(null);
      setError('Reconnect Google Drive to delete files.');
      return;
    }
    const target = pendingDelete;
    setPendingDelete(null);
    setBusyFileId(target.id);
    try {
      await deleteDriveFile(token, target.id);
      setFiles((prev) => prev.filter((item) => item.id !== target.id));
      showToast(`Deleted "${target.name}" from Google Drive`, 'info');
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  if (!driveConnected) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-[#17122B]">Google Drive</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Save NavaPay statements, receipts, and bill documents directly in your own Google Drive.
          </p>
        </div>

        <section className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-10 max-w-2xl">
          <div className="h-12 w-12 rounded-2xl bg-[#F5F3FF] text-[#5B21B6] flex items-center justify-center">
            <HardDrive className="h-6 w-6" />
          </div>
          <h3 className="mt-5 font-display text-2xl font-bold text-[#17122B]">
            Connect your Google Drive
          </h3>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            With your permission, connecting Google Drive lets you browse your Drive files, upload bill PDFs into a <span className="font-semibold text-[#17122B]">{NAVAPAY_FOLDER_NAME}</span> folder, back up CSV statements and JSON receipt ledgers, and manage files with confirmation before any change.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={driveConnecting}
              onClick={() => void handleConnect()}
              className="inline-flex items-center gap-3 h-11 px-5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#1F1F1F] shadow-xs hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {driveConnecting ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#5B21B6]" />
              ) : (
                <GoogleLogoSvg />
              )}
              <span>{driveConnecting ? 'Connecting Google Drive…' : 'Sign in with Google'}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#17122B]">Google Drive</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Live files from your Drive plus one-click backups inside{' '}
            <span className="font-semibold text-[#17122B]">{NAVAPAY_FOLDER_NAME}</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => void handleFilePicked(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-3.5 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Upload file
          </button>
          <button
            type="button"
            disabled={uploading || transactions.length === 0}
            onClick={() => setPendingSaveType('csv')}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#17122B] hover:bg-slate-50 disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Save CSV statement
          </button>
          <button
            type="button"
            disabled={uploading || transactions.length === 0}
            onClick={() => setPendingSaveType('json')}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#17122B] hover:bg-slate-50 disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileJson className="h-3.5 w-3.5 text-[#5B21B6]" />
            Backup JSON
          </button>
          <button
            type="button"
            onClick={disconnectGoogleDrive}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-rose-600 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Disconnect Google Drive"
          >
            <Unplug className="h-3.5 w-3.5" />
            Disconnect
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadFiles()}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search, Filter & File Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md flex gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files in Google Drive"
                className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:outline-none focus:border-[#5B21B6]"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'all' as const, label: 'All files' },
                { id: 'navapay' as const, label: 'NavaPay folder' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScopeFilter(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    scopeFilter === item.id ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadFiles()}
              disabled={loading}
              className="h-9 w-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              aria-label="Refresh Drive files"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="px-5 py-4 flex items-center gap-3.5 animate-pulse">
                <div className="h-10 w-10 rounded-xl bg-slate-100 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-48 rounded bg-slate-100" />
                  <div className="h-3 w-32 rounded bg-slate-100" />
                </div>
                <div className="h-8 w-20 rounded-lg bg-slate-100" />
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#17122B]">
              {scopeFilter === 'navapay'
                ? `No files inside "${NAVAPAY_FOLDER_NAME}" yet.`
                : 'No matching files found in your Google Drive.'}
            </p>
            <p className="text-xs text-slate-500">
              Upload a bill PDF or save your CSV statement above to create your first Drive backup.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {files.map((file) => {
              const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
              const isBusy = busyFileId === file.id;
              const modifiedLabel = file.modifiedTime
                ? new Date(file.modifiedTime).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : '—';
              return (
                <div
                  key={file.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                      <FileIcon mimeType={file.mimeType} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#17122B] truncate">{file.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {formatDriveMimeLabel(file.mimeType)} · {formatDriveFileSize(file.size)} · Modified {modifiedLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 w-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#17122B]"
                        aria-label={`Open ${file.name} in Google Drive`}
                        title="Open in Google Drive"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {!isFolder && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDownload(file)}
                        className="h-8 w-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#17122B] disabled:opacity-50 cursor-pointer"
                        aria-label={`Download ${file.name}`}
                        title="Download"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setPendingRename(file);
                        setRenameValue(file.name);
                      }}
                      className="h-8 w-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#5B21B6] disabled:opacity-50 cursor-pointer"
                      aria-label={`Rename ${file.name}`}
                      title="Rename"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setPendingDelete(file)}
                      className="h-8 w-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                      aria-label={`Delete ${file.name}`}
                      title="Delete permanently"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Confirm Save Statement / Backup Modal */}
      {pendingSaveType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Drive backup"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#17122B]">
                Save {pendingSaveType === 'csv' ? 'CSV statement' : 'JSON receipt backup'}?
              </h3>
              <button
                type="button"
                onClick={() => setPendingSaveType(null)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will create a new file with <strong>{transactions.length}</strong> transaction record(s) inside your Google Drive folder{' '}
              <strong>{NAVAPAY_FOLDER_NAME}</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingSaveType(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSaveStatement()}
                className="h-10 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] cursor-pointer"
              >
                Confirm &amp; save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Rename Modal */}
      {pendingRename && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm rename file"
        >
          <form
            onSubmit={(e) => void handleConfirmRename(e)}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#17122B]">Rename file?</h3>
              <button
                type="button"
                onClick={() => setPendingRename(null)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Current name: <span className="font-medium text-[#17122B]">{pendingRename.name}</span>
            </p>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
              autoFocus
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingRename(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#4C1D95] cursor-pointer"
              >
                Confirm rename
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Permanent Delete Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete file"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#17122B]">
                Delete file from Google Drive?
              </h3>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong className="text-[#17122B]">{pendingDelete.name}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="h-10 px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
