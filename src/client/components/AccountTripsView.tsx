import React, { useEffect, useState } from 'react';
import { LogOut, MessageCircle, Calendar, Shield, Check, Home, MapPin } from 'lucide-react';
import { api, buildWhatsAppUrl } from '../api';
import { formatMoney } from '../../shared/sriLanka';
import type { BookingItem, PropertySummary, User } from '../../shared/types';

interface AccountTripsViewProps {
  mode: 'trips' | 'saved' | 'account';
  user: User;
  bookings: BookingItem[];
  savedItems: PropertySummary[];
  currency: 'LKR' | 'USD';
  unit: 'km' | 'mi';
  onUserUpdated: (user: User) => void;
  onAuthSuccess: (user: User) => void;
  onLogout: () => void;
  onOpenStay: (slug: string) => void;
  onOpenHost: () => void;
  onRefreshBookings: () => void;
}

export function AccountTripsView({
  mode,
  user,
  bookings,
  savedItems,
  currency,
  unit,
  onUserUpdated,
  onAuthSuccess,
  onLogout,
  onOpenStay,
  onOpenHost,
  onRefreshBookings,
}: AccountTripsViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phoneWhatsapp || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [busyDemo, setBusyDemo] = useState(false);

  useEffect(() => {
    setFullName(user.fullName);
    setPhone(user.phoneWhatsapp || '');
  }, [user.id, user.fullName, user.phoneWhatsapp]);

  const handleDemoLogin = async (demoEmail: string, demoPw: string) => {
    setBusyDemo(true);
    try {
      const res = await api.login(demoEmail, demoPw);
      onAuthSuccess(res.user);
    } finally {
      setBusyDemo(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setSavedOk(false);
    try {
      const res = await api.updatePreferences({
        fullName: fullName.trim(),
        phoneWhatsapp: phone.trim() || null,
      });
      onUserUpdated(res.user);
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2500);
    } finally {
      setSavingProfile(false);
    }
  };

  if (mode === 'saved') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 max-w-4xl w-full mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6EFE6]">Saved Homestays</h1>
          <span className="text-sm text-[#C4B7A9]">{savedItems.length} saved</span>
        </div>
        {savedItems.length === 0 ? (
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-8 text-center text-base text-[#C4B7A9]">
            Tap the heart icon on any homestay to save it to your account.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {savedItems.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenStay(p.slug)}
                className="text-left rounded-2xl bg-[#1B1613] border border-[#362C26] hover:border-[#E06B3E] overflow-hidden flex gap-3.5 p-3 transition"
              >
                <img src={p.coverPhoto} alt="" className="w-24 h-24 rounded-xl object-cover shrink-0" />
                <div className="min-w-0 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-display text-lg text-[#F6EFE6] truncate">{p.title}</div>
                    <div className="text-sm text-[#C4B7A9]">{p.town}, {p.district}</div>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#E6A94C] font-bold">★ {p.ratingAvg > 0 ? p.ratingAvg.toFixed(1) : 'New'}</span>
                    <span className="font-bold tabular text-[#E06B3E] text-base">{formatMoney(p.priceLkr, currency)}/nt</span>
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
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 max-w-4xl w-full mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6EFE6]">My Bookings</h1>
          <span className="text-sm text-[#C4B7A9]">{bookings.length} trip{bookings.length === 1 ? '' : 's'}</span>
        </div>
        {bookings.length === 0 ? (
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-8 text-center space-y-2.5">
            <Calendar className="w-10 h-10 text-[#E06B3E] mx-auto" />
            <p className="text-lg font-semibold text-[#F6EFE6]">No upcoming stays yet.</p>
            <p className="text-sm text-[#C4B7A9]">Explore Sri Lanka on the map, pick a room, and confirm your stay in seconds.</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {bookings.map((b) => (
              <div key={b.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 flex flex-col sm:flex-row gap-4 justify-between">
                <div className="flex gap-3.5 min-w-0">
                  <img src={b.propertyCover} alt="" className="w-24 h-24 rounded-xl object-cover shrink-0" />
                  <div className="min-w-0 space-y-1 text-sm">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[#E6A94C]">{b.bookingCode}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                          b.status === 'confirmed' ? 'bg-[#4EA674]/20 text-[#4EA674]' : 'bg-[#E55B5B]/20 text-[#E55B5B]'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div className="font-display text-lg text-[#F6EFE6]">{b.propertyTitle}</div>
                    <div className="text-[#C4B7A9]">
                      {b.roomName} · {b.checkIn} → {b.checkOut} ({b.nights} nt, {b.guestsCount} guest{b.guestsCount > 1 ? 's' : ''})
                    </div>
                    <div className="font-bold tabular text-base text-[#F6EFE6]">{formatMoney(b.totalLkr, currency)}</div>
                  </div>
                </div>
                <div className="flex sm:flex-col gap-2 justify-end shrink-0 text-sm">
                  <a
                    href={buildWhatsAppUrl(b.hostWhatsapp, `Ayubowan! Regarding my Midula booking ${b.bookingCode} at ${b.propertyTitle} (${b.checkIn} to ${b.checkOut}).`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#4EA674] text-[#110E0C] font-bold"
                  >
                    <MessageCircle className="w-4 h-4" /> WhatsApp Host
                  </a>
                  {b.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.updateBookingStatus(b.id, 'cancelled');
                        onRefreshBookings();
                      }}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#362C26] text-[#C4B7A9] hover:text-[#E55B5B] font-semibold"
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

  // Signed-In Account Profile & Synced State
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 max-w-xl w-full mx-auto space-y-5">
      <div className="rounded-3xl bg-[#1B1613] border border-[#362C26] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.fullName} className="w-14 h-14 rounded-full object-cover border-2 border-[#E06B3E] shrink-0" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#261F1B] border-2 border-[#E06B3E] flex items-center justify-center font-display text-2xl font-bold text-[#E6A94C] shrink-0">
                {user.fullName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-2xl text-[#F6EFE6] truncate">{user.fullName}</h1>
              <p className="text-sm text-[#C4B7A9] truncate">{user.email}</p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-[#E06B3E]/20 text-[#E06B3E]">
                  {user.role}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#110E0C] border border-[#362C26] text-[#C4B7A9]">
                  {user.authProvider === 'google' ? 'Google Account' : 'Email Account'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xl bg-[#110E0C] border border-[#362C26] text-sm text-[#E55B5B] font-semibold shrink-0"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>

        {/* Synced Preferences Summary */}
        <div className="rounded-2xl bg-[#110E0C] border border-[#362C26] p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="text-[#C4B7A9]">
            Synced state: <strong className="text-[#E6A94C]">{currency}</strong> · <strong className="text-[#F6EFE6]">{unit}</strong>
            {user.lastAnchor && (
              <span className="inline-flex items-center gap-1 ml-2 text-[#4EA674]">
                <MapPin className="w-3.5 h-3.5" /> {user.lastAnchor.label}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenHost}
            className="inline-flex items-center gap-1.5 text-[#E06B3E] font-bold hover:underline"
          >
            <Home className="w-4 h-4" /> List a Homestay →
          </button>
        </div>

        {/* Editable Profile Form */}
        <form onSubmit={handleSaveProfile} className="space-y-3.5 pt-2 border-t border-[#362C26]">
          <div className="text-sm font-semibold text-[#F6EFE6]">Saved Profile Details</div>
          <label className="block space-y-1">
            <span className="text-sm text-[#C4B7A9]">Full Name</span>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#110E0C] border border-[#362C26] text-base text-[#F6EFE6]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm text-[#C4B7A9]">Mobile / WhatsApp Number</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+94 77 123 4567"
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#110E0C] border border-[#362C26] text-base text-[#F6EFE6]"
            />
          </label>
          <button
            type="submit"
            disabled={savingProfile}
            className="w-full min-h-[48px] rounded-2xl bg-[#E06B3E] hover:bg-[#EC7E52] text-[#110E0C] font-bold text-base inline-flex items-center justify-center gap-2 transition"
          >
            {savedOk ? (
              <>
                <Check className="w-5 h-5" /> Saved to Your Account
              </>
            ) : savingProfile ? (
              'Saving…'
            ) : (
              'Save Profile Changes'
            )}
          </button>
        </form>

        {/* Quick Switch Demo Role */}
        <div className="pt-4 border-t border-[#362C26] space-y-2.5">
          <div className="text-xs sm:text-sm font-semibold text-[#968779] flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#E6A94C]" /> Switch Preview Account:
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busyDemo}
              onClick={() => handleDemoLogin('guest@midula.lk', 'guest1234')}
              className="min-h-[44px] rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E06B3E] text-sm text-[#F6EFE6] font-semibold"
            >
              Traveler
            </button>
            <button
              type="button"
              disabled={busyDemo}
              onClick={() => handleDemoLogin('host@midula.lk', 'host1234')}
              className="min-h-[44px] rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#E6A94C] text-sm text-[#E6A94C] font-semibold"
            >
              Host
            </button>
            <button
              type="button"
              disabled={busyDemo}
              onClick={() => handleDemoLogin('admin@midula.lk', 'admin1234')}
              className="min-h-[44px] rounded-xl bg-[#110E0C] border border-[#362C26] hover:border-[#4EA674] text-sm text-[#4EA674] font-semibold"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
