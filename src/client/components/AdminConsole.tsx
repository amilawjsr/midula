import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Check,
  X,
  Star,
  Trash2,
  UserPlus,
  Users,
  Shield,
  Crown,
} from 'lucide-react';
import { api } from '../api';
import { formatMoney } from '../../shared/sriLanka';
import type { AdminEmailEntry, BookingItem, PropertySummary, ReviewItem, User } from '../../shared/types';

interface AdminConsoleProps {
  user: User | null;
  currency: 'LKR' | 'USD';
  onDataChanged: () => void;
}

export function AdminConsole({ user, currency, onDataChanged }: AdminConsoleProps) {
  const [tab, setTab] = useState<'queue' | 'stays' | 'reviews' | 'bookings' | 'admins'>('queue');
  const [loading, setLoading] = useState(true);
  const [reindexing, setReindexing] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminNotice, setAdminNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [data, setData] = useState<{
    properties: PropertySummary[];
    reviews: ReviewItem[];
    users: User[];
    bookings: BookingItem[];
    adminEmails: AdminEmailEntry[];
  }>({ properties: [], reviews: [], users: [], bookings: [], adminEmails: [] });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.adminOverview();
      setData(res);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') load();
  }, [user?.id, user?.role]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center text-base text-[#968779]">
        Admin role required to access Control Tower.
      </div>
    );
  }

  const pending = data.properties.filter((p) => p.status === 'pending');
  const approved = data.properties.filter((p) => p.status === 'approved');

  const handleModerate = async (
    id: string,
    payload: { status: 'approved' | 'rejected' | 'suspended'; sltdaVerified?: boolean; isFeatured?: boolean }
  ) => {
    await api.moderateProperty(id, payload);
    await load();
    onDataChanged();
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim()) return;
    setAdminBusy(true);
    setAdminNotice(null);
    try {
      const res = await api.addAdminEmail(newAdminEmail.trim());
      setData((prev) => ({ ...prev, adminEmails: res.adminEmails }));
      setNewAdminEmail('');
      setAdminNotice({ kind: 'ok', text: `Admin access granted to ${newAdminEmail.trim().toLowerCase()}.` });
      await load();
    } catch (err: any) {
      setAdminNotice({ kind: 'err', text: err.message || 'Could not add admin.' });
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    setAdminBusy(true);
    setAdminNotice(null);
    try {
      const res = await api.removeAdminEmail(email);
      setData((prev) => ({ ...prev, adminEmails: res.adminEmails }));
      setAdminNotice({ kind: 'ok', text: `Admin access revoked for ${email}.` });
      await load();
    } catch (err: any) {
      setAdminNotice({ kind: 'err', text: err.message || 'Could not remove admin.' });
    } finally {
      setAdminBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col max-w-5xl w-full mx-auto overflow-hidden">
      {/* Header & KPI Strip */}
      <div className="p-4 sm:p-5 border-b border-[#362C26] space-y-4 shrink-0 bg-[#161210]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6EFE6]">Admin Control Tower</h1>
            <p className="text-sm text-[#C4B7A9]">Moderation queue, SLTDA verification, admins &amp; AI search index</p>
          </div>
          <button
            type="button"
            disabled={reindexing}
            onClick={async () => {
              setReindexing(true);
              try {
                const res = await api.reindexVectors();
                alert(`Semantic AI re-indexed ${res.indexed} homestays into Cloudflare Vectorize.`);
              } finally {
                setReindexing(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#261F1B] border border-[#4F4037] text-sm font-semibold text-[#E6A94C]"
          >
            <RefreshCw className={`w-4 h-4 ${reindexing ? 'animate-spin' : ''}`} />
            {reindexing ? 'Indexing AI…' : 'Sync AI Index'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3">
            <div className="text-2xl font-bold tabular text-[#E6A94C]">{pending.length}</div>
            <div className="text-xs sm:text-sm text-[#C4B7A9]">Pending</div>
          </div>
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3">
            <div className="text-2xl font-bold tabular text-[#4EA674]">{approved.length}</div>
            <div className="text-xs sm:text-sm text-[#C4B7A9]">Live Stays</div>
          </div>
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3">
            <div className="text-2xl font-bold tabular text-[#F6EFE6]">{data.bookings.length}</div>
            <div className="text-xs sm:text-sm text-[#C4B7A9]">Bookings</div>
          </div>
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3">
            <div className="text-2xl font-bold tabular text-[#F6EFE6]">{data.users.length}</div>
            <div className="text-xs sm:text-sm text-[#C4B7A9]">Users ({data.adminEmails.length} admins)</div>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar bg-[#110E0C] p-1.5 rounded-2xl border border-[#362C26]">
          {(
            [
              ['queue', `Queue (${pending.length})`],
              ['stays', `Stays (${data.properties.length})`],
              ['reviews', `Reviews (${data.reviews.length})`],
              ['bookings', `Bookings (${data.bookings.length})`],
              ['admins', `Admins & Users (${data.users.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold whitespace-nowrap transition flex-1 ${
                tab === id ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9] hover:text-[#F6EFE6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Bounded Scroll Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        {loading ? (
          <p className="text-sm text-[#968779]">Loading Control Tower…</p>
        ) : tab === 'queue' ? (
          pending.length === 0 ? (
            <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-8 text-center text-base text-[#C4B7A9]">
              All caught up! Zero pending homestays awaiting review.
            </div>
          ) : (
            pending.map((p) => (
              <div key={p.id} className="rounded-2xl bg-[#1B1613] border border-[#E6A94C]/40 p-4 space-y-3 text-sm">
                <div className="flex gap-3.5">
                  <img src={p.coverPhoto} alt="" className="w-24 h-24 rounded-xl object-cover shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-display text-xl text-[#F6EFE6]">{p.title}</div>
                    <div className="text-[#C4B7A9]">
                      {p.town}, {p.district} · Host: {p.hostName} · {p.whatsappNumber}
                    </div>
                    <div className="text-[#968779]">
                      {p.photos.length} photos · {p.rooms.length} room(s) · From {formatMoney(p.priceLkr, currency)}/nt
                      {p.sltdaLicenseNo ? ` · SLTDA: ${p.sltdaLicenseNo}` : ''}
                    </div>
                  </div>
                </div>
                <p className="text-[#C4B7A9] leading-relaxed">{p.description}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleModerate(p.id, { status: 'approved', sltdaVerified: Boolean(p.sltdaLicenseNo) })}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#4EA674] text-[#110E0C] font-bold"
                  >
                    <Check className="w-4 h-4" /> Approve {p.sltdaLicenseNo ? '+ Verify SLTDA' : 'Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModerate(p.id, { status: 'rejected' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E55B5B] text-[#E55B5B] font-semibold"
                  >
                    <X className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))
          )
        ) : tab === 'stays' ? (
          data.properties.map((p) => (
            <div key={p.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-3 min-w-0">
                <img src={p.coverPhoto} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-base text-[#F6EFE6] truncate flex items-center gap-1.5">
                    {p.title}
                    {p.sltdaVerified && <ShieldCheck className="w-4 h-4 text-[#4EA674]" />}
                    {p.isFeatured && <Sparkles className="w-4 h-4 text-[#E6A94C]" />}
                  </div>
                  <div className="text-[#C4B7A9]">
                    {p.town} · {formatMoney(p.priceLkr, currency)} · <span className="uppercase text-xs font-bold">{p.status}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleModerate(p.id, { status: 'approved', isFeatured: !p.isFeatured })}
                  className={`px-3.5 py-2 min-h-[40px] rounded-xl border font-semibold ${
                    p.isFeatured ? 'bg-[#E6A94C] border-[#E6A94C] text-[#110E0C]' : 'border-[#362C26] text-[#C4B7A9]'
                  }`}
                >
                  {p.isFeatured ? 'Featured' : 'Feature'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleModerate(p.id, { status: p.status === 'suspended' ? 'approved' : 'suspended' })
                  }
                  className="px-3.5 py-2 min-h-[40px] rounded-xl border border-[#362C26] text-[#C4B7A9] hover:border-[#E55B5B]"
                >
                  {p.status === 'suspended' ? 'Restore' : 'Suspend'}
                </button>
              </div>
            </div>
          ))
        ) : tab === 'reviews' ? (
          data.reviews.map((rv) => (
            <div key={rv.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 flex items-start justify-between gap-3 text-sm">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#F6EFE6]">{rv.guestName}</span>
                  <span className="text-[#E6A94C] inline-flex items-center gap-1 font-bold">
                    <Star className="w-4 h-4 fill-current" /> {rv.overallRating.toFixed(1)}
                  </span>
                  <span className="text-[#968779]">on {rv.propertyTitle}</span>
                </div>
                <p className="text-[#C4B7A9] leading-relaxed">{rv.comment}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.moderateReview(rv.id, rv.status === 'removed' ? 'published' : 'removed');
                  await load();
                  onDataChanged();
                }}
                className="px-3.5 py-2 min-h-[40px] rounded-xl border border-[#362C26] text-[#E55B5B] shrink-0 inline-flex items-center gap-1.5 font-semibold"
              >
                <Trash2 className="w-4 h-4" /> {rv.status === 'removed' ? 'Restore' : 'Hide'}
              </button>
            </div>
          ))
        ) : tab === 'bookings' ? (
          data.bookings.length === 0 ? (
            <p className="text-base text-[#968779] text-center py-8">No bookings created yet.</p>
          ) : (
            data.bookings.map((b) => (
              <div key={b.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="space-y-1">
                  <div>
                    <span className="font-mono font-bold text-[#E6A94C] mr-2">{b.bookingCode}</span>
                    <span className="font-semibold text-base text-[#F6EFE6]">{b.propertyTitle}</span> · {b.roomName}
                  </div>
                  <div className="text-[#C4B7A9]">
                    {b.guestName} ({b.guestPhone}) · {b.checkIn} → {b.checkOut} · {formatMoney(b.totalLkr, currency)}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#4EA674]/20 text-[#4EA674] font-bold uppercase text-xs">
                  {b.status}
                </span>
              </div>
            ))
          )
        ) : (
          /* ADMINS & USERS MANAGEMENT TAB */
          <div className="space-y-6">
            {/* Add Admin Card */}
            <section className="rounded-2xl bg-[#1B1613] border border-[#E6A94C]/40 p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-5 h-5 text-[#E6A94C]" />
                <div>
                  <h2 className="font-display text-xl text-[#F6EFE6]">Add Another Admin</h2>
                  <p className="text-sm text-[#C4B7A9]">
                    Enter any Gmail or email address. If they sign in with Google or email, they will automatically get Admin Control Tower access.
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddAdmin} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="partner@gmail.com"
                  className="flex-1 min-h-[48px] px-4 py-3 rounded-xl bg-[#110E0C] border border-[#362C26] focus:border-[#E6A94C] text-base text-[#F6EFE6] placeholder-[#968779] outline-none"
                />
                <button
                  type="submit"
                  disabled={adminBusy}
                  className="min-h-[48px] px-6 rounded-xl bg-[#E06B3E] hover:bg-[#EC7E52] disabled:opacity-50 text-[#110E0C] font-bold text-base shrink-0"
                >
                  {adminBusy ? 'Saving…' : 'Grant Admin'}
                </button>
              </form>

              {adminNotice && (
                <div
                  className={`rounded-xl px-4 py-2.5 text-sm font-medium ${
                    adminNotice.kind === 'ok'
                      ? 'bg-[#4EA674]/15 border border-[#4EA674]/40 text-[#4EA674]'
                      : 'bg-[#E55B5B]/15 border border-[#E55B5B]/40 text-[#E55B5B]'
                  }`}
                >
                  {adminNotice.text}
                </div>
              )}

              {/* Authorized Admin List */}
              <div className="space-y-2 pt-1">
                <div className="text-sm font-semibold text-[#C4B7A9] flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#4EA674]" /> Authorized Admins ({data.adminEmails.length})
                </div>
                <div className="space-y-2">
                  {data.adminEmails.map((ae) => {
                    const isSelf = ae.email.toLowerCase() === user.email.toLowerCase();
                    return (
                      <div
                        key={ae.email}
                        className="rounded-xl bg-[#110E0C] border border-[#362C26] px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-semibold text-[#F6EFE6] break-all">{ae.email}</span>
                            {ae.isPrimary && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6A94C]/20 text-[#E6A94C] text-xs font-bold">
                                <Crown className="w-3.5 h-3.5" /> Primary Owner
                              </span>
                            )}
                            {isSelf && (
                              <span className="px-2 py-0.5 rounded-full bg-[#4EA674]/20 text-[#4EA674] text-xs font-bold">
                                You
                              </span>
                            )}
                          </div>
                          {ae.addedBy && (
                            <div className="text-xs text-[#968779] mt-0.5">Added by {ae.addedBy}</div>
                          )}
                        </div>
                        {!ae.isPrimary && !isSelf && (
                          <button
                            type="button"
                            disabled={adminBusy}
                            onClick={() => handleRemoveAdmin(ae.email)}
                            className="px-3.5 py-2 min-h-[40px] rounded-xl border border-[#E55B5B]/50 text-[#E55B5B] text-sm font-semibold hover:bg-[#E55B5B]/10"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* All Registered Users */}
            <section className="space-y-3">
              <div className="text-sm font-semibold text-[#C4B7A9] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#E6A94C]" /> All Signed-Up Users ({data.users.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.users.map((u) => (
                  <div key={u.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 flex items-center gap-3.5">
                    {u.avatarUrl ? (
                      <img src={u.avatarUrl} alt="" className="w-12 h-12 rounded-full object-cover shrink-0 border border-[#362C26]" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#261F1B] border border-[#362C26] flex items-center justify-center font-display text-lg font-bold text-[#E6A94C] shrink-0">
                        {u.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-base text-[#F6EFE6] truncate">{u.fullName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${
                            u.role === 'admin'
                              ? 'bg-[#4EA674]/20 text-[#4EA674]'
                              : u.role === 'host'
                              ? 'bg-[#E6A94C]/20 text-[#E6A94C]'
                              : 'bg-[#261F1B] text-[#C4B7A9]'
                          }`}
                        >
                          {u.role}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#110E0C] border border-[#362C26] text-xs text-[#C4B7A9]">
                          {u.authProvider === 'google' ? 'Google' : 'Email'}
                        </span>
                      </div>
                      <div className="text-sm text-[#C4B7A9] truncate">{u.email}</div>
                      {u.lastLoginAt && (
                        <div className="text-xs text-[#968779]">Last active: {u.lastLoginAt.slice(0, 10)}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
