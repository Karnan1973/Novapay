import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import jsQR from 'jsqr';
import { QRCodeSVG } from 'qrcode.react';
import { Camera, CameraOff, Copy, Download, ImageUp, QrCode, ScanLine, X } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { formatINR, UPI_ID_REGEX } from '../../lib/validation';

interface QrModalProps {
  initialTab?: 'scan' | 'receive';
  onClose: () => void;
}

const SAMPLE_MERCHANTS = [
  { name: 'Saravana Stores', upi: 'saravanastores@okicici', note: 'Groceries & essentials', defaultAmt: 480 },
  { name: 'Adyar Ananda Bhavan', upi: 'a2bchennai@okhdfcbank', note: 'Snacks & coffee', defaultAmt: 260 },
  { name: 'Apollo Pharmacy', upi: 'apollopharm@oksbi', note: 'Medicines', defaultAmt: 345 },
];

interface ParsedUpiQr {
  upiId: string;
  name?: string;
  amount?: number;
  note?: string;
}

function parseUpiPayload(raw: string): ParsedUpiQr | null {
  const text = raw.trim();
  if (!text) return null;

  if (/^upi:\/\/pay/i.test(text)) {
    try {
      const normalizedUrl = text.replace(/^upi:\/\/pay/i, 'https://upi.local/pay');
      const url = new URL(normalizedUrl);
      const pa = (url.searchParams.get('pa') || '').trim().toLowerCase();
      if (!UPI_ID_REGEX.test(pa)) return null;
      const pn = (url.searchParams.get('pn') || '').trim();
      const tn = (url.searchParams.get('tn') || '').trim();
      const amRaw = Number(url.searchParams.get('am'));
      const amount = Number.isFinite(amRaw) && amRaw >= 1 ? amRaw : undefined;
      return {
        upiId: pa,
        name: pn || undefined,
        amount,
        note: tn || undefined,
      };
    } catch {
      return null;
    }
  }

  const lower = text.toLowerCase();
  if (UPI_ID_REGEX.test(lower)) {
    return { upiId: lower };
  }
  return null;
}

