import React from 'react';
import { X, Crosshair, Calendar, Users, SlidersHorizontal, ShieldCheck } from 'lucide-react';
import { AMENITIES, SRI_LANKA_HUBS, STAY_TYPE_LABELS, formatMoney } from '../../shared/sriLanka';
import type { PriceBucket, StayType } from '../../shared/types';

export interface FilterState {
  checkIn: string;
  checkOut: string;
  guests: number;
  minPriceLkr: number;
  maxPriceLkr: number;
  radiusKm: number | null;
  anchor: { lat: number; lng: number; label: string } | null;
  amenities: string[];
  stayType: StayType | 'all';
  sltdaOnly: boolean;
  sort: 'relevance' | 'price_asc' | 'price_desc' | 'rating' | 'distance';
}

interface SearchRefineModalProps {
  open: boolean;
  onClose: () => void;
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  onLocateMe: () => void;
  locating: boolean;
  histogram: PriceBucket[];
  totalMatched: number;
  currency: 'LKR' | 'USD';
  unit: 'km' | 'mi';
}

export function SearchRefineModal({
  open,
  onClose,
  filters,
  onChange,
  onReset,
  onLocateMe,
  locating,
  histogram,
  totalMatched,
  currency,
  unit,
}: SearchRefineModalProps) {
  if (!open) return null;

  const maxBucket = Math.max(1, ...histogram.map((b) => b.count));
  const toggleAmenity = (slug: string) => {
    const exists = filters.amenities.includes(slug);
    onChange({
      ...filters,
      amenities: exists ? filters.amenities.filter((a) => a !== slug) : [...filters.amenities, slug],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Refine homestay search"
    >
      <div className="w-full max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#161210] border border-[#362C26] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#362C26] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-[#E06B3E]" />
            <h2 className="font-display text-xl font-semibold text-[#F6EFE6]">Dates, Budget &amp; Filters</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onReset}
              className="text-sm font-semibold text-[#E06B3E] hover:text-[#EC7E52]"
            >
              Reset all
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="w-10 h-10 rounded-full bg-[#261F1B] border border-[#362C26] flex items-center justify-center text-[#C4B7A9] hover:text-[#F6EFE6]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bounded Scroll Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-sm">
          {/* 1. Stay Period & Guests */}
          <section className="space-y-2.5">
            <div className="text-sm font-semibold text-[#C4B7A9] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#E6A94C]" /> Stay Dates &amp; Guests
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <label className="rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 flex flex-col gap-0.5">
                <span className="text-xs text-[#C4B7A9]">Check-in</span>
                <input
                  type="date"
                  value={filters.checkIn}
                  onChange={(e) => {
                    const nextIn = e.target.value;
                    const nextOut = filters.checkOut <= nextIn ? new Date(new Date(nextIn).getTime() + 86400000).toISOString().slice(0, 10) : filters.checkOut;
                    onChange({ ...filters, checkIn: nextIn, checkOut: nextOut });
                  }}
                  className="bg-transparent text-sm font-semibold text-[#F6EFE6] outline-none tabular"
                />
              </label>
              <label className="rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 flex flex-col gap-0.5">
                <span className="text-xs text-[#C4B7A9]">Check-out</span>
                <input
                  type="date"
                  min={filters.checkIn}
                  value={filters.checkOut}
                  onChange={(e) => onChange({ ...filters, checkOut: e.target.value })}
                  className="bg-transparent text-sm font-semibold text-[#F6EFE6] outline-none tabular"
                />
              </label>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#C4B7A9] flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Guests
                  </div>
                  <div className="text-sm font-semibold text-[#F6EFE6] tabular">{filters.guests} guest{filters.guests > 1 ? 's' : ''}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChange({ ...filters, guests: Math.max(1, filters.guests - 1) })}
                    className="w-9 h-9 rounded-lg bg-[#261F1B] border border-[#362C26] text-[#F6EFE6] text-base font-bold"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...filters, guests: Math.min(10, filters.guests + 1) })}
                    className="w-9 h-9 rounded-lg bg-[#261F1B] border border-[#362C26] text-[#F6EFE6] text-base font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Interactive Price Histogram */}
          <section className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F6EFE6]">Nightly Price Distribution</span>
              <span className="text-xs font-bold tabular text-[#E6A94C]">
                {formatMoney(filters.minPriceLkr, currency)} — {formatMoney(filters.maxPriceLkr, currency)}
              </span>
            </div>
            <div className="h-16 flex items-end gap-1.5 pt-2" aria-hidden="true">
              {histogram.map((b, i) => {
                const inRange = b.maxLkr >= filters.minPriceLkr && b.minLkr <= filters.maxPriceLkr;
                const pct = Math.max(14, Math.round((b.count / maxBucket) * 100));
                return (
                  <div key={i} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                    <span className="text-[10px] tabular text-[#968779]">{b.count > 0 ? b.count : ''}</span>
                    <div
                      className="w-full rounded-t-md transition-all"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: inRange ? '#E06B3E' : '#362C26',
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#968779]">
                  <span>Min</span>
                  <span className="tabular text-[#F6EFE6]">{formatMoney(filters.minPriceLkr, currency)}</span>
                </div>
                <input
                  type="range"
                  min={3000}
                  max={25000}
                  step={500}
                  value={filters.minPriceLkr}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChange({ ...filters, minPriceLkr: Math.min(val, filters.maxPriceLkr - 1000) });
                  }}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#968779]">
                  <span>Max</span>
                  <span className="tabular text-[#F6EFE6]">{formatMoney(filters.maxPriceLkr, currency)}</span>
                </div>
                <input
                  type="range"
                  min={4500}
                  max={30000}
                  step={500}
                  value={filters.maxPriceLkr}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChange({ ...filters, maxPriceLkr: Math.max(val, filters.minPriceLkr + 1000) });
                  }}
                  className="w-full"
                />
              </label>
            </div>
          </section>

          {/* 3. Location & Distance Radius Dial */}
          <section className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F6EFE6]">
                Location &amp; Radius {filters.anchor ? `· ${filters.anchor.label}` : '· All Sri Lanka'}
              </span>
              <button
                type="button"
                onClick={onLocateMe}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-[#4EA674]/15 text-[#4EA674] border border-[#4EA674]/40 hover:bg-[#4EA674]/25"
              >
                <Crosshair className="w-3.5 h-3.5" />
                {locating ? 'Locating…' : 'Use My GPS'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ ...filters, anchor: null, radiusKm: null })}
                className={`px-2.5 py-1.5 rounded-lg text-xs border transition ${
                  !filters.anchor
                    ? 'bg-[#E6A94C] border-[#E6A94C] text-[#110E0C] font-semibold'
                    : 'bg-[#110E0C] border-[#362C26] text-[#C4B7A9]'
                }`}
              >
                All Island
              </button>
              {SRI_LANKA_HUBS.slice(0, 8).map((hub) => {
                const active = filters.anchor?.label === hub.name;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        anchor: { lat: hub.lat, lng: hub.lng, label: hub.name },
                        radiusKm: filters.radiusKm ?? 30,
                      })
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs border transition ${
                      active
                        ? 'bg-[#4EA674] border-[#4EA674] text-[#110E0C] font-semibold'
                        : 'bg-[#110E0C] border-[#362C26] text-[#C4B7A9] hover:border-[#52433A]'
                    }`}
                  >
                    {hub.name}
                  </button>
                );
              })}
            </div>

            {filters.anchor && (
              <div className="pt-1 space-y-1.5">
                <div className="text-[11px] text-[#968779]">Search radius from {filters.anchor.label}</div>
                <div className="flex flex-wrap gap-1.5">
                  {[5, 15, 30, 50, 120].map((r) => {
                    const active = filters.radiusKm === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onChange({ ...filters, radiusKm: r })}
                        className={`px-3 py-1.5 rounded-lg text-xs tabular border transition ${
                          active
                            ? 'bg-[#E06B3E] border-[#E06B3E] text-[#110E0C] font-bold'
                            : 'bg-[#110E0C] border-[#362C26] text-[#C4B7A9]'
                        }`}
                      >
                        {unit === 'mi' ? `${Math.round(r * 0.62)} mi` : `${r} km`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 4. Amenities & Stay Type */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#C4B7A9]">Amenities You Need</span>
              <button
                type="button"
                onClick={() => onChange({ ...filters, sltdaOnly: !filters.sltdaOnly })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition ${
                  filters.sltdaOnly
                    ? 'bg-[#4EA674] border-[#4EA674] text-[#110E0C] font-semibold'
                    : 'bg-[#1B1613] border-[#362C26] text-[#C4B7A9]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" /> SLTDA Licensed Only
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AMENITIES.map((am) => {
                const active = filters.amenities.includes(am.slug);
                return (
                  <button
                    key={am.slug}
                    type="button"
                    onClick={() => toggleAmenity(am.slug)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition ${
                      active
                        ? 'bg-[#E06B3E] border-[#E06B3E] text-[#110E0C] font-semibold'
                        : 'bg-[#1B1613] border-[#362C26] text-[#C4B7A9] hover:border-[#52433A]'
                    }`}
                  >
                    {am.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Stay Type & Sort */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-[#C4B7A9]">Homestay Style</span>
              <select
                value={filters.stayType}
                onChange={(e) => onChange({ ...filters, stayType: e.target.value as any })}
                className="w-full rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 text-xs text-[#F6EFE6]"
              >
                <option value="all">All Homestay Styles</option>
                {(Object.entries(STAY_TYPE_LABELS) as [StayType, string][]).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-[#C4B7A9]">Sort Results By</span>
              <select
                value={filters.sort}
                onChange={(e) => onChange({ ...filters, sort: e.target.value as any })}
                className="w-full rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 text-xs text-[#F6EFE6]"
              >
                <option value="relevance">Best Semantic Match</option>
                <option value="price_asc">Lowest Price First</option>
                <option value="price_desc">Highest Price First</option>
                <option value="rating">Top Guest Rating</option>
                <option value="distance">Nearest Distance</option>
              </select>
            </label>
          </section>
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-5 py-4 border-t border-[#362C26] bg-[#1B1613] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[52px] py-3.5 rounded-2xl bg-[#E06B3E] hover:bg-[#EC7E52] text-[#110E0C] font-bold text-base transition"
          >
            Show {totalMatched} Matching Homestay{totalMatched === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
