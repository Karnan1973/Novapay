import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Building2,
  Droplets,
  ExternalLink,
  Flame,
  Landmark,
  Lightbulb,
  Loader2,
  MessageSquareText,
  QrCode,
  ShieldCheck,
  Smartphone,
  Tv,
  Wifi,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { useWallet } from '../context/WalletContext';
import { ASSETS } from '../lib/constants';

const RECAPTCHA_CONTAINER_ID = 'navapay-recaptcha-container';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91', expectedDigits: 10 },
  { code: '+1', label: 'US +1', expectedDigits: 10 },
  { code: '+44', label: 'UK +44', expectedDigits: 10 },
  { code: '+971', label: 'AE +971', expectedDigits: 9 },
  { code: '+65', label: 'SG +65', expectedDigits: 8 },
  { code: '+61', label: 'AU +61', expectedDigits: 9 },
];

type AuthTab = 'phone' | 'google';

export function AuthView() {
  const {
    signInWithGoogle,
    sendPhoneOtp,
    verifyPhoneOtp,
    resetPhoneOtp,
    phoneOtpSentTo,
    sendingOtp,
    verifyingOtp,
    signingIn,
  } = useWallet();

  const [tab, setTab] = useState<AuthTab>('phone');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [webOtpStatus, setWebOtpStatus] = useState<string | null>(null);
  const [recaptchaMode, setRecaptchaMode] = useState<'invisible' | 'normal'>('invisible');
  const [showSmsHelp, setShowSmsHelp] = useState(false);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const otpInputRef = useRef<HTMLInputElement>(null);

  // Resend countdown timer
  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setInterval(() => {
      setResendTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendTimer]);

  // WebOTP API auto-read for incoming SIM SMS on supported Android browsers
  useEffect(() => {
    if (!phoneOtpSentTo) {
      setWebOtpStatus(null);
      return;
    }
    otpInputRef.current?.focus();

    if (!('OTPCredential' in window) || !navigator.credentials?.get) {
      return;
    }
    const ac = new AbortController();
    setWebOtpStatus('Listening for incoming SMS OTP…');

    navigator.credentials
      .get({
        otp: { transport: ['sms'] },
        signal: ac.signal,
      } as CredentialRequestOptions)
      .then((cred) => {
        const smsOtp = (cred as { code?: string } | null)?.code;
        if (smsOtp) {
          const digits = smsOtp.replace(/\D/g, '').slice(0, 6);
          setOtp(digits);
          setWebOtpStatus('OTP read from SIM SMS automatically.');
        }
      })
      .catch(() => {
        // User dismissed prompt or browser aborted—manual entry still works.
        setWebOtpStatus(null);
      });

    return () => {
      ac.abort();
    };
  }, [phoneOtpSentTo]);

  const handleSendOtp = async (e: FormEvent, modeOverride?: 'invisible' | 'normal') => {
    e.preventDefault();
    setError(null);
    const digits = mobile.replace(/\D/g, '');
    if (countryCode === '+91' && !/^[6-9]\d{9}$/.test(digits)) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (digits.length < 7 || digits.length > 14) {
      setError('Enter a valid mobile number.');
      return;
    }
    const e164 = `${countryCode}${digits}`;
    const mode = modeOverride ?? recaptchaMode;
    try {
      await sendPhoneOtp(e164, RECAPTCHA_CONTAINER_ID, mode);
      setOtp('');
      setResendTimer(30);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send SMS OTP.';
      setError(message);
      if (mode === 'invisible' && message.toLowerCase().includes('recaptcha')) {
        setRecaptchaMode('normal');
      }
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0 || !phoneOtpSentTo) return;
    setError(null);
    try {
      await sendPhoneOtp(phoneOtpSentTo, RECAPTCHA_CONTAINER_ID, recaptchaMode);
      setOtp('');
      setResendTimer(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend SMS OTP.');
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await verifyPhoneOtp(otp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    }
  };

  const handleChangeNumber = () => {
    setError(null);
    setOtp('');
    setResendTimer(0);
    setWebOtpStatus(null);
    resetPhoneOtp();
  };

  const focusLoginCard = () => {
    setTab('phone');
    document.getElementById('login-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      if (phoneOtpSentTo) {
        otpInputRef.current?.focus();
      } else {
        phoneInputRef.current?.focus();
      }
    }, 250);
  };

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-[#17122B]">
      {/* Clean 3-zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-extrabold tracking-tight text-[#4C1D95] whitespace-nowrap shrink-0"
          >
            NavaPay
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#transfers" className="hover:text-[#17122B] transition-colors whitespace-nowrap shrink-0">
              UPI Transfers
            </a>
            <a href="#bills" className="hover:text-[#17122B] transition-colors whitespace-nowrap shrink-0">
              Recharges &amp; Bills
            </a>
            <a href="#transit" className="hover:text-[#17122B] transition-colors whitespace-nowrap shrink-0">
              FASTag &amp; Utilities
            </a>
          </nav>
          <button
            type="button"
            onClick={focusLoginCard}
            className="px-4 py-2 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Sign in
          </button>
        </div>
      </header>

      <main id="top" className="max-w-7xl mx-auto px-6 py-8 lg:py-12 space-y-12">
        {/* Dominant Hero Split with Mobile OTP + Google Sign-In Card */}
        <section className="relative rounded-3xl overflow-hidden bg-[#1B1033] text-white grid lg:grid-cols-12 items-stretch">
          <img
            src={ASSETS.heroBanner}
            alt="Deep plum architectural ribbons symbolizing instant digital payments"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-90"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#17102E]/95 via-[#1B1033]/85 to-[#2E1065]/65" />

          <div className="relative z-10 lg:col-span-7 p-8 sm:p-10 lg:p-14 flex flex-col justify-center">
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.12] max-w-xl">
              Instant UPI payments, recharges, and every monthly bill in one place.
            </h1>
            <p className="mt-5 text-base text-violet-100/90 leading-relaxed max-w-lg">
              Send money to mobile numbers, UPI IDs, or bank accounts. Recharge Jio, Airtel, Vi, and DTH TV connections, track due dates, and sign in with your SIM mobile OTP or Google account.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#bills"
                className="h-11 px-5 rounded-xl border border-white/25 text-white text-sm font-semibold hover:bg-white/10 transition-colors flex items-center whitespace-nowrap"
              >
                Explore bill categories
              </a>
            </div>
            <p className="mt-6 text-xs text-violet-200/80 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-300 shrink-0" />
              Simulated payments environment · Owner-isolated Firestore ledger · Default UPI PIN 1234
            </p>
          </div>

          {/* Sign-In Card */}
          <div id="login-card" className="relative z-10 lg:col-span-5 p-6 sm:p-8 lg:p-10 flex items-center">
            <div className="w-full rounded-2xl bg-white text-[#17122B] p-6 sm:p-7 shadow-2xl border border-white/20">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#17122B]">Sign in to NavaPay</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Verify your SIM mobile number or Google account</p>
                </div>
              </div>

              {/* Auth Mode Tabs */}
              <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setTab('phone');
                    setError(null);
                  }}
                  className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    tab === 'phone' ? 'bg-white text-[#4C1D95] shadow-sm' : 'text-slate-600 hover:text-[#17122B]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('google');
                    setError(null);
                  }}
                  className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    tab === 'google' ? 'bg-white text-[#4C1D95] shadow-sm' : 'text-slate-600 hover:text-[#17122B]'
                  }`}
                >
                  Google Account
                </button>
              </div>

              {tab === 'phone' ? (
                <div className="mt-5">
                  {!phoneOtpSentTo ? (
                    <form onSubmit={(e) => void handleSendOtp(e)} className="space-y-4">
                      <div>
                        <label
                          htmlFor="auth-mobile-input"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          SIM Mobile Number
                        </label>
                        <div className="flex gap-2">
                          <select
                            aria-label="Country code"
                            value={countryCode}
                            onChange={(e) => setCountryCode(e.target.value)}
                            className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-mono font-semibold text-[#17122B] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]/30 focus:border-[#5B21B6]"
                          >
                            {COUNTRY_CODES.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <input
                            ref={phoneInputRef}
                            id="auth-mobile-input"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            placeholder={countryCode === '+91' ? '98765 43210' : 'Mobile number'}
                            value={mobile}
                            onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 14))}
                            className="flex-1 min-w-0 h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-mono tracking-wide text-[#17122B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5B21B6]/30 focus:border-[#5B21B6]"
                            required
                          />
                        </div>
                        <p className="mt-2 text-[11px] text-slate-500 flex items-start gap-1.5 leading-snug">
                          <MessageSquareText className="h-3.5 w-3.5 text-[#5B21B6] shrink-0 mt-0.5" />
                          <span>
                            Sends a 6-digit SMS OTP to your SIM number via carrier SMS. Auto-read works on supported Android Chrome browsers.
                          </span>
                        </p>
                      </div>

                      {error && (
                        <div
                          role="alert"
                          className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-xs text-rose-800 space-y-2.5 leading-relaxed"
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                            <span>{error}</span>
                          </div>
                          {error.includes('Firebase Console') && (
                            <div className="flex flex-wrap items-center gap-2 pl-6">
                              <a
                                href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 transition-colors"
                              >
                                SMS Region Policy &amp; Settings
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              <a
                                href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-900 hover:bg-rose-100 transition-colors"
                              >
                                Sign-in Providers
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              <button
                                type="button"
                                disabled={signingIn}
                                onClick={() => void signInWithGoogle()}
                                className="rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-900 hover:bg-rose-100 disabled:opacity-60 transition-colors cursor-pointer"
                              >
                                Sign in with Google now
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={sendingOtp}
                        className="w-full h-11 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        {sendingOtp ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {recaptchaMode === 'normal' ? 'Complete checkbox below…' : 'Sending SMS OTP…'}
                          </>
                        ) : (
                          'Send OTP via SMS'
                        )}
                      </button>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          {recaptchaMode === 'normal'
                            ? 'Checkbox verification active'
                            : 'SMS not sending or stuck?'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRecaptchaMode((prev) => (prev === 'invisible' ? 'normal' : 'invisible'))
                          }
                          className="font-semibold text-[#5B21B6] hover:text-[#4C1D95] underline cursor-pointer"
                        >
                          {recaptchaMode === 'normal' ? 'Use invisible reCAPTCHA' : 'Use checkbox reCAPTCHA'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
                      <div className="rounded-xl bg-[#F5F3FF] border border-violet-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] text-violet-700 font-medium">SMS OTP sent to</p>
                          <p className="text-xs font-mono font-bold text-[#4C1D95] truncate">
                            {phoneOtpSentTo}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleChangeNumber}
                          className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] underline cursor-pointer shrink-0"
                        >
                          Change
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor="auth-otp-input"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Enter 6-digit SMS OTP
                        </label>
                        <input
                          ref={otpInputRef}
                          id="auth-otp-input"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          placeholder="••••••"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          className="w-full h-12 rounded-xl border border-slate-200 px-4 text-center text-xl font-mono font-bold tracking-[0.45em] text-[#17122B] placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-[#5B21B6]/30 focus:border-[#5B21B6]"
                          required
                        />
                        {webOtpStatus && (
                          <p className="mt-1.5 text-[11px] text-emerald-700 font-medium">{webOtpStatus}</p>
                        )}
                      </div>

                      {error && (
                        <div
                          role="alert"
                          className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-start gap-2 leading-relaxed"
                        >
                          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>{error}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={verifyingOtp || otp.length !== 6}
                        className="w-full h-11 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        {verifyingOtp ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Verifying OTP…
                          </>
                        ) : (
                          'Verify & Sign In'
                        )}
                      </button>

                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500">Didn&apos;t receive SMS?</span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setShowSmsHelp((prev) => !prev)}
                              className="font-semibold text-slate-600 hover:text-[#17122B] cursor-pointer"
                            >
                              {showSmsHelp ? 'Hide checklist' : 'Why?'}
                            </button>
                            <button
                              type="button"
                              disabled={resendTimer > 0 || sendingOtp}
                              onClick={() => void handleResendOtp()}
                              className="font-semibold text-[#5B21B6] hover:text-[#4C1D95] disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                            </button>
                          </div>
                        </div>

                        {showSmsHelp && (
                          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-[11px] text-amber-950 space-y-2 leading-relaxed">
                            <p className="font-semibold">If Firebase accepted the request but no SMS arrived:</p>
                            <ul className="list-disc pl-4 space-y-1 text-amber-900">
                              <li>
                                <strong>Blaze billing required:</strong> Free Spark plans cannot send live carrier SMS. Use a Firebase test phone number (no SMS is sent—enter the fixed 6-digit OTP you saved there).
                              </li>
                              <li>
                                <strong>SMS region policy:</strong> Ensure India (+91) is allowed in Authentication → Settings.
                              </li>
                              <li>
                                <strong>Authorized domains:</strong> Confirm <span className="font-mono">{window.location.hostname}</span> is added.
                              </li>
                            </ul>
                            <div className="flex flex-wrap gap-2 pt-0.5">
                              <a
                                href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-amber-950 underline"
                              >
                                Open Auth Settings
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              <a
                                href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-amber-950 underline"
                              >
                                Test Numbers
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    </form>
                  )}

                  {/* reCAPTCHA mount point required by Firebase Phone Auth */}
                  <div
                    id={RECAPTCHA_CONTAINER_ID}
                    className={recaptchaMode === 'normal' ? 'mt-3 flex justify-center overflow-x-auto' : ''}
                  />
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Sign in instantly with your verified Google account to sync your wallet, linked banks, debit cards, and bill reminders across devices.
                  </p>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    className="w-full h-11 rounded-xl bg-[#1B1033] text-white text-sm font-semibold hover:bg-[#2E1065] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    {signingIn ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Opening Google sign-in…
                      </>
                    ) : (
                      'Continue with Google'
                    )}
                  </button>
                </div>
              )}

              {tab === 'phone' && (
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {signingIn ? 'Opening Google sign-in…' : 'Or continue with Google'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Transfer Capabilities */}
        <section id="transfers" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: Smartphone, title: 'To Mobile Number', desc: 'Send money instantly using saved phone numbers and favorites.' },
            { icon: QrCode, title: 'Scan & Pay UPI', desc: 'Generate your personal QR code and pay any merchant UPI handle.' },
            { icon: Landmark, title: 'To Bank & IFSC', desc: 'Add beneficiaries with verified IFSC formatting and masked account numbers.' },
            { icon: ArrowLeftRight, title: 'Self Transfer', desc: 'Move funds atomically between your linked bank accounts and wallet.' },
          ].map((item) => (
            <div key={item.title} className="bg-white rounded-2xl border border-slate-200/80 p-6">
              <div className="h-10 w-10 rounded-xl bg-[#F5F3FF] text-[#5B21B6] flex items-center justify-center">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-base font-bold text-[#17122B]">{item.title}</h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </section>

        {/* Recharge & Bill Categories */}
        <section id="bills" className="bg-white rounded-3xl border border-slate-200/80 p-8 lg:p-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-100">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#17122B]">
                Recharges, TV &amp; Utility Bill Center
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Save your household connections once and stay ahead of every due date.
              </p>
            </div>
            <button
              type="button"
              onClick={focusLoginCard}
              className="text-sm font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer whitespace-nowrap"
            >
              Sign in to manage billers →
            </button>
          </div>

          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { icon: Smartphone, name: 'Mobile Prepaid', meta: 'Jio · Airtel · Vi' },
              { icon: Tv, name: 'DTH & Cable TV', meta: 'Tata Play · Sun' },
              { icon: Lightbulb, name: 'Electricity', meta: 'TANGEDCO · BESCOM' },
              { icon: Wifi, name: 'Broadband', meta: 'JioFiber · ACT' },
              { icon: Droplets, name: 'Water', meta: 'Metro & Municipal' },
              { icon: Flame, name: 'Piped Gas', meta: 'Indane · HP · IGL' },
            ].map((cat) => (
              <div key={cat.name} className="p-4 rounded-2xl bg-[#F5F6FA] hover:bg-[#F5F3FF] transition-colors">
                <cat.icon className="h-5 w-5 text-[#5B21B6]" />
                <p className="mt-3 text-sm font-semibold text-[#17122B]">{cat.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">{cat.meta}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Visual Editorial Spotlights */}
        <section id="transit" className="grid lg:grid-cols-2 gap-6 items-stretch">
          <div className="relative rounded-3xl overflow-hidden bg-[#1B1033] text-white min-h-[260px] flex items-end">
            <img
              src={ASSETS.fastagHighway}
              alt="Modern highway expressway toll plaza at twilight"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#17122B]/90 via-[#17122B]/40 to-transparent" />
            <div className="relative z-10 p-8">
              <p className="text-xs font-medium text-violet-200">Transit &amp; Highway</p>
              <h3 className="mt-1 font-display text-2xl font-bold">FASTag &amp; AutoPay reminders</h3>
              <p className="mt-2 text-sm text-slate-200 max-w-md">
                Top up ICICI, HDFC, Axis, or SBI FASTag accounts and schedule monthly bill reminders without leaving your dashboard.
              </p>
            </div>
          </div>

          <div className="rounded-3xl overflow-hidden bg-white border border-slate-200/80 grid sm:grid-cols-2 items-stretch">
            <img
              src={ASSETS.rewardsLifestyle}
              alt="Minimalist smartphone and coffee cup on stone table"
              referrerPolicy="no-referrer"
              className="w-full h-56 sm:h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="p-8 flex flex-col justify-center">
              <Building2 className="h-5 w-5 text-[#5B21B6]" />
              <h3 className="mt-3 font-display text-xl font-bold text-[#17122B]">
                Every receipt, organized
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Track category spend with clear charts, search by UTR or merchant, and export CSV statements anytime.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-7xl mx-auto px-6 py-8 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <span>NavaPay · Simulated UPI &amp; Utility Payments Workspace</span>
        <span>Built for personal bill management &amp; transfer tracking</span>
      </footer>
    </div>
  );
}
