import React, { useEffect, useState } from 'react';
import { ShieldCheck, Sparkles, RefreshCw, Check, X, Star, Trash2 } from 'lucide-react';
import { api } from '../api';
import { formatMoney } from '../../shared/sriLanka';
import type { BookingItem, PropertySummary, ReviewItem, User } from '../../shared/types';

interface AdminConsoleProps {
  user: User | null;
  currency: 'LKR' | 'USD';
  onDataChanged: () => void;
}

export function AdminConsole({ user, currency, onDataChanged }: AdminConsoleProps) {
  const [tab, setTab] = useState<'queue' | 'stays' | 'reviews' | 'bookings'>('queue');
  const [loading, setLoading] = useState(true);
  const [reindexing, setReindexing] = useState(false);
  const [data, setData] = useState<{
    properties: PropertySummary[];
    reviews: ReviewItem[];
    users: User[];
    bookings: BookingItem[];
  }>({ properties: [], reviews: [], users: [], bookings: [] });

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
      <div className="flex-1 flex items-center justify-center p-6 text-center text-sm text-[#968779]">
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

  return (
    <div className="flex-1 min-h-0 flex flex-col max-w-5xl w-full mx-auto overflow-hidden">
      {/* Header & KPI Strip */}
      <div className="p-4 border-b border-[#362C26] space-y-3 shrink-0 bg-[#161210]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#F6EFE6]">Admin Control Tower</h1>
            <p className="text-xs text-[#968779]">Moderation queue, SLTDA verification, bookings &amp; semantic vector index</p>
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#261F1B] border border-[#4F4037] text-xs font-semibold text-[#E6A94C]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reindexing ? 'animate-spin' : ''}`} />
            {reindexing ? 'Indexing AI…' : 'Sync AI Search Index'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl bg-[#1B1613] border border-[#362C26] p-2.5">
            <div className="text-lg font-bold tabular text-[#E6A94C]">{pending.length}</div>
            <div className="text-[11px] text-[#968779]">Pending</div>
          </div>
          <div className="rounded-xl bg-[#1B1613] border border-[#362C26] p-2.5">
            <div className="text-lg font-bold tabular text-[#4EA674]">{approved.length}</div>
            <div className="text-[11px] text-[#968779]">Live Stays</div>
          </div>
          <div className="rounded-xl bg-[#1B1613] border border-[#362C26] p-2.5">
            <div className="text-lg font-bold tabular text-[#F6EFE6]">{data.bookings.length}</div>
            <div className="text-[11px] text-[#968779]">Bookings</div>
          </div>
          <div className="rounded-xl bg-[#1B1613] border border-[#362C26] p-2.5">
            <div className="text-lg font-bold tabular text-[#F6EFE6]">{data.users.length}</div>
            <div className="text-[11px] text-[#968779]">Users</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1 bg-[#110E0C] p-1 rounded-xl border border-[#362C26]">
          {(
            [
              ['queue', `Queue (${pending.length})`],
              ['stays', `All Stays (${data.properties.length})`],
              ['reviews', `Reviews (${data.reviews.length})`],
              ['bookings', `Bookings (${data.bookings.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                tab === id ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Bounded Scroll Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <p className="text-xs text-[#968779]">Loading Control Tower…</p>
        ) : tab === 'queue' ? (
          pending.length === 0 ? (
            <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-8 text-center text-xs text-[#968779]">
              All caught up! Zero pending homestays awaiting review.
            </div>
          ) : (
            pending.map((p) => (
              <div key={p.id} className="rounded-2xl bg-[#1B1613] border border-[#E6A94C]/40 p-4 space-y-3 text-xs">
                <div className="flex gap-3">
                  <img src={p.coverPhoto} alt="" className="w-24 h-20 rounded-xl object-cover shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-display text-lg text-[#F6EFE6]">{p.title}</div>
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4EA674] text-[#110E0C] font-bold"
                  >
                    <Check className="w-4 h-4" /> Approve {p.sltdaLicenseNo ? '+ Verify SLTDA' : 'Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModerate(p.id, { status: 'rejected' })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E55B5B] text-[#E55B5B] font-semibold"
                  >
                    <X className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))
          )
        ) : tab === 'stays' ? (
          data.properties.map((p) => (
            <div key={p.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <img src={p.coverPhoto} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-[#F6EFE6] truncate flex items-center gap-1.5">
                    {p.title}
                    {p.sltdaVerified && <ShieldCheck className="w-3.5 h-3.5 text-[#4EA674]" />}
                    {p.isFeatured && <Sparkles className="w-3.5 h-3.5 text-[#E6A94C]" />}
                  </div>
                  <div className="text-[#968779]">
                    {p.town} · {formatMoney(p.priceLkr, currency)} · <span className="uppercase">{p.status}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleModerate(p.id, { status: 'approved', isFeatured: !p.isFeatured })}
                  className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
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
                  className="px-2.5 py-1.5 rounded-lg border border-[#362C26] text-[#C4B7A9] hover:border-[#E55B5B]"
                >
                  {p.status === 'suspended' ? 'Restore' : 'Suspend'}
                </button>
              </div>
            </div>
          ))
        ) : tab === 'reviews' ? (
          data.reviews.map((rv) => (
            <div key={rv.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3.5 flex items-start justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#F6EFE6]">{rv.guestName}</span>
                  <span className="text-[#E6A94C] inline-flex items-center gap-0.5 font-bold">
                    <Star className="w-3 h-3 fill-current" /> {rv.overallRating.toFixed(1)}
                  </span>
                  <span className="text-[#968779]">on {rv.propertyTitle}</span>
                </div>
                <p className="text-[#C4B7A9]">{rv.comment}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.moderateReview(rv.id, rv.status === 'removed' ? 'published' : 'removed');
                  await load();
                  onDataChanged();
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#362C26] text-[#E55B5B] shrink-0 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> {rv.status === 'removed' ? 'Restore' : 'Hide'}
              </button>
            </div>
          ))
        ) : (
          data.bookings.length === 0 ? (
            <p className="text-xs text-[#968779] text-center py-8">No bookings created yet.</p>
          ) : (
            data.bookings.map((b) => (
              <div key={b.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-bold text-[#E6A94C] mr-2">{b.bookingCode}</span>
                  <span className="font-semibold text-[#F6EFE6]">{b.propertyTitle}</span> · {b.roomName}
                  <div className="text-[#968779] mt-0.5">
                    {b.guestName} ({b.guestPhone}) · {b.checkIn} → {b.checkOut} · {formatMoney(b.totalLkr, currency)}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#4EA674]/20 text-[#4EA674] font-semibold uppercase text-[10px]">
                  {b.status}
                </span>
              </div>
            ))
          )
        )}
      </div>
    </div>
  );
}
