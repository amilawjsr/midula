import React, { useState } from 'react';
import { LogOut, MessageCircle, Calendar, Shield, Home, Compass } from 'lucide-react';
import { api, buildWhatsAppUrl } from '../api';
import { formatMoney } from '../../shared/sriLanka';
import type { BookingItem, PropertySummary, User } from '../../shared/types';

interface AccountTripsViewProps {
  mode: 'trips' | 'saved' | 'account';
  user: User | null;
  bookings: BookingItem[];
  savedItems: PropertySummary[];
  currency: 'LKR' | 'USD';
  onAuthSuccess: (user: User) => void;
  onLogout: () => void;
  onOpenStay: (slug: string) => void;
  onRefreshBookings: () => void;
}

export function AccountTripsView({
  mode,
  user,
  bookings,
  savedItems,
  currency,
  onAuthSuccess,
  onLogout,
  onOpenStay,
  onRefreshBookings,
}: AccountTripsViewProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'guest' | 'host'>('guest');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDemoLogin = async (demoEmail: string, demoPw: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.login(demoEmail, demoPw);
      onAuthSuccess(res.user);
    } catch (e: any) {
      setError(e.message || 'Demo login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res =
        authTab === 'login'
          ? await api.login(email, password)
          : await api.register({ email, password, fullName, phoneWhatsapp: phone || undefined, role });
      onAuthSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'saved') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 max-w-4xl w-full mx-auto space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#F6EFE6]">Saved Homestays</h1>
        {!user ? (
          <p className="text-xs text-[#C4B7A9]">Sign in to sync your saved Sri Lankan homestays across devices.</p>
        ) : savedItems.length === 0 ? (
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-8 text-center text-xs text-[#968779]">
            Tap the heart icon on any homestay to bookmark it here.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedItems.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenStay(p.slug)}
                className="text-left rounded-2xl bg-[#1B1613] border border-[#362C26] hover:border-[#E06B3E] overflow-hidden flex gap-3 p-2.5 transition"
              >
                <img src={p.coverPhoto} alt="" className="w-24 h-20 rounded-xl object-cover shrink-0" />
                <div className="min-w-0 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-display text-base text-[#F6EFE6] truncate">{p.title}</div>
                    <div className="text-xs text-[#968779]">{p.town}, {p.district}</div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#E6A94C] font-bold">★ {p.ratingAvg > 0 ? p.ratingAvg.toFixed(1) : 'New'}</span>
                    <span className="font-bold tabular text-[#E06B3E]">{formatMoney(p.priceLkr, currency)}/nt</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'trips') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 max-w-4xl w-full mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-semibold text-[#F6EFE6]">My Bookings</h1>
          <span className="text-xs text-[#968779]">{bookings.length} trip{bookings.length === 1 ? '' : 's'}</span>
        </div>
        {bookings.length === 0 ? (
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-8 text-center space-y-2">
            <Calendar className="w-8 h-8 text-[#E06B3E] mx-auto" />
            <p className="text-sm text-[#F6EFE6]">No upcoming stays yet.</p>
            <p className="text-xs text-[#968779]">Explore Sri Lanka on the map, pick a room, and confirm your stay in seconds.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div key={b.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3.5 flex flex-col sm:flex-row gap-3 justify-between">
                <div className="flex gap-3 min-w-0">
                  <img src={b.propertyCover} alt="" className="w-20 h-20 rounded-xl object-cover shrink-0" />
                  <div className="min-w-0 space-y-1 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[#E6A94C]">{b.bookingCode}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          b.status === 'confirmed' ? 'bg-[#4EA674]/20 text-[#4EA674]' : 'bg-[#E55B5B]/20 text-[#E55B5B]'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div className="font-display text-base text-[#F6EFE6]">{b.propertyTitle}</div>
                    <div className="text-[#C4B7A9]">
                      {b.roomName} · {b.checkIn} → {b.checkOut} ({b.nights} nt, {b.guestsCount} guest{b.guestsCount > 1 ? 's' : ''})
                    </div>
                    <div className="font-bold tabular text-[#F6EFE6]">{formatMoney(b.totalLkr, currency)}</div>
                  </div>
                </div>
                <div className="flex sm:flex-col gap-2 justify-end shrink-0 text-xs">
                  <a
                    href={buildWhatsAppUrl(b.hostWhatsapp, `Ayubowan! Regarding my Midula booking ${b.bookingCode} at ${b.propertyTitle} (${b.checkIn} to ${b.checkOut}).`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4EA674] text-[#110E0C] font-bold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Host
                  </a>
                  {b.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.updateBookingStatus(b.id, 'cancelled');
                        onRefreshBookings();
                      }}
                      className="px-3.5 py-2 rounded-xl border border-[#362C26] text-[#968779] hover:text-[#E55B5B]"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Account / Auth Screen
  if (user) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 max-w-md w-full mx-auto flex flex-col justify-center gap-4">
        <div className="rounded-3xl bg-[#1B1613] border border-[#362C26] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-[#E06B3E]/20 text-[#E06B3E]">
              {user.role} account
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 text-xs text-[#E55B5B] font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
          <div>
            <h1 className="font-display text-2xl text-[#F6EFE6]">{user.fullName}</h1>
            <p className="text-xs text-[#C4B7A9] mt-0.5">{user.email}</p>
            {user.phoneWhatsapp && <p className="text-xs font-mono text-[#968779] mt-1">{user.phoneWhatsapp}</p>}
          </div>

          <div className="pt-3 border-t border-[#362C26] space-y-2">
            <div className="text-[11px] font-semibold text-[#968779]">Quick Switch Demo Role (for testing):</div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('guest@midula.lk', 'guest1234')}
                className="py-2 rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E06B3E] text-[#F6EFE6] font-semibold"
              >
                Traveler
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('host@midula.lk', 'host1234')}
                className="py-2 rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E6A94C] text-[#E6A94C] font-semibold"
              >
                Host
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('admin@midula.lk', 'admin1234')}
                className="py-2 rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#4EA674] text-[#4EA674] font-semibold"
              >
                Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 max-w-md w-full mx-auto flex flex-col justify-center gap-4">
      <div className="rounded-3xl bg-[#1B1613] border border-[#362C26] p-5 space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#110E0C] border border-[#362C26]">
          <button
            type="button"
            onClick={() => setAuthTab('login')}
            className={`py-2 rounded-lg text-xs font-bold ${authTab === 'login' ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9]'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setAuthTab('register')}
            className={`py-2 rounded-lg text-xs font-bold ${authTab === 'register' ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9]'}`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmitAuth} className="space-y-3 text-xs">
          {authTab === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole('guest')}
                  className={`p-3 rounded-xl border text-left space-y-1 ${
                    role === 'guest' ? 'bg-[#261F1B] border-[#E06B3E]' : 'bg-[#110E0C] border-[#362C26]'
                  }`}
                >
                  <Compass className="w-4 h-4 text-[#E06B3E]" />
                  <div className="font-bold text-[#F6EFE6]">Traveler</div>
                  <div className="text-[11px] text-[#968779]">Book &amp; review stays</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('host')}
                  className={`p-3 rounded-xl border text-left space-y-1 ${
                    role === 'host' ? 'bg-[#261F1B] border-[#E6A94C]' : 'bg-[#110E0C] border-[#362C26]'
                  }`}
                >
                  <Home className="w-4 h-4 text-[#E6A94C]" />
                  <div className="font-bold text-[#F6EFE6]">Homestay Host</div>
                  <div className="text-[11px] text-[#968779]">List your home free</div>
                </button>
              </div>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#110E0C] border border-[#362C26] text-[#F6EFE6]"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile / WhatsApp (+94 77 ...)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#110E0C] border border-[#362C26] text-[#F6EFE6]"
              />
            </>
          )}

          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#110E0C] border border-[#362C26] text-[#F6EFE6]"
          />
          <input
            required
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#110E0C] border border-[#362C26] text-[#F6EFE6]"
          />

          {error && <p className="text-xs text-[#E55B5B]">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-[#E06B3E] hover:bg-[#EC7E52] text-[#110E0C] font-bold"
          >
            {busy ? 'Please wait…' : authTab === 'login' ? 'Sign In' : `Join as ${role === 'host' ? 'Host' : 'Traveler'}`}
          </button>
        </form>

        {/* Instant 1-Tap Demo Accounts for Mobile Testing */}
        <div className="pt-3 border-t border-[#362C26] space-y-2">
          <div className="text-[11px] text-[#968779] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#E6A94C]" /> Instant 1-Tap Demo Logins:
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('guest@midula.lk', 'guest1234')}
              className="py-2 rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E06B3E] text-[#F6EFE6] font-semibold"
            >
              Traveler
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('host@midula.lk', 'host1234')}
              className="py-2 rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E6A94C] text-[#E6A94C] font-semibold"
            >
              Host
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('admin@midula.lk', 'admin1234')}
              className="py-2 rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#4EA674] text-[#4EA674] font-semibold"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
