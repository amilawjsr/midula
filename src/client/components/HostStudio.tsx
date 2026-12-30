import React, { useEffect, useState } from 'react';
import {
  Plus,
  Camera,
  Trash2,
  Crosshair,
  Check,
  MessageCircle,
  Sparkles,
  Power,
  BedDouble,
} from 'lucide-react';
import { api, buildWhatsAppUrl, compressImageForUpload } from '../api';
import { AMENITIES, LKR_PER_USD, STAY_TYPE_LABELS, formatMoney } from '../../shared/sriLanka';
import type { BookingItem, PropertySummary, StayType, User } from '../../shared/types';
import { CeylonMap } from './CeylonMap';

interface HostStudioProps {
  user: User | null;
  currency: 'LKR' | 'USD';
  onRequireHostAuth: () => void;
  onListingPublished: () => void;
}

interface PendingPhoto {
  id: string;
  previewUrl: string;
  dataBase64: string;
  mimeType: 'image/webp' | 'image/jpeg';
  originalKb: number;
  compressedKb: number;
}

interface DraftRoom {
  name: string;
  bedConfig: string;
  maxGuests: number;
  priceLkr: number;
  unitsTotal: number;
}

export function HostStudio({ user, currency, onRequireHostAuth, onListingPublished }: HostStudioProps) {
  const [view, setView] = useState<'dashboard' | 'wizard'>('dashboard');
  const [loading, setLoading] = useState(false);
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);

  // 4-Step Wizard State
  const [step, setStep] = useState(1);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [title, setTitle] = useState('');
  const [stayType, setStayType] = useState<StayType>('garden_cottage');
  const [town, setTown] = useState('Ella');
  const [district, setDistrict] = useState('Badulla');
  const [addressHint, setAddressHint] = useState('');
  const [coords, setCoords] = useState({ lat: 6.8667, lng: 81.0466 });
  const [locating, setLocating] = useState(false);
  const [description, setDescription] = useState('');
  const [breakfastIncluded, setBreakfastIncluded] = useState(true);
  const [dinnerPriceLkr, setDinnerPriceLkr] = useState('1600');
  const [pickupPriceLkr, setPickupPriceLkr] = useState('1000');
  const [amenities, setAmenities] = useState<string[]>(['rice_and_curry', 'breakfast', 'fast_wifi', 'hot_water']);
  const [rooms, setRooms] = useState<DraftRoom[]>([
    { name: 'Garden Verandah Double', bedConfig: '1 Queen Bed · Private Bath', maxGuests: 2, priceLkr: 6500, unitsTotal: 1 },
  ]);
  const [whatsappNumber, setWhatsappNumber] = useState(user?.phoneWhatsapp || '+9477');
  const [sltdaLicenseNo, setSltdaLicenseNo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [publishedSuccess, setPublishedSuccess] = useState<{ title: string; status: string } | null>(null);

  const loadDashboard = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await api.hostDashboard();
      setProperties(data.properties);
      setBookings(data.bookings);
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user?.id, user?.role]);

  if (!user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[#1B1613] border border-[#362C26] flex items-center justify-center text-[#E06B3E]">
          <Sparkles className="w-8 h-8" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6EFE6]">List Your Sri Lankan Home in 60 Seconds</h1>
        <p className="text-base text-[#C4B7A9] leading-relaxed">
          Upload up to 10 photos straight from your phone, pin your location, set honest LKR room prices, and receive direct WhatsApp &amp; in-app bookings with <strong>0% commission</strong>.
        </p>
        <button
          type="button"
          onClick={onRequireHostAuth}
          className="w-full py-4 rounded-2xl bg-[#E06B3E] hover:bg-[#EC7E52] text-[#110E0C] font-bold text-base transition"
        >
          Sign In to List Your Homestay
        </button>
      </div>
    );
  }

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = 10 - photos.length;
    const toProcess = files.slice(0, remaining);
    setCompressing(true);
    try {
      const next: PendingPhoto[] = [];
      for (const file of toProcess) {
        const res = await compressImageForUpload(file);
        next.push({ id: `${Date.now()}-${Math.random()}`, ...res });
      }
      setPhotos((prev) => [...prev, ...next].slice(0, 10));
    } catch {
      setSubmitError('Could not process one of the selected photos. Try JPEG/PNG/WebP.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleLocateHost = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        // Clamp softly if testing outside Sri Lanka so pin stays on island unless valid
        if (lat >= 5.5 && lat <= 10.0 && lng >= 79.3 && lng <= 82.1) {
          setCoords({ lat, lng });
        }
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handlePublish = async () => {
    setSubmitting(true);
    setSubmitError(null);
    setSubmitProgress('Creating homestay & rooms…');
    try {
      const created = await api.createProperty({
        title: title.trim(),
        stayType,
        description: description.trim(),
        district: district.trim(),
        town: town.trim(),
        addressHint: addressHint.trim() || `Near ${town.trim()} town`,
        lat: coords.lat,
        lng: coords.lng,
        breakfastIncluded,
        dinnerPriceLkr: dinnerPriceLkr ? Number(dinnerPriceLkr) : null,
        pickupPriceLkr: pickupPriceLkr ? Number(pickupPriceLkr) : null,
        amenities,
        whatsappNumber: whatsappNumber.trim(),
        sltdaLicenseNo: sltdaLicenseNo.trim() || null,
        rooms,
      });

      for (let i = 0; i < photos.length; i++) {
        setSubmitProgress(`Uploading photo ${i + 1} of ${photos.length}…`);
        await api.uploadPhoto(created.id, {
          dataBase64: photos[i].dataBase64,
          mimeType: photos[i].mimeType,
          sortOrder: i,
        });
      }

      setPublishedSuccess({ title: title.trim(), status: created.status });
      setPhotos([]);
      setTitle('');
      setDescription('');
      setStep(1);
      await loadDashboard();
      onListingPublished();
    } catch (err: any) {
      setSubmitError(err.message || 'Could not publish homestay.');
    } finally {
      setSubmitting(false);
      setSubmitProgress('');
    }
  };

  if (view === 'wizard') {
    if (publishedSuccess) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto gap-4">
          <div className="w-14 h-14 rounded-full bg-[#4EA674] text-[#110E0C] flex items-center justify-center">
            <Check className="w-7 h-7 stroke-[3]" />
          </div>
          <h2 className="font-display text-2xl text-[#F6EFE6]">Homestay Published!</h2>
          <p className="text-xs text-[#C4B7A9] leading-relaxed">
            <strong>{publishedSuccess.title}</strong> has been saved with status{' '}
            <span className="text-[#E6A94C] font-semibold uppercase">{publishedSuccess.status}</span>.
            {publishedSuccess.status === 'pending'
              ? ' An Admin can approve it in one click from the Admin Control Tower to make it live on the map.'
              : ' It is live on the Midula map right now!'}
          </p>
          <button
            type="button"
            onClick={() => {
              setPublishedSuccess(null);
              setView('dashboard');
            }}
            className="w-full py-3 rounded-2xl bg-[#E06B3E] text-[#110E0C] font-bold text-sm"
          >
            Back to Host Dashboard
          </button>
        </div>
      );
    }

    const canNext =
      (step === 1 && photos.length >= 1) ||
      (step === 2 && title.trim().length >= 3 && town.trim().length >= 2) ||
      (step === 3 && description.trim().length >= 15 && rooms.every((r) => r.name.trim() && r.priceLkr >= 1500)) ||
      (step === 4 && whatsappNumber.trim().length >= 8);

    return (
      <div className="flex-1 min-h-0 flex flex-col max-w-2xl w-full mx-auto overflow-hidden">
        {/* Wizard Header */}
        <div className="px-4 py-3.5 border-b border-[#362C26] flex items-center justify-between shrink-0 bg-[#161210]">
          <div>
            <div className="text-sm font-bold text-[#E06B3E]">60-Second Quick Listing</div>
            <div className="text-sm text-[#C4B7A9] tabular">Step {step} of 4</div>
          </div>
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="px-4 py-2 min-h-[42px] rounded-xl bg-[#261F1B] border border-[#362C26] text-sm font-semibold text-[#F6EFE6]"
          >
            Exit
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1 px-4 pt-2 shrink-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={`h-1.5 rounded-full ${i <= step ? 'bg-[#E06B3E]' : 'bg-[#261F1B]'}`} />
          ))}
        </div>

        {/* Bounded Step Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {step === 1 && (
            <div className="space-y-3">
              <h2 className="font-display text-xl text-[#F6EFE6]">1. Snap or Upload Photos (Up to 10)</h2>
              <p className="text-xs text-[#C4B7A9]">
                Pick up to 10 photos from your phone gallery. Midula automatically compresses each image to crisp WebP (~150 KB) for instant 4G upload.
              </p>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {photos.map((ph, idx) => (
                  <div key={ph.id} className="relative aspect-square rounded-2xl overflow-hidden border border-[#4F4037] bg-[#1B1613]">
                    <img src={ph.previewUrl} alt="" className="w-full h-full object-cover" />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#110E0C]/85 text-[10px] font-bold text-[#E6A94C]">
                      {idx === 0 ? 'Cover' : `#${idx + 1}`}
                    </span>
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#110E0C]/85 text-[10px] text-[#4EA674] tabular">
                      {ph.compressedKb} KB
                    </span>
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => setPhotos((prev) => prev.filter((p) => p.id !== ph.id))}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#110E0C]/85 text-[#E55B5B] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {photos.length < 10 && (
                  <label className="aspect-square rounded-2xl border-2 border-dashed border-[#E06B3E]/70 bg-[#1B1613] hover:bg-[#261F1B] flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center p-2">
                    <Camera className="w-6 h-6 text-[#E06B3E]" />
                    <span className="text-xs font-semibold text-[#F6EFE6]">
                      {compressing ? 'Compressing…' : 'Add Photos'}
                    </span>
                    <span className="text-[11px] text-[#968779] tabular">{photos.length} / 10</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleSelectFiles}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              {photos.length === 0 && (
                <p className="text-xs text-[#E6A94C]">Add at least 1 cover photo to continue.</p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3.5 text-xs">
              <h2 className="font-display text-xl text-[#F6EFE6]">2. Pin Location &amp; Home Details</h2>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#C4B7A9]">Tap the map or drag the star to pin your home</span>
                <button
                  type="button"
                  onClick={handleLocateHost}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#4EA674]/15 border border-[#4EA674]/50 text-[#4EA674] font-semibold"
                >
                  <Crosshair className="w-3.5 h-3.5" /> {locating ? 'Locating…' : 'Use My GPS'}
                </button>
              </div>

              <div className="h-44 rounded-2xl overflow-hidden border border-[#362C26]">
                <CeylonMap
                  properties={[]}
                  currency={currency}
                  pickMode
                  pickedCoords={coords}
                  onPickCoords={setCoords}
                />
              </div>
              <div className="text-[11px] font-mono text-[#968779]">
                Pinned GPS: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              </div>

              <label className="block space-y-1">
                <span className="text-[#C4B7A9]">Homestay Name *</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Cinnamon Breeze Courtyard"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1B1613] border border-[#362C26] text-sm text-[#F6EFE6]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[#C4B7A9]">Town / Village *</span>
                  <input
                    value={town}
                    onChange={(e) => setTown(e.target.value)}
                    placeholder="e.g. Ella"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#1B1613] border border-[#362C26] text-xs text-[#F6EFE6]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#C4B7A9]">District *</span>
                  <input
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Badulla"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#1B1613] border border-[#362C26] text-xs text-[#F6EFE6]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[#C4B7A9]">Nearby Landmark Hint</span>
                <input
                  value={addressHint}
                  onChange={(e) => setAddressHint(e.target.value)}
                  placeholder="e.g. 5 min walk to Nine Arch Bridge"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#1B1613] border border-[#362C26] text-xs text-[#F6EFE6]"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-[#C4B7A9]">Homestay Style</span>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.entries(STAY_TYPE_LABELS) as [StayType, string][]).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setStayType(k)}
                      className={`px-3 py-1.5 rounded-xl border transition ${
                        stayType === k
                          ? 'bg-[#E06B3E] border-[#E06B3E] text-[#110E0C] font-semibold'
                          : 'bg-[#1B1613] border-[#362C26] text-[#C4B7A9]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 text-xs">
              <h2 className="font-display text-xl text-[#F6EFE6]">3. Rooms, Transparent Pricing &amp; Story</h2>

              {/* Rooms List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#C4B7A9] flex items-center gap-1.5">
                    <BedDouble className="w-4 h-4 text-[#E6A94C]" /> Selectable Rooms (1–4)
                  </span>
                  {rooms.length < 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRooms((prev) => [
                          ...prev,
                          { name: `Guest Room #${prev.length + 1}`, bedConfig: '1 Queen Bed', maxGuests: 2, priceLkr: 7000, unitsTotal: 1 },
                        ])
                      }
                      className="text-[#E06B3E] font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Room Type
                    </button>
                  )}
                </div>

                {rooms.map((rm, idx) => (
                  <div key={idx} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={rm.name}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRooms((prev) => prev.map((r, i) => (i === idx ? { ...r, name: v } : r)));
                        }}
                        placeholder="Room name"
                        className="flex-1 bg-[#110E0C] border border-[#362C26] rounded-lg px-2.5 py-1.5 text-[#F6EFE6] font-semibold"
                      />
                      {rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRooms((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[#E55B5B] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-[#968779]">LKR / Night (≈${Math.round(rm.priceLkr / LKR_PER_USD)})</span>
                        <input
                          type="number"
                          min={1500}
                          step={100}
                          value={rm.priceLkr}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setRooms((prev) => prev.map((r, i) => (i === idx ? { ...r, priceLkr: v } : r)));
                          }}
                          className="w-full bg-[#110E0C] border border-[#362C26] rounded-lg px-2 py-1.5 text-[#E6A94C] font-bold tabular"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-[#968779]">Max Guests</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={rm.maxGuests}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setRooms((prev) => prev.map((r, i) => (i === idx ? { ...r, maxGuests: v } : r)));
                          }}
                          className="w-full bg-[#110E0C] border border-[#362C26] rounded-lg px-2 py-1.5 text-[#F6EFE6] tabular"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-[#968779]">Beds / Notes</span>
                        <input
                          value={rm.bedConfig}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRooms((prev) => prev.map((r, i) => (i === idx ? { ...r, bedConfig: v } : r)));
                          }}
                          className="w-full bg-[#110E0C] border border-[#362C26] rounded-lg px-2 py-1.5 text-[#F6EFE6]"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              {/* Meals & Pickup */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setBreakfastIncluded((v) => !v)}
                  className={`rounded-xl p-2.5 border text-left ${
                    breakfastIncluded ? 'bg-[#4EA674]/15 border-[#4EA674] text-[#4EA674]' : 'bg-[#1B1613] border-[#362C26] text-[#C4B7A9]'
                  }`}
                >
                  <div className="font-semibold">Breakfast</div>
                  <div className="text-[11px]">{breakfastIncluded ? 'Free Included' : 'Not Included'}</div>
                </button>
                <label className="rounded-xl bg-[#1B1613] border border-[#362C26] p-2 block">
                  <span className="text-[10px] text-[#968779]">Dinner LKR (opt)</span>
                  <input
                    type="number"
                    value={dinnerPriceLkr}
                    onChange={(e) => setDinnerPriceLkr(e.target.value)}
                    className="w-full bg-transparent text-[#F6EFE6] font-semibold tabular outline-none"
                  />
                </label>
                <label className="rounded-xl bg-[#1B1613] border border-[#362C26] p-2 block">
                  <span className="text-[10px] text-[#968779]">Pickup LKR (opt)</span>
                  <input
                    type="number"
                    value={pickupPriceLkr}
                    onChange={(e) => setPickupPriceLkr(e.target.value)}
                    className="w-full bg-transparent text-[#F6EFE6] font-semibold tabular outline-none"
                  />
                </label>
              </div>

              {/* Amenities */}
              <div className="space-y-1.5">
                <span className="text-[#C4B7A9] font-semibold">Tap Available Amenities</span>
                <div className="flex flex-wrap gap-1.5">
                  {AMENITIES.map((am) => {
                    const on = amenities.includes(am.slug);
                    return (
                      <button
                        key={am.slug}
                        type="button"
                        onClick={() =>
                          setAmenities((prev) => (on ? prev.filter((x) => x !== am.slug) : [...prev, am.slug]))
                        }
                        className={`px-2.5 py-1.5 rounded-full border ${
                          on ? 'bg-[#E6A94C] border-[#E6A94C] text-[#110E0C] font-semibold' : 'bg-[#1B1613] border-[#362C26] text-[#C4B7A9]'
                        }`}
                      >
                        {am.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[#C4B7A9] font-semibold">Tell Travelers About Your Home * (min 15 chars)</span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the view, your family hospitality, home-cooked Sri Lankan meals, and walking distance to highlights…"
                  className="w-full rounded-xl bg-[#1B1613] border border-[#362C26] p-3 text-xs text-[#F6EFE6]"
                />
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-xs">
              <h2 className="font-display text-xl text-[#F6EFE6]">4. WhatsApp Contact &amp; Publish</h2>
              <label className="block space-y-1">
                <span className="text-[#C4B7A9]">Host Mobile / WhatsApp Number *</span>
                <input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+94 77 123 4567"
                  className="w-full px-3.5 py-3 rounded-xl bg-[#1B1613] border border-[#362C26] text-sm font-mono text-[#F6EFE6]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#C4B7A9]">SLTDA Homestay License # (Optional — earns verified emerald badge)</span>
                <input
                  value={sltdaLicenseNo}
                  onChange={(e) => setSltdaLicenseNo(e.target.value)}
                  placeholder="e.g. SLTDA/HS/2026/0841"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1B1613] border border-[#362C26] text-xs font-mono text-[#F6EFE6]"
                />
              </label>

              <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 space-y-2">
                <div className="text-[#E6A94C] font-semibold">Listing Summary</div>
                <div className="font-display text-lg text-[#F6EFE6]">{title}</div>
                <div className="text-[#C4B7A9]">
                  {town}, {district} · {STAY_TYPE_LABELS[stayType]} · {photos.length} photos · {rooms.length} room type(s)
                </div>
                <div className="font-bold tabular text-[#E06B3E]">
                  From {formatMoney(Math.min(...rooms.map((r) => r.priceLkr)), currency)} / night · 0% Commission
                </div>
              </div>

              {submitError && <p className="text-xs text-[#E55B5B]">{submitError}</p>}
              {submitProgress && <p className="text-xs text-[#E6A94C]">{submitProgress}</p>}
            </div>
          )}
        </div>

        {/* Sticky Wizard Controls */}
        <div className="px-4 py-3.5 border-t border-[#362C26] bg-[#161210] flex gap-2.5 shrink-0">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="px-5 py-3 min-h-[48px] rounded-xl border border-[#362C26] text-base font-semibold text-[#F6EFE6]"
            >
              Back
            </button>
          )}
          {step < 4 ? (
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setStep((s) => s + 1)}
              className="flex-1 py-3 min-h-[48px] rounded-xl bg-[#E06B3E] hover:bg-[#EC7E52] disabled:opacity-45 text-[#110E0C] font-bold text-base"
            >
              Continue →
            </button>
          ) : (
            <button
              type="button"
              disabled={!canNext || submitting}
              onClick={handlePublish}
              className="flex-1 py-3 min-h-[48px] rounded-xl bg-[#4EA674] disabled:opacity-45 text-[#110E0C] font-bold text-base"
            >
              {submitting ? submitProgress || 'Publishing…' : 'Publish Homestay ✓'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 max-w-4xl w-full mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6EFE6]">Host Studio</h1>
          <p className="text-sm text-[#C4B7A9]">Signed in as {user.fullName} · 0% Commission Hosting</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setStep(1);
            setView('wizard');
          }}
          className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-2xl bg-[#E06B3E] hover:bg-[#EC7E52] text-[#110E0C] font-bold text-base"
        >
          <Plus className="w-5 h-5" /> List New Homestay
        </button>
      </div>

      {/* Host Properties */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#C4B7A9]">My Homestays ({properties.length})</h2>
        {loading ? (
          <p className="text-sm text-[#968779]">Loading your properties…</p>
        ) : properties.length === 0 ? (
          <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-8 text-center space-y-2">
            <p className="text-lg font-semibold text-[#F6EFE6]">You haven’t listed a homestay yet.</p>
            <p className="text-sm text-[#C4B7A9]">Tap “List New Homestay” to upload up to 10 photos in under 2 minutes.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {properties.map((p) => (
              <div key={p.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-3.5 flex gap-3.5 items-center">
                <img src={p.coverPhoto} alt="" className="w-24 h-24 rounded-xl object-cover shrink-0" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg text-[#F6EFE6] truncate">{p.title}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase shrink-0 ${
                        p.status === 'approved'
                          ? 'bg-[#4EA674]/20 text-[#4EA674]'
                          : p.status === 'pending'
                          ? 'bg-[#E6A94C]/20 text-[#E6A94C]'
                          : 'bg-[#E55B5B]/20 text-[#E55B5B]'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <div className="text-sm text-[#C4B7A9]">
                    {p.town} · {p.photos.length} photos · {formatMoney(p.priceLkr, currency)}/nt
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.togglePropertyAvailability(p.id, !p.isAvailable);
                        loadDashboard();
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-bold border ${
                        p.isAvailable
                          ? 'border-[#4EA674]/50 text-[#4EA674] bg-[#4EA674]/10'
                          : 'border-[#52433A] text-[#968779] bg-[#110E0C]'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" /> {p.isAvailable ? 'Open for Bookings' : 'Paused'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Incoming Bookings */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#C4B7A9]">Incoming Guest Bookings ({bookings.length})</h2>
        {bookings.length === 0 ? (
          <p className="text-sm text-[#968779]">No bookings received yet.</p>
        ) : (
          <div className="space-y-2.5">
            {bookings.map((b) => (
              <div key={b.id} className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#E6A94C]">{b.bookingCode}</span>
                    <span className="font-semibold text-base text-[#F6EFE6]">{b.propertyTitle}</span>
                    <span className="text-[#968779]">({b.roomName})</span>
                  </div>
                  <div className="text-[#C4B7A9]">
                    {b.guestName} · {b.guestPhone} · {b.checkIn} → {b.checkOut} ({b.guestsCount} guests) ·{' '}
                    <strong className="text-[#F6EFE6] tabular">{formatMoney(b.totalLkr, currency)}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={buildWhatsAppUrl(b.guestPhone, `Ayubowan ${b.guestName}! Thank you for booking ${b.propertyTitle} (${b.bookingCode}) on Midula.`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#4EA674] text-[#110E0C] font-bold"
                  >
                    <MessageCircle className="w-4 h-4" /> WhatsApp Guest
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