export function QrModal({ initialTab = 'scan', onClose }: QrModalProps) {
  const { profile, openPayment, simulateReceiveMoney, showToast } = useWallet();
  const [tab, setTab] = useState<'scan' | 'receive'>(initialTab);
  const [scanUpi, setScanUpi] = useState('');
  const [scanName, setScanName] = useState('');
  const [scanAmount, setScanAmount] = useState('250');
  const [scanNote, setScanNote] = useState('');
  const [receiveAmount, setReceiveAmount] = useState('');
  const [simSender, setSimSender] = useState('Karthik Raja');
  const [simAmount, setSimAmount] = useState('500');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Real camera & image QR scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  const applyScannedPayload = useCallback(
    (rawData: string, autoProceed: boolean) => {
      const parsed = parseUpiPayload(rawData);
      if (!parsed) {
        setCameraError('QR code detected, but it is not a valid UPI payment QR.');
        return false;
      }
      setScanUpi(parsed.upiId);
      if (parsed.name) setScanName(parsed.name);
      if (parsed.amount) setScanAmount(String(parsed.amount));
      if (parsed.note) setScanNote(parsed.note);
      setError('');
      setCameraError('');
      stopCamera();
      showToast(`QR scanned: ${parsed.name || parsed.upiId}`, 'success');

      if (autoProceed && parsed.amount && parsed.amount >= 1) {
        onClose();
        openPayment({
          txType: 'upi_send',
          category: 'transfer',
          title: `Paid ${parsed.name || parsed.upiId}`,
          subtitle: parsed.note || 'Scan & Pay QR',
          counterparty: parsed.name || parsed.upiId.split('@')[0],
          upiId: parsed.upiId,
          amount: parsed.amount,
          note: parsed.note || '',
          cashbackRate: parsed.amount >= 100 ? 0.01 : 0,
        });
      }
      return true;
    },
    [onClose, openPayment, showToast, stopCamera],
  );

  const startCamera = async () => {
    setCameraError('');
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not supported in this browser. Upload a QR image or choose a merchant below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => {});

        const scanFrame = () => {
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (!vid || !canvas || !streamRef.current) return;
          if (vid.readyState === vid.HAVE_ENOUGH_DATA) {
            const w = vid.videoWidth;
            const h = vid.videoHeight;
            if (w > 0 && h > 0) {
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                const decoded = jsQR(imgData.data, w, h, { inversionAttempts: 'dontInvert' });
                if (decoded?.data) {
                  const ok = applyScannedPayload(decoded.data, Boolean(parseUpiPayload(decoded.data)?.amount));
                  if (ok) return;
                }
              }
            }
          }
          rafRef.current = window.requestAnimationFrame(scanFrame);
        };
        rafRef.current = window.requestAnimationFrame(scanFrame);
      }, 60);
    } catch {
      stopCamera();
      setCameraError('Camera access was denied or unavailable. Upload a QR image or enter a UPI ID below.');
    }
  };

  const handleQrImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCameraError('');
    setError('');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imageData.data, img.width, img.height);
        if (!decoded?.data) {
          setCameraError('Could not detect a QR code in that image. Try a clearer photo.');
          return;
        }
        applyScannedPayload(decoded.data, false);
      };
      img.onerror = () => setCameraError('Could not load the selected image.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  if (!profile) return null;

  const qrPayload = receiveAmount && Number(receiveAmount) > 0
    ? `upi://pay?pa=${encodeURIComponent(profile.upiId)}&pn=${encodeURIComponent(profile.displayName)}&am=${Number(receiveAmount).toFixed(2)}&cu=INR`
    : `upi://pay?pa=${encodeURIComponent(profile.upiId)}&pn=${encodeURIComponent(profile.displayName)}&cu=INR`;

  const handleUpiInputChange = (val: string) => {
    if (/^upi:\/\/pay/i.test(val.trim())) {
      const parsed = parseUpiPayload(val);
      if (parsed) {
        setScanUpi(parsed.upiId);
        if (parsed.name) setScanName(parsed.name);
        if (parsed.amount) setScanAmount(String(parsed.amount));
        if (parsed.note) setScanNote(parsed.note);
        setError('');
        showToast('UPI QR link parsed', 'info');
        return;
      }
    }
    setScanUpi(val);
  };

  const handlePayQr = () => {
    setError('');
    const parsed = parseUpiPayload(scanUpi);
    const normalized = (parsed?.upiId || scanUpi.trim()).toLowerCase();
    const amt = Number(parsed?.amount || scanAmount);
    if (!UPI_ID_REGEX.test(normalized)) {
      setError('Enter a valid merchant UPI ID (e.g. store@okicici) or scan a UPI QR.');
      return;
    }
    if (!Number.isFinite(amt) || amt < 1) {
      setError('Enter an amount of at least ₹1.');
      return;
    }
    stopCamera();
    onClose();
    openPayment({
      txType: 'upi_send',
      category: 'transfer',
      title: `Paid ${scanName.trim() || parsed?.name || normalized}`,
      subtitle: scanNote.trim() || parsed?.note || 'Scan & Pay QR',
      counterparty: scanName.trim() || parsed?.name || normalized.split('@')[0],
      upiId: normalized,
      amount: amt,
      note: scanNote.trim() || parsed?.note || '',
      cashbackRate: amt >= 100 ? 0.01 : 0,
    });
  };

  const handleSimulateReceive = async () => {
    setError('');
    const amt = Number(simAmount);
    if (!Number.isFinite(amt) || amt < 1) {
      setError('Enter a receive amount of at least ₹1.');
      return;
    }
    setBusy(true);
    try {
      await simulateReceiveMoney(
        simSender.trim() || 'Friend',
        `${(simSender.trim() || 'friend').toLowerCase().replace(/[^a-z0-9]/g, '')}@okaxis`,
        amt,
        'Paid to your NavaPay QR',
      );
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to receive money.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(profile.upiId);
      showToast('UPI ID copied', 'info');
    } catch {
      showToast(profile.upiId, 'info');
    }
  };

  const handleDownloadQr = () => {
    const svg = document.getElementById('navapay-user-qr');
    if (!svg) return;
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${profile.upiId.replace(/[^a-z0-9]/gi, '_')}_qr.svg`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('QR code downloaded', 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#17122B]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scan and Receive QR"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('scan');
                setError('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                tab === 'scan' ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600 hover:text-[#17122B]'
              }`}
            >
              <ScanLine className="h-3.5 w-3.5" />
              Scan & Pay
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setTab('receive');
                setError('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                tab === 'receive' ? 'bg-white text-[#17122B] shadow-xs' : 'text-slate-600 hover:text-[#17122B]'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              My QR
            </button>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close QR modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hidden canvas used by jsQR for camera & image decoding */}
        <canvas ref={canvasRef} className="hidden" />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleQrImageUpload}
          className="hidden"
        />

        {tab === 'scan' ? (
          <div className="p-6 space-y-5">
            {/* Live Camera & Upload Scanner */}
            <div className="rounded-2xl bg-[#1B1033] text-white p-4 space-y-3 overflow-hidden">
              {cameraActive ? (
                <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-4 border-2 border-violet-300/80 rounded-xl pointer-events-none" />
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="absolute bottom-2.5 right-2.5 h-8 px-3 rounded-lg bg-black/70 text-white text-xs font-semibold hover:bg-black/85 flex items-center gap-1.5 cursor-pointer"
                  >
                    <CameraOff className="h-3.5 w-3.5" />
                    Stop
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="h-11 rounded-xl bg-white text-[#1B1033] text-xs font-bold hover:bg-violet-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    Scan with camera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-11 rounded-xl border border-white/25 bg-white/10 text-white text-xs font-semibold hover:bg-white/15 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ImageUp className="h-4 w-4" />
                    Upload QR image
                  </button>
                </div>
              )}

              {cameraError && (
                <p className="text-[11px] text-amber-200 leading-snug">{cameraError}</p>
              )}

              <div className="pt-2 border-t border-white/10">
                <p className="text-[11px] text-violet-200 font-medium mb-2">
                  Or tap a sample merchant QR
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {SAMPLE_MERCHANTS.map((m) => (
                    <button
                      key={m.upi}
                      type="button"
                      onClick={() => {
                        stopCamera();
                        setScanName(m.name);
                        setScanUpi(m.upi);
                        setScanNote(m.note);
                        setScanAmount(String(m.defaultAmt));
                        setError('');
                        setCameraError('');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 transition-colors text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{m.name}</p>
                        <p className="text-[10px] font-mono text-violet-200 truncate">{m.upi}</p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-white shrink-0 pl-2">
                        {formatINR(m.defaultAmt)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Merchant UPI ID or paste upi://pay link
                </label>
                <input
                  type="text"
                  value={scanUpi}
                  onChange={(e) => handleUpiInputChange(e.target.value)}
                  placeholder="merchant@okicici"
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono focus:outline-none focus:border-[#5B21B6]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Payee name</label>
                  <input
                    type="text"
                    value={scanName}
                    onChange={(e) => setScanName(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={scanAmount}
                    onChange={(e) => setScanAmount(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Note</label>
                <input
                  type="text"
                  value={scanNote}
                  onChange={(e) => setScanNote(e.target.value)}
                  placeholder="What is this payment for?"
                  className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:border-[#5B21B6]"
                />
              </div>
              {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
              <button
                type="button"
                onClick={handlePayQr}
                className="w-full h-12 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer"
              >
                Continue to pay
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            <div className="flex flex-col items-center text-center">
              <div className="p-4 bg-white rounded-2xl border border-slate-200">
                <QRCodeSVG
                  id="navapay-user-qr"
                  value={qrPayload}
                  size={184}
                  fgColor="#1B1033"
                  bgColor="#FFFFFF"
                  level="M"
                />
              </div>
              <p className="mt-4 font-display text-base font-bold text-[#17122B]">{profile.displayName}</p>
              <button
                type="button"
                onClick={() => void handleCopyUpi()}
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-mono text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
              >
                {profile.upiId}
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Set amount (optional)</label>
                <input
                  type="number"
                  min="1"
                  value={receiveAmount}
                  onChange={(e) => setReceiveAmount(e.target.value)}
                  placeholder="Any amount"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="w-full h-10 rounded-xl border border-slate-200 text-xs font-semibold text-[#17122B] hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save QR SVG
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-xs font-semibold text-slate-500">Test incoming payment</p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={simSender}
                  onChange={(e) => setSimSender(e.target.value)}
                  placeholder="Sender name"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:border-[#5B21B6]"
                />
                <input
                  type="number"
                  min="1"
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  placeholder="Amount"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B21B6]"
                />
              </div>
              {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSimulateReceive()}
                className="w-full h-11 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {busy ? 'Receiving…' : `Simulate receive ${formatINR(Number(simAmount) || 0)}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
