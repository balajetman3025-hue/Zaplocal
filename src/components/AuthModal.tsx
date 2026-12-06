import React, { useState } from 'react';
import { KeyRound, Mail, Phone, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { exchangeSupabaseToken, requestEmailOtp, signInWithGoogle, verifyEmailOtp } from '../lib/supabaseAuth.ts';
import type { Driver, Shop, User } from '../types.ts';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.225 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.22 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.02 14.03A7.22 7.22 0 0 1 4.64 12c0-.7.13-1.39.38-2.03V6.83H1.01A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.01 5.17l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.78 1.01 6.83l4.01 3.14C6 7.02 8.75 4.83 12 4.83Z"
      />
    </svg>
  );
}

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, loginWithPayload, switchDemoPersona, pushToast } = useApp();
  const [mode, setMode] = useState<'login' | 'email_otp' | 'register' | 'otp'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [otpSentHint, setOtpSentHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const handleGoogleContinue = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setBusy(false);
    }
  };

  const handleSendEmailOtp = async () => {
    if (!email.trim()) {
      setError('Please enter your email address first.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await requestEmailOtp(email);
      setEmailOtpSent(true);
      pushToast('Verification email sent', `Check ${email} for your 6-digit code or sign-in link.`, 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send email verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const accessToken = await verifyEmailOtp(email, otp);
      const res = await exchangeSupabaseToken(accessToken, 'customer');
      loginWithPayload(res);
      pushToast('Email verified', `Signed in as ${res.user.name}`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired email verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User; shop: Shop | null; driver: Driver | null }>(
          '/auth/login',
          {
            method: 'POST',
            body: JSON.stringify({ identifier: email, password }),
          }
        );
        if (res.user.role !== 'customer') {
          setError('Please sign in with a customer account. Shop owners can manage stores at zaplocalowner.vercel.app.');
          return;
        }
        loginWithPayload(res);
        pushToast(`Welcome back, ${res.user.name}`, undefined, 'success');
      } else {
        const res = await apiRequest<{ token: string; user: User; shop: Shop | null; driver: Driver | null }>(
          '/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({ name, email, phone, password, role: 'customer' }),
          }
        );
        loginWithPayload(res);
        pushToast('Account created', 'Welcome to ZapLocal!', 'success');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; dev_otp_hint?: string }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      setOtpSentHint(res.dev_otp_hint || '');
      pushToast('OTP Sent', `Verification code issued for ${phone}`, 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: User; shop: Shop | null; driver: Driver | null }>(
        '/auth/otp/verify',
        {
          method: 'POST',
          body: JSON.stringify({ phone, otp, name }),
        }
      );
      if (res.user.role !== 'customer') {
        setError('Please sign in with a customer mobile number.');
        return;
      }
      loginWithPayload(res);
      pushToast('Mobile verified', `Signed in as ${res.user.name}`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setBusy(false);
    }
  };

  const demoCustomers = [
    { key: 'customer_rahul', label: 'Rahul Sharma', sub: 'Customer (Has RAHUL50 coupon)' },
    { key: 'customer_priya', label: 'Priya Nair', sub: 'Customer' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-violet-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">Sign In to ZapLocal</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Continue with Google, verify by Email, or use your ZapLocal account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Continue with Google */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleContinue}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-sm font-semibold text-zinc-800 shadow-xs transition-colors disabled:opacity-50"
          >
            <GoogleIcon />
            <span>Continue with Google</span>
          </button>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-zinc-200 w-full" />
            <span className="bg-white px-3 text-[11px] font-medium text-zinc-400 uppercase tracking-wider whitespace-nowrap">
              or sign in with email &amp; phone
            </span>
            <div className="border-t border-zinc-200 w-full" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F2F9] rounded-xl w-fit mb-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'login' ? 'bg-white text-violet-950 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Email &amp; Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('email_otp');
                  setError('');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'email_otp' ? 'bg-white text-violet-950 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Email Code (OTP)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'register' ? 'bg-white text-violet-950 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('otp');
                  setError('');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'otp' ? 'bg-white text-violet-950 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Mobile OTP
              </button>
            </div>

            {error && (
              <div className="mb-4 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {mode === 'email_otp' ? (
              <form onSubmit={handleVerifyEmailOtp} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Email Address</label>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy || !email}
                      onClick={handleSendEmailOtp}
                      className="px-4 py-2.5 rounded-xl bg-violet-100 text-violet-900 text-xs font-semibold hover:bg-violet-200 disabled:opacity-50 whitespace-nowrap"
                    >
                      {emailOtpSent ? 'Resend Code' : 'Send Email Code'}
                    </button>
                  </div>
                </div>

                {emailOtpSent && (
                  <div className="flex flex-wrap items-end gap-3 pt-1">
                    <div className="flex-1 min-w-[180px]">
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        6-Digit Code from Email
                      </label>
                      <input
                        type="text"
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="Enter 6-digit code"
                        className="w-full px-3 py-2.5 text-sm font-mono border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2.5 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900 disabled:opacity-50"
                    >
                      {busy ? 'Verifying...' : 'Verify & Sign In'}
                    </button>
                  </div>
                )}

                <p className="text-xs text-zinc-500">
                  We send a real one-time verification code and sign-in link to your email via Supabase Auth.
                </p>
              </form>
            ) : mode === 'otp' ? (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Mobile Number</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Name (for new users)</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <button
                    type="button"
                    disabled={busy || !phone}
                    onClick={handleRequestOtp}
                    className="px-4 py-2.5 rounded-xl bg-violet-100 text-violet-900 text-xs font-semibold hover:bg-violet-200 disabled:opacity-50"
                  >
                    Send OTP
                  </button>
                  <div className="flex-1 min-w-[160px]">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">6-Digit OTP</label>
                    <input
                      type="text"
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="Enter OTP"
                      className="w-full px-3 py-2.5 text-sm font-mono border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900 disabled:opacity-50"
                  >
                    Verify &amp; Sign In
                  </button>
                </div>
                {otpSentHint && (
                  <p className="text-xs text-violet-800 font-mono bg-violet-50 border border-violet-200 rounded-lg px-3 py-2">
                    Verification code sent: <span className="font-bold">{otpSentHint}</span>
                  </p>
                )}
              </form>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {mode === 'register' && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full name"
                        className="w-full px-3 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      {mode === 'login' ? 'Email or Mobile' : 'Email Address'}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type={mode === 'login' ? 'text' : 'email'}
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                      />
                    </div>
                  </div>
                  {mode === 'register' && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Mobile Number</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 00000"
                        className="w-full px-3 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Password</label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-violet-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                    <ShieldCheck className="w-4 h-4 text-violet-700" />
                    Password hashed &amp; verified on server
                  </span>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-xl bg-violet-800 text-white text-xs font-semibold hover:bg-violet-900 disabled:opacity-50"
                  >
                    {busy ? 'Processing...' : mode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Quick Customer Switcher */}
          <div className="border-t border-zinc-200 pt-4">
            <div className="text-xs font-semibold text-violet-900 mb-2.5">
              Quick Demo Customer Accounts
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {demoCustomers.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => switchDemoPersona(p.key)}
                  className="flex items-center gap-3 p-3 rounded-xl border border-violet-200/80 hover:border-violet-500 hover:bg-violet-50/60 text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-violet-100 text-violet-800 flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-900 truncate">{p.label}</div>
                    <div className="text-xs text-zinc-500 truncate">{p.sub}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
