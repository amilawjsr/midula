import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Star,
  ShieldCheck,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Check,
  MessageCircle,
  Sparkles,
  ExternalLink,
  BedDouble,
  Users,
  UtensilsCrossed,
  Car,
} from 'lucide-react';
import { api, buildWhatsAppUrl } from '../api';
import {
  AMENITIES,
  REVIEW_TAGS,
  STAY_TYPE_LABELS,
  diffNights,
  formatDistance,
  formatMoney,
} from '../../shared/sriLanka';
import type { BookingItem, PropertySummary, ReviewItem, User } from '../../shared/types';
import { CeylonMap } from './CeylonMap';

interface StayInspectorProps {
  slug: string;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
  currency: 'LKR' | 'USD';
  unit: 'km' | 'mi';
  distanceKm?: number | null;
  user: User | null;
  isSaved: boolean;
  onToggleSave: (propertyId: string) => void;
  onBack: () => void;
  onRequireAuth: () => void;
  onBookingCreated: (booking: BookingItem) => void;
}

export function StayInspector({
  slug,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  currency,
  unit,
  distanceKm,
  user,
  isSaved,
  onToggleSave,
  onBack,
  onRequireAuth,
  onBookingCreated,
}: StayInspectorProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [property, setProperty] = useState<PropertySummary | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'book' | 'overview' | 'map' | 'reviews'>('book');

  // Booking controls
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(initialGuests);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [includeDinner, setIncludeDinner] = useState(false);
  const [includePickup, setIncludePickup] = useState(false);
  const [guestName, setGuestName] = useState(user?.fullName || '');
  const [guestPhone, setGuestPhone] = useState(user?.phoneWhatsapp || '');
  const [specialRequest, setSpecialRequest] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  // Review form
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [rWarmth, setRWarmth] = useState(5);
  const [rClean, setRClean] = useState(5);
  const [rValue, setRValue] = useState(5);
  const [rLoc, setRLoc] = useState(5);
  const [rFood, setRFood] = useState(5);
  const [rComment, setRComment] = useState('');
  const [rTags, setRTags] = useState<string[]>(['Warmest Family']);
  const [postingReview, setPostingReview] = useState(false);

  const loadData = async (ci = checkIn, co = checkOut) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getProperty(slug, ci, co);
      setProperty(data.property);
      setReviews(data.reviews);
      const firstAvail = data.property.rooms.find((r) => r.isAvailable) || data.property.rooms[0];
      if (firstAvail && (!selectedRoomId || !data.property.rooms.some((r) => r.id === selectedRoomId))) {
        setSelectedRoomId(firstAvail.id);
      }
    } catch (e: any) {
      setError(e.message || 'Could not load homestay.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(checkIn, checkOut);
  }, [slug, checkIn, checkOut]);

  useEffect(() => {
    if (user) {
      if (!guestName) setGuestName(user.fullName);
      if (!guestPhone && user.phoneWhatsapp) setGuestPhone(user.phoneWhatsapp);
    }
  }, [user]);

  if (loading && !property) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 gap-3 text-center">
        <div className="w-10 h-10 rounded-full border-2 border-[#E06B3E] border-t-transparent animate-spin" />
        <p className="text-xs text-[#C4B7A9]">Opening courtyard details…</p>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 gap-3 text-center">
        <p className="text-sm text-[#E55B5B]">{error || 'Homestay not found.'}</p>
        <button type="button" onClick={onBack} className="px-4 py-2 rounded-xl bg-[#261F1B] text-xs font-semibold">
          ← Back to Explore
        </button>
      </div>
    );
  }

  const photos = property.photos.length > 0 ? property.photos : [{ id: 'cover', propertyId: property.id, url: property.coverPhoto, sortOrder: 0, caption: property.title }];
  const currentPhoto = photos[Math.min(photoIdx, photos.length - 1)];
  const nights = diffNights(checkIn, checkOut);
  const selectedRoom = property.rooms.find((r) => r.id === selectedRoomId) || property.rooms[0];

  const roomSubtotal = (selectedRoom?.priceLkr ?? property.priceLkr) * nights;
  const dinnerTotal = includeDinner && property.dinnerPriceLkr ? property.dinnerPriceLkr * nights * guests : 0;
  const pickupTotal = includePickup && property.pickupPriceLkr ? property.pickupPriceLkr : 0;
  const grandTotalLkr = roomSubtotal + dinnerTotal + pickupTotal;

  const waMessage = confirmedBooking
    ? `Ayubowan! I just booked ${property.title} (${selectedRoom?.name || 'Room'}) on Midula.\nCode: ${confirmedBooking.bookingCode}\nDates: ${checkIn} to ${checkOut} (${nights} nights, ${guests} guests)\nTotal: ${formatMoney(grandTotalLkr, 'LKR')}`
    : `Ayubowan! I found ${property.title} on Midula. Is "${selectedRoom?.name || 'a room'}" available from ${checkIn} to ${checkOut} for ${guests} guest(s)?`;

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    setSubmittingBooking(true);
    setBookingError(null);
    try {
      const res = await api.createBooking({
        propertyId: property.id,
        roomId: selectedRoom.id,
        guestName,
        guestPhone,
        guestEmail: user?.email,
        checkIn,
        checkOut,
        guestsCount: guests,
        includeDinner,
        includePickup,
        specialRequest,
      });
      setConfirmedBooking(res.booking);
      onBookingCreated(res.booking);
    } catch (err: any) {
      setBookingError(err.message || 'Booking failed.');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setPostingReview(true);
    try {
      await api.postReview(property.id, {
        warmthScore: rWarmth,
        cleanlinessScore: rClean,
        valueScore: rValue,
        locationScore: rLoc,
        foodScore: rFood,
        comment: rComment,
        tags: rTags,
      });
      setShowReviewForm(false);
      setRComment('');
      await loadData(checkIn, checkOut);
    } catch (err: any) {
      alert(err.message || 'Could not post review.');
    } finally {
      setPostingReview(false);
    }
  };

  const avgAxis = (key: keyof ReviewItem) => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((acc, r) => acc + Number(r[key] || 0), 0) / reviews.length;
  };

  return (
    <div className="flex-1 min-h-0 min-w-0 w-full max-w-full flex flex-col lg:flex-row overflow-hidden bg-[#110E0C]">
      {/* LEFT / TOP: Photo Cinema & Identity */}
      <div className="w-full lg:w-[44%] min-w-0 shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-[#362C26] bg-[#161210]">
        <div className="relative h-56 sm:h-64 lg:h-[52%] w-full bg-[#1B1613] overflow-hidden shrink-0">
          <img
            src={currentPhoto.url}
            alt={currentPhoto.caption || property.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#110E0C] via-transparent to-[#110E0C]/50 pointer-events-none" />

          {/* Top Bar Controls */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-[#110E0C]/85 text-[#F6EFE6] border border-[#4F4037] backdrop-blur-sm hover:border-[#E06B3E]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold tabular bg-[#110E0C]/80 text-[#F6EFE6] border border-[#362C26]">
                {photoIdx + 1} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() => onToggleSave(property.id)}
                aria-label={isSaved ? 'Remove from saved' : 'Save homestay'}
                className={`w-9 h-9 rounded-full flex items-center justify-center border backdrop-blur-sm transition ${
                  isSaved
                    ? 'bg-[#E06B3E] border-[#E06B3E] text-[#110E0C]'
                    : 'bg-[#110E0C]/80 border-[#4F4037] text-[#F6EFE6]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          {/* Photo Arrows */}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#110E0C]/75 border border-[#4F4037] text-[#F6EFE6] flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#110E0C]/75 border border-[#4F4037] text-[#F6EFE6] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Bottom Title Overlay */}
          <div className="absolute bottom-3 left-3.5 right-3.5">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#261F1B]/90 text-[#E6A94C] border border-[#4A3B2E]">
                {STAY_TYPE_LABELS[property.stayType]}
              </span>
              {property.sltdaVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#4EA674] text-[#110E0C]">
                  <ShieldCheck className="w-3 h-3" /> SLTDA Licensed
                </span>
              )}
              {property.isSample && (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#110E0C]/80 text-[#968779] border border-[#362C26]">
                  Sample Listing
                </span>
              )}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F6EFE6] leading-tight">
              {property.title}
            </h1>
          </div>
        </div>

        {/* Identity Strip & Thumbnails */}
        <div className="px-4 py-3 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-[#C4B7A9]">
              <MapPin className="w-3.5 h-3.5 text-[#E06B3E]" />
              <span>
                {property.town}, {property.district}
                {typeof distanceKm === 'number' ? ` · ${formatDistance(distanceKm, unit)} away` : ''}
              </span>
            </div>
            <div className="flex items-center gap-1 font-bold tabular text-[#E6A94C]">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{property.ratingAvg > 0 ? property.ratingAvg.toFixed(2) : 'New'}</span>
              <span className="text-[#968779] font-normal">({property.reviewCount})</span>
            </div>
          </div>
          {photos.length > 1 && (
            <div className="hidden lg:flex gap-2 overflow-x-auto no-scrollbar pt-1">
              {photos.map((ph, idx) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => setPhotoIdx(idx)}
                  className={`w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition ${
                    idx === photoIdx ? 'border-[#E06B3E]' : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <img src={ph.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT / BOTTOM: 4-Tab Actionable Workspace */}
      <div className="flex-1 min-h-0 min-w-0 w-full max-w-full flex flex-col overflow-hidden">
        {/* Focused 4-Tab Strip */}
        <div className="grid grid-cols-4 gap-1.5 p-2 border-b border-[#362C26] bg-[#161210] shrink-0 w-full min-w-0" role="tablist">
          {(
            [
              ['book', 'Rooms'],
              ['overview', 'Overview'],
              ['map', 'Location'],
              ['reviews', `Reviews (${reviews.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`py-2.5 px-1.5 min-h-[42px] rounded-xl text-sm font-semibold transition truncate ${
                activeTab === id
                  ? 'bg-[#E06B3E] text-[#110E0C]'
                  : 'text-[#C4B7A9] hover:text-[#F6EFE6] hover:bg-[#1B1613]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Bounded Tab Body */}
        <div className="flex-1 min-h-0 min-w-0 w-full overflow-y-auto overflow-x-hidden p-3.5 sm:p-4 space-y-4">
          {activeTab === 'book' && (
            <>
              {confirmedBooking ? (
                <div className="rounded-2xl bg-[#1B1613] border border-[#4EA674] p-5 space-y-4 text-center">
                  <div className="w-12 h-12 mx-auto rounded-full bg-[#4EA674] text-[#110E0C] flex items-center justify-center">
                    <Check className="w-6 h-6 stroke-[3]" />
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-[#4EA674] font-bold">Booking Confirmed</div>
                    <h2 className="font-display text-2xl text-[#F6EFE6] mt-1">{confirmedBooking.bookingCode}</h2>
                    <p className="text-xs text-[#C4B7A9] mt-1">
                      {property.title} · {confirmedBooking.roomName}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#110E0C] border border-[#362C26] p-3.5 text-xs space-y-1.5 text-left">
                    <div className="flex justify-between">
                      <span className="text-[#968779]">Stay dates</span>
                      <span className="font-semibold tabular text-[#F6EFE6]">{checkIn} → {checkOut} ({nights} nt)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#968779]">Guests</span>
                      <span className="font-semibold text-[#F6EFE6]">{guests}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-[#362C26]">
                      <span className="text-[#E6A94C] font-semibold">Total due to host (0% fee)</span>
                      <span className="font-bold tabular text-[#F6EFE6]">{formatMoney(confirmedBooking.totalLkr, currency)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <a
                      href={buildWhatsAppUrl(property.whatsappNumber, waMessage)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#4EA674] text-[#110E0C] text-xs font-bold"
                    >
                      <MessageCircle className="w-4 h-4" /> Send Confirmation on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => setConfirmedBooking(null)}
                      className="px-4 py-3 rounded-xl border border-[#362C26] text-xs font-semibold text-[#F6EFE6]"
                    >
                      Book Another Room
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleConfirmBooking} className="space-y-4 w-full max-w-full min-w-0">
                  {/* Stay Period & Guest Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full min-w-0">
                    <label className="rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 flex flex-col min-w-0 overflow-hidden">
                      <span className="text-xs text-[#C4B7A9]">Check-in</span>
                      <input
                        type="date"
                        value={checkIn}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCheckIn(v);
                          if (checkOut <= v) {
                            setCheckOut(new Date(new Date(v).getTime() + 86400000).toISOString().slice(0, 10));
                          }
                        }}
                        className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#F6EFE6] outline-none tabular"
                      />
                    </label>
                    <label className="rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 flex flex-col min-w-0 overflow-hidden">
                      <span className="text-xs text-[#C4B7A9]">Check-out</span>
                      <input
                        type="date"
                        min={checkIn}
                        value={checkOut}
                        onChange={(e) => setCheckOut(e.target.value)}
                        className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#F6EFE6] outline-none tabular"
                      />
                    </label>
                    <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#1B1613] border border-[#362C26] px-3 py-2.5 flex items-center justify-between">
                      <div>
                        <div className="text-xs text-[#C4B7A9]">Guests</div>
                        <div className="text-sm font-semibold tabular text-[#F6EFE6]">{guests} · {nights} nt</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setGuests(Math.max(1, guests - 1))} className="w-9 h-9 rounded-lg bg-[#261F1B] border border-[#362C26] text-base font-bold">−</button>
                        <button type="button" onClick={() => setGuests(Math.min(10, guests + 1))} className="w-9 h-9 rounded-lg bg-[#261F1B] border border-[#362C26] text-base font-bold">+</button>
                      </div>
                    </div>
                  </div>

                  {/* Selectable Room Cards */}
                  <div className="space-y-2.5">
                    <div className="text-sm font-semibold text-[#C4B7A9]">1. Choose Your Room</div>
                    <div className="space-y-2.5">
                      {property.rooms.map((rm) => {
                        const selected = rm.id === selectedRoom?.id;
                        const tooSmall = guests > rm.maxGuests;
                        const disabled = !rm.isAvailable || tooSmall;
                        return (
                          <button
                            key={rm.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => setSelectedRoomId(rm.id)}
                            className={`w-full text-left rounded-2xl p-4 border transition flex items-start justify-between gap-3 ${
                              selected
                                ? 'bg-[#261F1B] border-[#E06B3E]'
                                : disabled
                                ? 'bg-[#161210] border-[#261F1B] opacity-55 cursor-not-allowed'
                                : 'bg-[#1B1613] border-[#362C26] hover:border-[#52433A]'
                            }`}
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center gap-2.5">
                                <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${selected ? 'bg-[#E06B3E] border-[#E06B3E] text-[#110E0C]' : 'border-[#52433A]'}`}>
                                  {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </span>
                                <span className="font-semibold text-base text-[#F6EFE6] truncate">{rm.name}</span>
                              </div>
                              <div className="text-sm text-[#C4B7A9] flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-7">
                                <span className="inline-flex items-center gap-1"><BedDouble className="w-4 h-4 text-[#968779]" /> {rm.bedConfig}</span>
                                <span className="inline-flex items-center gap-1"><Users className="w-4 h-4 text-[#968779]" /> Max {rm.maxGuests}</span>
                              </div>
                              <div className="pl-7 text-xs font-medium">
                                {!rm.isAvailable ? (
                                  <span className="text-[#E55B5B]">Booked for these dates</span>
                                ) : tooSmall ? (
                                  <span className="text-[#E6A94C]">Fits up to {rm.maxGuests} guests</span>
                                ) : (
                                  <span className="text-[#4EA674]">Available · {rm.unitsAvailable} unit{(rm.unitsAvailable || 1) > 1 ? 's' : ''} open</span>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-base font-bold tabular text-[#F6EFE6]">{formatMoney(rm.priceLkr, currency)}</div>
                              <div className="text-xs text-[#C4B7A9]">per night</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Homestay Add-ons */}
                  {(property.dinnerPriceLkr || property.pickupPriceLkr) && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#C4B7A9]">2. Optional Family Add-ons</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {property.dinnerPriceLkr && (
                          <button
                            type="button"
                            onClick={() => setIncludeDinner((v) => !v)}
                            className={`p-3 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition ${
                              includeDinner ? 'bg-[#261F1B] border-[#E6A94C]' : 'bg-[#1B1613] border-[#362C26]'
                            }`}
                          >
                            <span className="flex items-center gap-2 text-[#F6EFE6]">
                              <UtensilsCrossed className="w-4 h-4 text-[#E6A94C] shrink-0" />
                              <span>Home-Cooked Curry Dinner</span>
                            </span>
                            <span className="font-semibold tabular text-[#E6A94C]">+{formatMoney(property.dinnerPriceLkr, currency)}</span>
                          </button>
                        )}
                        {property.pickupPriceLkr && (
                          <button
                            type="button"
                            onClick={() => setIncludePickup((v) => !v)}
                            className={`p-3 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition ${
                              includePickup ? 'bg-[#261F1B] border-[#E6A94C]' : 'bg-[#1B1613] border-[#362C26]'
                            }`}
                          >
                            <span className="flex items-center gap-2 text-[#F6EFE6]">
                              <Car className="w-4 h-4 text-[#E6A94C] shrink-0" />
                              <span>Station / Airport Pickup</span>
                            </span>
                            <span className="font-semibold tabular text-[#E6A94C]">+{formatMoney(property.pickupPriceLkr, currency)}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Guest Contact & Transparent Price Breakdown */}
                  <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 space-y-3.5">
                    <div className="text-sm font-semibold text-[#C4B7A9]">3. Traveler Details &amp; Transparent Total</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        required
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Your full name"
                        className="px-3.5 py-3 min-h-[46px] rounded-xl bg-[#110E0C] border border-[#362C26] text-base text-[#F6EFE6] placeholder-[#968779]"
                      />
                      <input
                        required
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="WhatsApp / Mobile (+94 or intl)"
                        className="px-3.5 py-3 min-h-[46px] rounded-xl bg-[#110E0C] border border-[#362C26] text-base text-[#F6EFE6] placeholder-[#968779]"
                      />
                    </div>
                    <input
                      value={specialRequest}
                      onChange={(e) => setSpecialRequest(e.target.value)}
                      placeholder="Optional note (arrival time, vegan food, tuk-tuk pickup…)"
                      className="w-full px-3.5 py-3 min-h-[46px] rounded-xl bg-[#110E0C] border border-[#362C26] text-base text-[#F6EFE6] placeholder-[#968779]"
                    />

                    <div className="pt-2.5 border-t border-[#362C26] space-y-1.5 text-sm">
                      <div className="flex justify-between text-[#C4B7A9]">
                        <span>{selectedRoom?.name} × {nights} night{nights > 1 ? 's' : ''}</span>
                        <span className="tabular">{formatMoney(roomSubtotal, currency)}</span>
                      </div>
                      {property.breakfastIncluded && (
                        <div className="flex justify-between text-[#4EA674]">
                          <span>Sri Lankan Breakfast</span>
                          <span>Included</span>
                        </div>
                      )}
                      {dinnerTotal > 0 && (
                        <div className="flex justify-between text-[#C4B7A9]">
                          <span>Rice &amp; Curry Dinner ({guests} × {nights} nt)</span>
                          <span className="tabular">{formatMoney(dinnerTotal, currency)}</span>
                        </div>
                      )}
                      {pickupTotal > 0 && (
                        <div className="flex justify-between text-[#C4B7A9]">
                          <span>Host Tuk-Tuk / Car Pickup</span>
                          <span className="tabular">{formatMoney(pickupTotal, currency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#4EA674]">
                        <span>Midula OTA commission</span>
                        <span className="font-semibold">0% ({currency === 'LKR' ? 'LKR 0' : '$0'})</span>
                      </div>
                      <div className="flex justify-between pt-2.5 border-t border-[#362C26] text-base font-bold text-[#F6EFE6]">
                        <span>Total (Pay host directly)</span>
                        <span className="tabular text-[#E6A94C]">{formatMoney(grandTotalLkr, currency)}</span>
                      </div>
                    </div>

                    {bookingError && <p className="text-sm text-[#E55B5B]">{bookingError}</p>}

                    <div className="flex gap-2.5 pt-1">
                      <a
                        href={buildWhatsAppUrl(property.whatsappNumber, waMessage)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-3.5 min-h-[48px] rounded-xl bg-[#4EA674]/15 border border-[#4EA674]/50 text-[#4EA674] text-sm font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4" /> WhatsApp
                      </a>
                      <button
                        type="submit"
                        disabled={submittingBooking || !selectedRoom?.isAvailable}
                        className="flex-1 py-3.5 min-h-[48px] rounded-xl bg-[#E06B3E] hover:bg-[#EC7E52] disabled:opacity-50 text-[#110E0C] text-base font-bold transition"
                      >
                        {submittingBooking ? 'Confirming…' : `Reserve · ${formatMoney(grandTotalLkr, currency)}`}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 space-y-2">
                <div className="text-[#E6A94C] font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> About This Family Homestay
                </div>
                <p className="text-sm text-[#F6EFE6]/90 leading-relaxed">{property.description}</p>
                <p className="text-[#968779] pt-1">{property.addressHint}</p>
              </div>

              <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 space-y-2.5">
                <div className="font-semibold text-[#F6EFE6]">Amenities Included</div>
                <div className="flex flex-wrap gap-2">
                  {property.amenities.map((slug) => (
                    <span
                      key={slug}
                      className="px-3 py-1.5 rounded-full bg-[#261F1B] border border-[#362C26] text-[#F6EFE6]"
                    >
                      {AMENITIES.find((a) => a.slug === slug)?.label || slug}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-[#F6EFE6]">Hosted by {property.hostName}</div>
                  <div className="text-[#968779] mt-0.5">
                    WhatsApp {property.whatsappNumber}
                    {property.sltdaLicenseNo ? ` · License ${property.sltdaLicenseNo}` : ''}
                  </div>
                </div>
                <a
                  href={buildWhatsAppUrl(property.whatsappNumber, waMessage)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2.5 rounded-xl bg-[#4EA674] text-[#110E0C] font-bold shrink-0"
                >
                  Chat Host
                </a>
              </div>
            </div>
          )}

          {activeTab === 'map' && (
            <div className="space-y-3 h-full flex flex-col">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C4B7A9]">{property.addressHint}</span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${property.lat},${property.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#E6A94C] font-semibold shrink-0"
                >
                  Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="flex-1 min-h-[260px] rounded-2xl overflow-hidden border border-[#362C26]">
                <CeylonMap
                  properties={[property]}
                  selectedId={property.id}
                  currency={currency}
                  anchor={{ lat: property.lat, lng: property.lng, label: property.town }}
                  radiusKm={5}
                />
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display text-2xl font-bold text-[#F6EFE6] tabular">
                      ★ {property.ratingAvg > 0 ? property.ratingAvg.toFixed(2) : 'New'}
                    </div>
                    <div className="text-xs text-[#968779]">{reviews.length} verified traveler review{reviews.length === 1 ? '' : 's'}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => (user ? setShowReviewForm((v) => !v) : onRequireAuth())}
                    className="px-3.5 py-2 rounded-xl bg-[#E06B3E] text-[#110E0C] text-xs font-bold"
                  >
                    {showReviewForm ? 'Cancel' : 'Write a Review'}
                  </button>
                </div>

                {reviews.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-[#362C26] text-xs">
                    {(
                      [
                        ['Host Warmth', 'warmthScore'],
                        ['Cleanliness', 'cleanlinessScore'],
                        ['Value for Money', 'valueScore'],
                        ['Location', 'locationScore'],
                        ['Home Food', 'foodScore'],
                      ] as const
                    ).map(([label, key]) => {
                      const val = avgAxis(key);
                      return (
                        <div key={key} className="flex items-center gap-2">
                          <span className="w-28 text-[#C4B7A9]">{label}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-[#261F1B] overflow-hidden">
                            <div className="h-full rounded-full bg-[#E6A94C]" style={{ width: `${val * 20}%` }} />
                          </div>
                          <span className="w-7 text-right font-semibold tabular text-[#F6EFE6]">{val.toFixed(1)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {showReviewForm && (
                <form onSubmit={handlePostReview} className="rounded-2xl bg-[#1B1613] border border-[#E06B3E]/60 p-4 space-y-3 text-xs">
                  <div className="font-semibold text-[#F6EFE6]">Rate Your Stay</div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {(
                      [
                        ['Warmth', rWarmth, setRWarmth],
                        ['Clean', rClean, setRClean],
                        ['Value', rValue, setRValue],
                        ['Location', rLoc, setRLoc],
                        ['Food', rFood, setRFood],
                      ] as const
                    ).map(([lbl, val, setter]) => (
                      <label key={lbl} className="rounded-xl bg-[#110E0C] border border-[#362C26] p-2 text-center">
                        <div className="text-[11px] text-[#968779]">{lbl}</div>
                        <select
                          value={val}
                          onChange={(e) => setter(Number(e.target.value))}
                          className="mt-1 bg-transparent font-bold text-[#E6A94C] outline-none"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n} className="bg-[#1B1613]">★ {n}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {REVIEW_TAGS.map((t) => {
                      const on = rTags.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setRTags(on ? rTags.filter((x) => x !== t) : [...rTags, t].slice(0, 4))}
                          className={`px-2.5 py-1 rounded-full border ${
                            on ? 'bg-[#E6A94C] border-[#E6A94C] text-[#110E0C] font-semibold' : 'bg-[#110E0C] border-[#362C26] text-[#C4B7A9]'
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    required
                    minLength={8}
                    rows={3}
                    value={rComment}
                    onChange={(e) => setRComment(e.target.value)}
                    placeholder="Tell future travelers about the family, room, breakfast, and neighborhood…"
                    className="w-full rounded-xl bg-[#110E0C] border border-[#362C26] p-3 text-xs text-[#F6EFE6]"
                  />
                  <button
                    type="submit"
                    disabled={postingReview}
                    className="w-full py-2.5 rounded-xl bg-[#E06B3E] text-[#110E0C] font-bold"
                  >
                    {postingReview ? 'Publishing…' : 'Publish Review'}
                  </button>
                </form>
              )}

              <div className="space-y-2.5">
                {reviews.length === 0 ? (
                  <p className="text-xs text-[#968779] text-center py-6">No reviews yet. Be the first traveler to share your stay!</p>
                ) : (
                  reviews.map((rv) => (
                    <article key={rv.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#F6EFE6]">{rv.guestName}</span>
                        <span className="font-bold tabular text-[#E6A94C]">★ {rv.overallRating.toFixed(1)}</span>
                      </div>
                      <p className="text-[#C4B7A9] leading-relaxed">{rv.comment}</p>
                      {rv.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {rv.tags.map((t) => (
                            <span key={t} className="px-2 py-0.5 rounded-full bg-[#261F1B] text-[11px] text-[#E6A94C]">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
