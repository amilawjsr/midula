import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  Crosshair,
  Map as MapIcon,
  LayoutGrid,
  Compass,
  Heart,
  Calendar,
  Home,
  Shield,
  User as UserIcon,
  Star,
  ShieldCheck,
  Sparkles,
  X,
  MapPin,
} from 'lucide-react';
import { api } from './api';
import {
  SRI_LANKA_HUBS,
  defaultDates,
  formatDistance,
  formatMoney,
} from '../shared/sriLanka';
import type {
  BookingItem,
  PriceBucket,
  PropertySummary,
  SuggestItem,
  User,
} from '../shared/types';
import { BrandMark } from './components/BrandMark';
import { CeylonMap } from './components/CeylonMap';
import { SearchRefineModal, type FilterState } from './components/SearchRefineModal';
import { StayInspector } from './components/StayInspector';
import { HostStudio } from './components/HostStudio';
import { AdminConsole } from './components/AdminConsole';
import { AccountTripsView } from './components/AccountTripsView';
import { AuthGate } from './components/AuthGate';

type AppTab = 'explore' | 'saved' | 'trips' | 'host' | 'admin' | 'account';

const QUICK_VIBES = [
  { label: 'Misty Tea Hills', q: 'misty tea view' },
  { label: 'Surf & Beach', q: 'surf beach' },
  { label: 'Rice & Curry', q: 'rice and curry' },
  { label: 'Fast Wi-Fi', q: 'fast wifi remote work' },
  { label: 'Under $20', q: 'under $20' },
  { label: 'Heritage', q: 'heritage courtyard' },
];

function makeInitialFilters(): FilterState {
  const { checkIn, checkOut } = defaultDates();
  return {
    checkIn,
    checkOut,
    guests: 2,
    minPriceLkr: 3000,
    maxPriceLkr: 30000,
    radiusKm: null,
    anchor: null,
    amenities: [],
    stayType: 'all',
    sltdaOnly: false,
    sort: 'relevance',
  };
}

