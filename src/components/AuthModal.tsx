import React, { useState } from 'react';
import { Bike, KeyRound, Mail, Phone, ShieldCheck, Store, User as UserIcon, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { Driver, Shop, User, UserRole } from '../types.ts';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, loginWithPayload, switchDemoPersona, pushToast } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'otp'>('login');
  const [role, setRole] = useState<UserRole>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSentHint, setOtpSentHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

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
        loginWithPayload(res);
        pushToast(`Welcome back, ${res.user.name}`, undefined, 'success');
      } else {
        const res = await apiRequest<{ token: string; user: User; shop: Shop | null; driver: Driver | null }>(
          '/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({ name, email, phone, password, role }),
          }
        );
        loginWithPayload(res);
        pushToast('Account created', `Signed in to ${role.replace('_', ' ')} portal`, 'success');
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
      loginWithPayload(res);
      pushToast('Mobile verified', `Signed in as ${res.user.name}`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setBusy(false);
    }
  };

  const demoPersonas = [
    { key: 'customer_rahul', label: 'Rahul Sharma', sub: 'Customer (Has RAHUL50 coupon)', icon: UserIcon },
    { key: 'customer_priya', label: 'Priya Nair', sub: 'Customer', icon: UserIcon },
    { key: 'shop_ananya', label: 'Ananya Patel', sub: 'Shop Owner · GreenLeaf Mart', icon: Store },
    { key: 'shop_kabir', label: 'Kabir Mehta', sub: 'Shop Owner · Artisan Crust', icon: Store },
    { key: 'driver_vikram', label: 'Vikram Singh', sub: 'Driver · Electric Scooter', icon: Bike },
    { key: 'driver_arjun', label: 'Arjun Rao', sub: 'Driver · E-Bike', icon: Bike },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-violet-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">Sign In or Switch Portal</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Connect as a Customer, Shop Owner, or Delivery Driver on the shared live network.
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

        <div className="p-6 space-y-6">
          {/* Quick Portal Switcher for Instant End-to-End Testing */}
          <div>
            <div className="text-xs font-semibold text-violet-900 mb-2.5">
              Quick Switch Active Account (Shared Real-Time Database)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {demoPersonas.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => switchDemoPersona(p.key)}
                    className="flex items-center gap-3 p-3 rounded-xl border border-violet-200/80 hover:border-violet-500 hover:bg-violet-50/60 text-left transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-violet-100 text-violet-800 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-900 truncate">{p.label}</div>
                      <div className="text-xs text-zinc-500 truncate">{p.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-5">
            <div className="flex items-center gap-1 p-1 bg-[#F4F2F9] rounded-xl w-fit mb-4">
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
                Email Login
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
                New Registration
              </button>
            </div>

            {error && (
              <div className="mb-4 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {mode === 'otp' ? (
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
                    Verify & Sign In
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
                {mode === 'register' && (
                  <div className="grid grid-cols-3 gap-2">
                    {(['customer', 'shop_owner', 'driver'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          role === r
                            ? 'bg-violet-800 text-white border-violet-800'
                            : 'bg-white text-zinc-700 border-zinc-300 hover:border-violet-400'
                        }`}
                      >
                        {r === 'customer' ? 'Customer' : r === 'shop_owner' ? 'Shop Owner' : 'Delivery Driver'}
                      </button>
                    ))}
                  </div>
                )}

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
                    Password hashed & verified on server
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
        </div>
      </div>
    </div>
  );
}
