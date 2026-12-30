import React, { useEffect, useState } from 'react';
import { Shield, Compass, Home, CheckCircle2, Info, ExternalLink } from 'lucide-react';
import { api } from '../api';
import type { AuthConfig, User } from '../../shared/types';
import { BrandMark } from './BrandMark';

interface AuthGateProps {
  onAuthSuccess: (user: User) => void;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: 'Google OAuth client keys are not configured on this Worker yet. See setup note below or sign in with email.',
  google_state_mismatch: 'Google sign-in session expired. Please try again.',
  google_token_failed: 'Could not complete Google authentication. Please try again.',
  google_profile_failed: 'Could not load your Google profile. Please try again.',
  google_unverified_email: 'Your Google account email must be verified to sign in.',
  account_disabled: 'This account has been disabled. Contact an administrator.',
};

export function AuthGate({ onAuthSuccess }: AuthGateProps) {
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [showGoogleSetup, setShowGoogleSetup] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const code = new URLSearchParams(window.location.search).get('auth_error');
    if (code) {
      const url = new URL(window.location.href);
      url.searchParams.delete('auth_error');
      window.history.replaceState({}, '', url.toString());
      return AUTH_ERROR_MESSAGES[code] || 'Sign-in could not be completed. Please try again.';
    }
    return null;
  });

  useEffect(() => {
    api
      .authConfig()
      .then(setConfig)
      .catch(() => {});
  }, []);

  const handleGoogleClick = () => {
    if (config?.googleEnabled) {
      window.location.href = '/api/auth/google';
    } else {
      setShowGoogleSetup((v) => !v);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res =
        authTab === 'login'
          ? await api.login(email, password)
          : await api.register({
              email,
              password,
              fullName,
              phoneWhatsapp: phone || undefined,
              role: 'guest',
            });
      onAuthSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, demoPw: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.login(demoEmail, demoPw);
      onAuthSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#110E0C] text-[#F6EFE6] overflow-y-auto flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-lg space-y-6">
        {/* Brand Hero */}
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandMark size={48} showWordmark />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6EFE6] leading-tight">
            Discover &amp; Host Sri Lankan Homestays
          </h1>
          <p className="text-base text-[#C4B7A9] leading-relaxed max-w-md mx-auto">
            Sign in once to explore family courtyards across Sri Lanka, save favorites, book directly with 0% commission, or list your own home.
          </p>
        </div>

        {/* Main Auth Card */}
        <div className="rounded-3xl bg-[#1B1613] border border-[#362C26] p-5 sm:p-7 space-y-5 shadow-2xl">
          {/* Primary Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleClick}
            className="w-full min-h-[54px] px-5 py-3.5 rounded-2xl bg-[#F6EFE6] hover:bg-[#EDE2D4] text-[#110E0C] font-bold text-base flex items-center justify-center gap-3 transition shadow-lg cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.51-3.51C18.08 1.19 15.3 0 12 0 7.31 0 3.25 2.69 1.28 6.61l4.08 3.17C6.34 6.91 8.95 5.04 12 5.04z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.89c2.17-2 3.7-4.95 3.7-8.71z"
              />
              <path
                fill="#FBBC05"
                d="M5.36 14.22c-.24-.71-.38-1.46-.38-2.22s.14-1.51.38-2.22L1.28 6.61C.47 8.24 0 10.06 0 12s.47 3.76 1.28 5.39l4.08-3.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.72-2.89c-1.08.72-2.45 1.16-4.21 1.16-3.05 0-5.66-1.87-6.64-4.74l-4.08 3.17C3.25 21.31 7.31 24 12 24z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Honest inline note when Google OAuth secrets aren't set yet */}
          {showGoogleSetup && !config?.googleEnabled && (
            <div className="rounded-2xl bg-[#261F1B] border border-[#E6A94C]/50 p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-bold text-[#E6A94C]">
                <Info className="w-4 h-4 shrink-0" />
                <span>Google OAuth Ready — Add Client Keys</span>
              </div>
              <p className="text-[#C4B7A9] leading-relaxed">
                Add <code className="px-1.5 py-0.5 rounded bg-[#110E0C] text-[#F6EFE6]">GOOGLE_CLIENT_ID</code> and{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#110E0C] text-[#F6EFE6]">GOOGLE_CLIENT_SECRET</code> in Cloudflare Worker Settings with redirect URI:
              </p>
              <div className="px-3 py-2 rounded-xl bg-[#110E0C] border border-[#362C26] font-mono text-xs text-[#4EA674] break-all">
                {config?.redirectUri || `${window.location.origin}/api/auth/google/callback`}
              </div>
              <p className="text-xs text-[#968779]">
                In the meantime, sign in or create your account below — <strong className="text-[#F6EFE6]">{config?.primaryAdminEmail || 'amilawjsrxeon@gmail.com'}</strong> is pre-authorized as Primary Admin.
              </p>
            </div>
          )}

          {/* Divider */}
          <div className="flex items-center gap-3 text-sm text-[#968779]">
            <div className="flex-1 h-px bg-[#362C26]" />
            <span>or use email</span>
            <div className="flex-1 h-px bg-[#362C26]" />
          </div>

          {/* Sign In / Create Account Switch */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#110E0C] border border-[#362C26]">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setError(null);
              }}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition ${
                authTab === 'login' ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9] hover:text-[#F6EFE6]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setError(null);
              }}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition ${
                authTab === 'register' ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9] hover:text-[#F6EFE6]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {authTab === 'register' && (
              <>
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-[#C4B7A9]">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Amila Wijesooriya"
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#110E0C] border border-[#362C26] focus:border-[#E06B3E] text-base text-[#F6EFE6] placeholder-[#968779] outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-[#C4B7A9]">Mobile / WhatsApp (optional)</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#110E0C] border border-[#362C26] focus:border-[#E06B3E] text-base text-[#F6EFE6] placeholder-[#968779] outline-none"
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-[#C4B7A9]">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#110E0C] border border-[#362C26] focus:border-[#E06B3E] text-base text-[#F6EFE6] placeholder-[#968779] outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-[#C4B7A9]">Password</label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#110E0C] border border-[#362C26] focus:border-[#E06B3E] text-base text-[#F6EFE6] placeholder-[#968779] outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-[#E55B5B]/15 border border-[#E55B5B]/45 px-4 py-3 text-sm text-[#E55B5B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[52px] rounded-2xl bg-[#E06B3E] hover:bg-[#EC7E52] disabled:opacity-50 text-[#110E0C] font-bold text-base transition"
            >
              {busy ? 'Signing in…' : authTab === 'login' ? 'Sign In to Midula' : 'Create Account & Enter'}
            </button>
          </form>

          {/* Unified Capability Note */}
          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs sm:text-sm text-[#C4B7A9]">
            <div className="flex items-center gap-2 rounded-xl bg-[#110E0C] border border-[#362C26] px-3 py-2.5">
              <Compass className="w-4 h-4 text-[#E06B3E] shrink-0" />
              <span>Find &amp; book stays</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[#110E0C] border border-[#362C26] px-3 py-2.5">
              <Home className="w-4 h-4 text-[#E6A94C] shrink-0" />
              <span>List your home anytime</span>
            </div>
          </div>

          {/* Instant 1-Tap Demo Accounts */}
          <div className="pt-4 border-t border-[#362C26] space-y-2.5">
            <div className="text-xs sm:text-sm text-[#968779] flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[#E6A94C]" />
              <span>Quick 1-Tap Preview Accounts:</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('guest@midula.lk', 'guest1234')}
                className="min-h-[44px] rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E06B3E] text-sm text-[#F6EFE6] font-semibold"
              >
                Traveler
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('host@midula.lk', 'host1234')}
                className="min-h-[44px] rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E6A94C] text-sm text-[#E6A94C] font-semibold"
              >
                Host
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('admin@midula.lk', 'admin1234')}
                className="min-h-[44px] rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#4EA674] text-sm text-[#4EA674] font-semibold"
              >
                Admin
              </button>
            </div>
          </div>
        </div>

        {/* Footer reassurance */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#968779]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#4EA674]" /> State synced across devices
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5 text-[#E6A94C]" /> 0% OTA Commission
          </span>
        </div>
      </div>
    </div>
  );
}