export function App() {
  const [tab, setTab] = useState<AppTab>('explore');
  const [currency, setCurrency] = useState<'USD' | 'LKR'>('USD');
  const [unit, setUnit] = useState<'km' | 'mi'>('km');
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');

  // Auth & User data
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savedItems, setSavedItems] = useState<PropertySummary[]>([]);
  const [myBookings, setMyBookings] = useState<BookingItem[]>([]);
  const syncedAnchorRef = useRef<string | null>(null);

  // Search & Discovery state
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestItem[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [filters, setFilters] = useState<FilterState>(makeInitialFilters);
  const [refineOpen, setRefineOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const [items, setItems] = useState<PropertySummary[]>([]);
  const [histogram, setHistogram] = useState<PriceBucket[]>([]);
  const [parsedChips, setParsedChips] = useState<string[]>([]);
  const [usedVectorAi, setUsedVectorAi] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loadingSearch, setLoadingSearch] = useState(true);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [openStaySlug, setOpenStaySlug] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('stay');
  });

  const searchAbortRef = useRef(0);

  // Sync deep link with browser history
  useEffect(() => {
    const url = new URL(window.location.href);
    if (openStaySlug) {
      url.searchParams.set('stay', openStaySlug);
    } else {
      url.searchParams.delete('stay');
    }
    window.history.replaceState({}, '', url.toString());
  }, [openStaySlug]);

  // Hydrate persisted preferences from signed-in user
  const applyUserPreferences = (u: User) => {
    setCurrency(u.preferredCurrency);
    setUnit(u.preferredUnit);
    if (u.lastAnchor) {
      syncedAnchorRef.current = `${u.lastAnchor.lat},${u.lastAnchor.lng},${u.lastAnchor.label}`;
      setFilters((f) => ({
        ...f,
        anchor: u.lastAnchor,
        radiusKm: f.radiusKm ?? 35,
      }));
    } else {
      syncedAnchorRef.current = 'null';
    }
  };

  // Initial auth & user lists load
  const loadUserContext = async () => {
    try {
      const meRes = await api.me();
      setUser(meRes.user);
      if (meRes.user) {
        applyUserPreferences(meRes.user);
        const [savedRes, bkRes] = await Promise.all([api.getSaved(), api.myBookings()]);
        setSavedIds(new Set(savedRes.savedIds));
        setSavedItems(savedRes.items);
        setMyBookings(bkRes.bookings);
      } else {
        setSavedIds(new Set());
        setSavedItems([]);
        setMyBookings([]);
      }
    } catch {
      // ignore initial auth error
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    loadUserContext();
  }, []);

  const handleToggleCurrency = () => {
    setCurrency((prev) => {
      const next = prev === 'USD' ? 'LKR' : 'USD';
      if (user) {
        api.updatePreferences({ preferredCurrency: next }).then((r) => setUser(r.user)).catch(() => {});
      }
      return next;
    });
  };

  const handleToggleUnit = () => {
    setUnit((prev) => {
      const next = prev === 'km' ? 'mi' : 'km';
      if (user) {
        api.updatePreferences({ preferredUnit: next }).then((r) => setUser(r.user)).catch(() => {});
      }
      return next;
    });
  };

  // Persist last map anchor to user's D1 state when changed
  useEffect(() => {
    if (!user) return;
    const key = filters.anchor ? `${filters.anchor.lat},${filters.anchor.lng},${filters.anchor.label}` : 'null';
    if (key === syncedAnchorRef.current) return;
    syncedAnchorRef.current = key;
    api.updatePreferences({ lastAnchor: filters.anchor }).then((r) => setUser(r.user)).catch(() => {});
  }, [filters.anchor, user?.id]);

  // Debounce search query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 180);
    return () => clearTimeout(t);
  }, [query]);

  // Autocomplete suggestions
  useEffect(() => {
    if (!showSuggest) return;
    let active = true;
    api
      .suggest(query)
      .then((res) => {
        if (active) setSuggestions(res.suggestions);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [query, showSuggest]);

  // Run Hybrid Semantic + Geo Search
  const runSearch = async () => {
    const reqId = ++searchAbortRef.current;
    setLoadingSearch(true);
    try {
      const res = await api.search({
        q: debouncedQuery || undefined,
        lat: filters.anchor?.lat,
        lng: filters.anchor?.lng,
        radiusKm: filters.anchor ? filters.radiusKm ?? 35 : undefined,
        minPriceLkr: filters.minPriceLkr > 3000 ? filters.minPriceLkr : undefined,
        maxPriceLkr: filters.maxPriceLkr < 30000 ? filters.maxPriceLkr : undefined,
        guests: filters.guests,
        checkIn: filters.checkIn,
        checkOut: filters.checkOut,
        amenities: filters.amenities.length > 0 ? filters.amenities.join(',') : undefined,
        stayType: filters.stayType !== 'all' ? filters.stayType : undefined,
        sltdaOnly: filters.sltdaOnly,
        sort: filters.sort,
      });
      if (reqId !== searchAbortRef.current) return;
      setItems(res.items);
      setHistogram(res.histogram);
      setParsedChips(res.parsedIntent.chips);
      setUsedVectorAi(res.parsedIntent.usedVectorAi);
      setLatencyMs(res.latencyMs);
      if (res.items.length > 0 && !res.items.some((i) => i.id === selectedPinId)) {
        setSelectedPinId(res.items[0].id);
      }
    } catch {
      // keep existing items on transient error
    } finally {
      if (reqId === searchAbortRef.current) setLoadingSearch(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    runSearch();
  }, [debouncedQuery, filters, user?.id]);

  const handleLocateMe = () => {
    setLocationNotice(null);
    if (!navigator.geolocation) {
      const ella = SRI_LANKA_HUBS[0];
      setFilters((f) => ({ ...f, anchor: { lat: ella.lat, lng: ella.lng, label: 'Ella (Demo)' }, radiusKm: 30 }));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        const inSriLanka = lat >= 5.5 && lat <= 10.0 && lng >= 79.2 && lng <= 82.2;
        if (inSriLanka) {
          setFilters((f) => ({ ...f, anchor: { lat, lng, label: 'Your GPS' }, radiusKm: 25, sort: 'distance' }));
          setLocationNotice('Showing homestays near your live GPS location.');
        } else {
          // User is testing from outside Sri Lanka -> anchor to Ella & inform honestly!
          const ella = SRI_LANKA_HUBS[0];
          setFilters((f) => ({ ...f, anchor: { lat: ella.lat, lng: ella.lng, label: 'Ella (Island Demo)' }, radiusKm: 40, sort: 'distance' }));
          setLocationNotice('GPS detected outside Sri Lanka — anchored to Ella so you can test radius radar!');
        }
        setLocating(false);
      },
      () => {
        const ella = SRI_LANKA_HUBS[0];
        setFilters((f) => ({ ...f, anchor: { lat: ella.lat, lng: ella.lng, label: 'Ella' }, radiusKm: 40 }));
        setLocationNotice('GPS permission skipped — anchored to Ella. Pick any town in Filters.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleToggleSave = async (propertyId: string) => {
    if (!user) {
      setOpenStaySlug(null);
      setTab('account');
      return;
    }
    const next = new Set(savedIds);
    if (next.has(propertyId)) {
      next.delete(propertyId);
      setSavedIds(next);
      await api.unsaveProperty(propertyId).catch(() => {});
    } else {
      next.add(propertyId);
      setSavedIds(next);
      await api.saveProperty(propertyId).catch(() => {});
    }
    const savedRes = await api.getSaved().catch(() => null);
    if (savedRes) setSavedItems(savedRes.items);
  };

  const activeFilterCount =
    (filters.anchor ? 1 : 0) +
    (filters.minPriceLkr > 3000 || filters.maxPriceLkr < 30000 ? 1 : 0) +
    filters.amenities.length +
    (filters.stayType !== 'all' ? 1 : 0) +
    (filters.sltdaOnly ? 1 : 0);

  const selectedStayObj = openStaySlug ? items.find((i) => i.slug === openStaySlug) : null;

  const navItems: { id: AppTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'explore', label: 'Explore', icon: <Compass className="w-5 h-5" /> },
    { id: 'saved', label: 'Saved', icon: <Heart className="w-5 h-5" />, badge: savedItems.length || undefined },
    { id: 'trips', label: 'Trips', icon: <Calendar className="w-5 h-5" />, badge: myBookings.length || undefined },
    { id: 'host', label: 'Host', icon: <Home className="w-5 h-5" /> },
    ...(user?.role === 'admin' ? [{ id: 'admin' as AppTab, label: 'Admin', icon: <Shield className="w-5 h-5" /> }] : []),
    {
      id: 'account',
      label: user ? user.fullName.split(' ')[0] : 'Sign In',
      icon: user?.avatarUrl ? (
        <img src={user.avatarUrl} alt="" className="w-5 h-5 rounded-full object-cover border border-[#E06B3E]" />
      ) : (
        <UserIcon className="w-5 h-5" />
      ),
    },
  ];

  const shortDates = `${filters.checkIn.slice(5)} → ${filters.checkOut.slice(5)}`;

  if (authLoading) {
    return (
      <div className="h-[100dvh] w-full flex flex-col items-center justify-center gap-4 bg-[#110E0C] text-[#F6EFE6]">
        <BrandMark size={52} showWordmark />
        <div className="w-8 h-8 rounded-full border-2 border-[#E06B3E] border-t-transparent animate-spin" />
        <p className="text-sm text-[#C4B7A9]">Opening Midula…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onAuthSuccess={async (u) => {
          setUser(u);
          applyUserPreferences(u);
          await loadUserContext();
          setTab('explore');
        }}
      />
    );
  }

  return (
    <div className="h-[100dvh] w-full max-w-full flex flex-col lg:flex-row overflow-hidden bg-[#110E0C] text-[#F6EFE6]">
      {/* DESKTOP COMPACT LEFT RAIL */}
      <aside className="hidden lg:flex flex-col items-center justify-between w-[86px] shrink-0 border-r border-[#362C26] bg-[#161210] py-4 px-2">
        <button
          type="button"
          onClick={() => {
            setOpenStaySlug(null);
            setTab('explore');
          }}
          aria-label="Midula Home"
          className="hover:opacity-90 transition"
        >
          <BrandMark size={44} showWordmark={false} />
        </button>

        <nav className="flex flex-col gap-2 w-full" aria-label="Primary navigation">
          {navItems.map((n) => {
            const active = !openStaySlug && tab === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setOpenStaySlug(null);
                  setTab(n.id);
                }}
                className={`relative flex flex-col items-center justify-center py-3 px-1.5 rounded-2xl text-xs font-semibold gap-1 transition ${
                  active ? 'bg-[#261F1B] text-[#E06B3E]' : 'text-[#C4B7A9] hover:text-[#F6EFE6] hover:bg-[#1B1613]'
                }`}
              >
                {n.icon}
                <span className="truncate max-w-full">{n.label}</span>
                {n.badge ? (
                  <span className="absolute top-1.5 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E06B3E] text-[#110E0C] text-[11px] font-bold flex items-center justify-center tabular">
                    {n.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col gap-2 w-full">
          <button
            type="button"
            onClick={handleToggleCurrency}
            className="w-full py-2 rounded-xl bg-[#1B1613] border border-[#362C26] text-xs font-bold text-[#E6A94C]"
          >
            {currency}
          </button>
          <button
            type="button"
            onClick={handleToggleUnit}
            className="w-full py-2 rounded-xl bg-[#1B1613] border border-[#362C26] text-xs font-semibold text-[#C4B7A9]"
          >
            {unit}
          </button>
        </div>
      </aside>

      {/* MAIN STAGE */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {/* TOP HEADER */}
        <header className="shrink-0 px-3.5 py-2.5 border-b border-[#362C26] bg-[#161210] flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              setOpenStaySlug(null);
              setTab('explore');
            }}
            className="lg:hidden shrink-0"
          >
            <BrandMark size={34} showWordmark />
          </button>

          <div className="hidden lg:flex items-center gap-3">
            <span className="font-display text-2xl font-semibold text-[#F6EFE6]">Midula</span>
            <span className="text-sm text-[#C4B7A9]">Sri Lankan Homestays · 0% OTA Commission</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setRefineOpen(true)}
              className="px-3 py-2 min-h-[38px] rounded-full bg-[#1B1613] border border-[#362C26] hover:border-[#E6A94C] text-xs sm:text-sm font-semibold text-[#F6EFE6] tabular inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Calendar className="w-4 h-4 text-[#E6A94C] shrink-0" />
              <span>{shortDates}</span>
              <span className="text-[#C4B7A9]">· {filters.guests}g</span>
            </button>
            <button
              type="button"
              onClick={handleToggleCurrency}
              className="lg:hidden px-2.5 py-2 min-h-[38px] rounded-full bg-[#1B1613] border border-[#362C26] text-xs font-bold text-[#E6A94C] whitespace-nowrap shrink-0"
            >
              {currency}
            </button>
            <button
              type="button"
              onClick={handleToggleUnit}
              className="lg:hidden px-2.5 py-2 min-h-[38px] rounded-full bg-[#1B1613] border border-[#362C26] text-xs font-semibold text-[#C4B7A9] whitespace-nowrap shrink-0"
            >
              {unit}
            </button>
          </div>
        </header>

        {/* ACTIVE ROUTE VIEW */}
        {openStaySlug ? (
          <StayInspector
            slug={openStaySlug}
            initialCheckIn={filters.checkIn}
            initialCheckOut={filters.checkOut}
            initialGuests={filters.guests}
            currency={currency}
            unit={unit}
            distanceKm={selectedStayObj?.distanceKm}
            user={user}
            isSaved={selectedStayObj ? savedIds.has(selectedStayObj.id) : false}
            onToggleSave={handleToggleSave}
            onBack={() => setOpenStaySlug(null)}
            onRequireAuth={() => {
              setOpenStaySlug(null);
              setTab('account');
            }}
            onBookingCreated={(bk) => {
              setMyBookings((prev) => [bk, ...prev]);
              runSearch();
            }}
          />
        ) : tab === 'explore' ? (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* SEARCH + RESULTS PANEL */}
            <div className="lg:w-[46%] xl:w-[44%] flex flex-col min-h-0 lg:border-r border-[#362C26] overflow-hidden shrink-0 lg:shrink">
              {/* Semantic Search Command Bar */}
              <div className="px-3.5 pt-3 pb-2.5 space-y-2.5 shrink-0 bg-[#110E0C] relative z-20">
                <div className="relative">
                  <div className="flex items-center gap-2 rounded-2xl px-3.5 py-2.5 bg-[#1B1613] border border-[#4F4037] focus-within:border-[#E06B3E] transition">
                    <Search className="w-5 h-5 text-[#E06B3E] shrink-0" />
                    <input
                      type="text"
                      value={query}
                      onFocus={() => setShowSuggest(true)}
                      onBlur={() => setTimeout(() => setShowSuggest(false), 180)}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Ask: misty tea hills with rice & curry under $25…"
                      aria-label="Semantic homestay search"
                      className="flex-1 bg-transparent text-base text-[#F6EFE6] placeholder-[#968779] outline-none min-w-0"
                    />
                    {query && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setQuery('')}
                        className="p-1.5 text-[#C4B7A9] hover:text-[#F6EFE6]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setRefineOpen(true)}
                      className="relative inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#261F1B] border border-[#4F4037] hover:border-[#E6A94C] text-sm font-semibold text-[#F6EFE6] shrink-0"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-[#E6A94C]" />
                      <span className="hidden sm:inline">Filters</span>
                      {activeFilterCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#E06B3E] text-[#110E0C] text-xs font-bold tabular">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Instant Autocomplete Suggestions Dropdown */}
                  {showSuggest && suggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl bg-[#1B1613] border border-[#4F4037] shadow-2xl overflow-hidden z-40">
                      {suggestions.map((sg, i) => (
                        <button
                          key={i}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setShowSuggest(false);
                            if (sg.kind === 'property' && sg.slug) {
                              setOpenStaySlug(sg.slug);
                            } else if (sg.kind === 'hub' && sg.lat && sg.lng) {
                              setQuery('');
                              setFilters((f) => ({
                                ...f,
                                anchor: { lat: sg.lat!, lng: sg.lng!, label: sg.label },
                                radiusKm: 35,
                              }));
                            } else {
                              setQuery(sg.query);
                            }
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-[#261F1B] border-b border-[#362C26]/60 last:border-b-0 flex items-center gap-3"
                        >
                          {sg.kind === 'hub' ? (
                            <MapPin className="w-5 h-5 text-[#4EA674] shrink-0" />
                          ) : sg.kind === 'vibe' ? (
                            <Sparkles className="w-5 h-5 text-[#E6A94C] shrink-0" />
                          ) : (
                            <Home className="w-5 h-5 text-[#E06B3E] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#F6EFE6] truncate">{sg.label}</div>
                            <div className="text-xs text-[#C4B7A9] truncate">{sg.sublabel}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Action & Vibe Strip */}
                <div className="flex items-center gap-2 overflow-x-auto lg:flex-wrap no-scrollbar">
                  <button
                    type="button"
                    onClick={handleLocateMe}
                    disabled={locating}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-sm font-semibold whitespace-nowrap border transition shrink-0 ${
                      filters.anchor
                        ? 'bg-[#4EA674] border-[#4EA674] text-[#110E0C]'
                        : 'bg-[#1B1613] border-[#4EA674]/50 text-[#4EA674]'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                    {locating
                      ? 'Locating…'
                      : filters.anchor
                      ? `${filters.anchor.label} · ${formatDistance(filters.radiusKm || 30, unit)}`
                      : 'Near Me'}
                  </button>

                  {filters.anchor && (
                    <button
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, anchor: null, radiusKm: null }))}
                      className="px-3 py-2 min-h-[40px] rounded-full text-sm bg-[#261F1B] border border-[#362C26] text-[#C4B7A9] whitespace-nowrap shrink-0"
                    >
                      All Island ✕
                    </button>
                  )}

                  {QUICK_VIBES.map((v) => {
                    const active = query.toLowerCase() === v.q;
                    return (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => setQuery(active ? '' : v.q)}
                        className={`px-3.5 py-2 min-h-[40px] rounded-full text-sm whitespace-nowrap border transition shrink-0 ${
                          active
                            ? 'bg-[#E06B3E] border-[#E06B3E] text-[#110E0C] font-bold'
                            : 'bg-[#1B1613] border-[#362C26] text-[#F6EFE6] hover:border-[#52433A]'
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>

                {/* Live Parsed Semantic Intent & Status Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#F6EFE6] tabular">
                      {loadingSearch ? 'Searching…' : `${items.length} homestay${items.length === 1 ? '' : 's'}`}
                    </span>
                    {usedVectorAi && (
                      <span className="px-2 py-0.5 rounded bg-[#E6A94C]/15 text-[#E6A94C] text-xs font-semibold">
                        ✦ AI Semantic
                      </span>
                    )}
                    {parsedChips.map((chip) => (
                      <span key={chip} className="px-2.5 py-0.5 rounded-full bg-[#261F1B] text-[#E6A94C] text-xs border border-[#4A3B2E]">
                        {chip}
                      </span>
                    ))}
                    {latencyMs !== null && <span className="text-xs text-[#968779] tabular hidden sm:inline">{latencyMs} ms</span>}
                  </div>

                  {/* Mobile Map vs List Toggle */}
                  <div className="flex lg:hidden items-center bg-[#1B1613] border border-[#362C26] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setMobileView('map')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold ${
                        mobileView === 'map' ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9]'
                      }`}
                    >
                      <MapIcon className="w-4 h-4" /> Map
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileView('list')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold ${
                        mobileView === 'list' ? 'bg-[#E06B3E] text-[#110E0C]' : 'text-[#C4B7A9]'
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4" /> List
                    </button>
                  </div>
                </div>

                {locationNotice && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#4EA674]/12 border border-[#4EA674]/35 text-xs sm:text-sm text-[#4EA674]">
                    <span>{locationNotice}</span>
                    <button type="button" onClick={() => setLocationNotice(null)} aria-label="Dismiss notice">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* DESKTOP RESULTS GRID (and MOBILE LIST MODE) */}
              <div
                className={`${
                  mobileView === 'list' ? 'flex-1 min-h-0' : 'hidden lg:block lg:flex-1 lg:min-h-0'
                } overflow-y-auto px-3.5 pb-4 pt-1`}
              >
                {items.length === 0 && !loadingSearch ? (
                  <div className="rounded-2xl bg-[#1B1613] border border-[#362C26] p-6 text-center space-y-2.5 mt-2">
                    <p className="font-display text-lg text-[#F6EFE6]">No stays match this exact filter</p>
                    <p className="text-xs text-[#968779]">Expand your km radius or reset filters to explore all of Sri Lanka.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setFilters(makeInitialFilters());
                      }}
                      className="px-4 py-2 rounded-xl bg-[#E06B3E] text-[#110E0C] text-xs font-bold"
                    >
                      Show All Sri Lanka Homestays
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {items.map((p) => {
                      const highlighted = p.id === selectedPinId;
                      const saved = savedIds.has(p.id);
                      return (
                        <article
                          key={p.id}
                          onMouseEnter={() => setSelectedPinId(p.id)}
                          onClick={() => setOpenStaySlug(p.slug)}
                          className={`group rounded-2xl overflow-hidden border cursor-pointer transition flex flex-col bg-[#1B1613] ${
                            highlighted ? 'border-[#E06B3E]' : 'border-[#362C26] hover:border-[#52433A]'
                          }`}
                        >
                          <div className="relative h-36 bg-[#261F1B] overflow-hidden">
                            <img
                              src={p.coverPhoto}
                              alt={p.title}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#110E0C]/80 via-transparent to-transparent" />
                            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#110E0C]/80 text-[#F6EFE6]">
                                {p.town}
                                {typeof p.distanceKm === 'number' ? ` · ${formatDistance(p.distanceKm, unit)}` : ''}
                              </span>
                              <button
                                type="button"
                                aria-label="Save homestay"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleSave(p.id);
                                }}
                                className={`w-8 h-8 rounded-full flex items-center justify-center border ${
                                  saved ? 'bg-[#E06B3E] border-[#E06B3E] text-[#110E0C]' : 'bg-[#110E0C]/75 border-[#4F4037] text-[#F6EFE6]'
                                }`}
                              >
                                <Heart className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
                              </button>
                            </div>
                            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
                              {p.matchReasons && p.matchReasons[0] ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#110E0C]/85 text-[#E6A94C] border border-[#4A3B2E]">
                                  ✦ {p.matchReasons[0]}
                                </span>
                              ) : (
                                <span />
                              )}
                              {p.sltdaVerified && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#4EA674] text-[#110E0C]">
                                  <ShieldCheck className="w-3 h-3" /> SLTDA
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                            <div>
                              <h3 className="font-display text-lg font-semibold text-[#F6EFE6] leading-snug truncate">
                                {p.title}
                              </h3>
                              <p className="text-sm text-[#C4B7A9] truncate mt-0.5">{p.addressHint}</p>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span className="inline-flex items-center gap-1 text-sm font-bold tabular text-[#E6A94C]">
                                <Star className="w-4 h-4 fill-current" />
                                {p.ratingAvg > 0 ? p.ratingAvg.toFixed(2) : 'New'}
                                <span className="text-[#968779] font-normal">({p.reviewCount})</span>
                              </span>
                              <span className="text-base font-bold tabular text-[#E06B3E]">
                                {formatMoney(p.priceLkr, currency)}
                                <span className="text-xs font-normal text-[#C4B7A9]">/nt</span>
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* LIVE INTERACTIVE MAPLIBRE MAP + MOBILE SWIPEABLE STAY DECK */}
            <div
              className={`${
                mobileView === 'map' ? 'flex-1 min-h-0 flex flex-col' : 'hidden lg:flex lg:flex-1'
              } relative overflow-hidden`}
            >
              <div className="flex-1 min-h-0 relative">
                <CeylonMap
                  properties={items}
                  selectedId={selectedPinId}
                  currency={currency}
                  anchor={filters.anchor}
                  radiusKm={filters.radiusKm}
                  onSelectProperty={(p) => {
                    setSelectedPinId(p.id);
                    if (window.innerWidth >= 1024) {
                      setOpenStaySlug(p.slug);
                    }
                  }}
                />

                {/* Floating Radius Quick-Selector on Map when anchored */}
                {filters.anchor && (
                  <div className="absolute top-3 left-3 z-10 flex items-center gap-1 p-1 rounded-full bg-[#110E0C]/88 border border-[#362C26] backdrop-blur-sm">
                    {[10, 25, 50, 120].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setFilters((f) => ({ ...f, radiusKm: r }))}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold tabular transition ${
                          filters.radiusKm === r ? 'bg-[#E6A94C] text-[#110E0C]' : 'text-[#C4B7A9] hover:text-[#F6EFE6]'
                        }`}
                      >
                        {unit === 'mi' ? `${Math.round(r * 0.62)}mi` : `${r}km`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* MOBILE THUMB-ZONE SWIPEABLE STAY DECK */}
              <div className="lg:hidden shrink-0 px-3 py-2.5 bg-[#110E0C] border-t border-[#362C26]">
                {items.length === 0 ? (
                  <div className="flex items-center justify-between text-sm py-2">
                    <span className="text-[#C4B7A9]">No stays in this radius.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setFilters(makeInitialFilters());
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#E06B3E] text-[#110E0C] font-bold"
                    >
                      Show All Sri Lanka
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x">
                    {items.map((p) => {
                      const active = p.id === selectedPinId;
                      return (
                        <article
                          key={p.id}
                          onClick={() => setOpenStaySlug(p.slug)}
                          className={`snap-start w-[305px] shrink-0 rounded-2xl border p-2.5 flex gap-3 items-center cursor-pointer transition bg-[#1B1613] ${
                            active ? 'border-[#E06B3E]' : 'border-[#362C26]'
                          }`}
                        >
                          <img
                            src={p.coverPhoto}
                            alt={p.title}
                            className="w-24 h-24 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center justify-between gap-1 text-xs">
                              <span className="text-[#C4B7A9] truncate">
                                {p.town}
                                {typeof p.distanceKm === 'number' ? ` · ${formatDistance(p.distanceKm, unit)}` : ''}
                              </span>
                              <span className="font-bold tabular text-[#E6A94C] shrink-0">
                                ★ {p.ratingAvg > 0 ? p.ratingAvg.toFixed(1) : 'New'}
                              </span>
                            </div>
                            <h3 className="font-display text-base font-semibold text-[#F6EFE6] truncate">
                              {p.title}
                            </h3>
                            <div className="flex items-center justify-between pt-0.5">
                              <span className="text-xs px-2 py-0.5 rounded-full bg-[#261F1B] text-[#E6A94C] truncate max-w-[120px]">
                                ✦ {p.matchReasons?.[0] || `${p.roomsCount} rooms`}
                              </span>
                              <span className="text-sm font-bold tabular text-[#E06B3E]">
                                {formatMoney(p.priceLkr, currency)}
                                <span className="text-[#C4B7A9] text-xs font-normal">/nt</span>
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : tab === 'host' ? (
          <HostStudio
            user={user}
            currency={currency}
            onRequireHostAuth={() => setTab('account')}
            onListingPublished={runSearch}
          />
        ) : tab === 'admin' ? (
          <AdminConsole user={user} currency={currency} onDataChanged={runSearch} />
        ) : (
          <AccountTripsView
            mode={tab === 'saved' ? 'saved' : tab === 'trips' ? 'trips' : 'account'}
            user={user}
            bookings={myBookings}
            savedItems={savedItems}
            currency={currency}
            unit={unit}
            onUserUpdated={(u) => setUser(u)}
            onAuthSuccess={async (u) => {
              setUser(u);
              applyUserPreferences(u);
              await loadUserContext();
              if (u.role === 'admin') setTab('admin');
              else setTab('explore');
            }}
            onLogout={async () => {
              await api.logout();
              setUser(null);
              setSavedIds(new Set());
              setSavedItems([]);
              setMyBookings([]);
              setOpenStaySlug(null);
              setTab('explore');
            }}
            onOpenStay={(slug) => setOpenStaySlug(slug)}
            onOpenHost={() => setTab('host')}
            onRefreshBookings={loadUserContext}
          />
        )}

        {/* MOBILE PERSISTENT BOTTOM NAVIGATION */}
        <nav
          className="lg:hidden shrink-0 border-t border-[#362C26] bg-[#161210] px-1 pt-1.5 safe-pb grid"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
          aria-label="Mobile navigation"
        >
          {navItems.map((n) => {
            const active = !openStaySlug && tab === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setOpenStaySlug(null);
                  setTab(n.id);
                }}
                className={`relative flex flex-col items-center justify-center min-h-[54px] py-1.5 rounded-xl text-xs font-semibold gap-1 transition ${
                  active ? 'text-[#E06B3E]' : 'text-[#C4B7A9]'
                }`}
              >
                {n.icon}
                <span className="truncate max-w-full px-0.5">{n.label}</span>
                {n.badge ? (
                  <span className="absolute top-1 right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E06B3E] text-[#110E0C] text-[10px] font-bold flex items-center justify-center tabular">
                    {n.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* REFINE MODAL */}
      <SearchRefineModal
        open={refineOpen}
        onClose={() => setRefineOpen(false)}
        filters={filters}
        onChange={setFilters}
        onReset={() => {
          setQuery('');
          setFilters(makeInitialFilters());
        }}
        onLocateMe={handleLocateMe}
        locating={locating}
        histogram={histogram}
        totalMatched={items.length}
        currency={currency}
        unit={unit}
      />
    </div>
  );
}
