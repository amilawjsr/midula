import { hashPassword, type WorkerEnv } from './auth';
import { buildPropertySemanticText, hydrateProperties } from './search';
import type { StayType } from '../shared/types';

const U = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1080&q=80`;

interface SeedStay {
  id: string;
  slug: string;
  title: string;
  stayType: StayType;
  town: string;
  district: string;
  addressHint: string;
  lat: number;
  lng: number;
  description: string;
  breakfastIncluded: boolean;
  dinnerPriceLkr: number | null;
  pickupPriceLkr: number | null;
  amenities: string[];
  whatsapp: string;
  sltda: string | null;
  sltdaVerified: boolean;
  status: 'approved' | 'pending';
  featured: boolean;
  photos: { url: string; caption: string }[];
  rooms: { name: string; bedConfig: string; maxGuests: number; priceLkr: number; unitsTotal: number; amenities: string[] }[];
  reviews: { guestName: string; warmth: number; clean: number; value: number; loc: number; food: number; comment: string; tags: string[] }[];
}

const SEED_STAYS: SeedStay[] = [
  {
    id: 'stay-ella-1',
    slug: 'nine-arch-mist-verandah',
    title: 'Nine Arch Mist Verandah',
    stayType: 'hill_bungalow',
    town: 'Ella',
    district: 'Badulla',
    addressHint: '650m trail walk to Nine Arch Bridge',
    lat: 6.8768,
    lng: 81.0608,
    description: 'Perched above emerald tea terraces where highland clouds drift straight across the teak verandah. Kamala Auntie serves steaming string hoppers, coconut sambol, and fragrant clay-pot dhal every morning.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1600,
    pickupPriceLkr: 900,
    amenities: ['rice_and_curry', 'breakfast', 'tea_view', 'hot_water', 'fast_wifi', 'quiet_garden', 'tuktuk_pickup'],
    whatsapp: '+94774128890',
    sltda: 'SLTDA/HS/2025/0412',
    sltdaVerified: true,
    status: 'approved',
    featured: true,
    photos: [
      { url: U('photo-1586611292717-f828b167408c'), caption: 'Morning mist over the tea verandah' },
      { url: U('photo-1505693416388-ac5ce068fe85'), caption: 'Warm teak double bedroom' },
      { url: U('photo-1506744038136-46273834b3fb'), caption: 'Hill country trail 5 minutes away' },
    ],
    rooms: [
      { name: 'Tea Valley Verandah Double', bedConfig: '1 Queen Bed · Private Balcony', maxGuests: 2, priceLkr: 7200, unitsTotal: 2, amenities: ['Tea View', 'Hot Water', 'Mosquito Net'] },
      { name: 'Mist Ridge Family Suite', bedConfig: '1 Queen + 2 Twin Beds', maxGuests: 4, priceLkr: 10800, unitsTotal: 1, amenities: ['Mountain Deck', 'Hot Water', 'Work Desk'] },
    ],
    reviews: [
      { guestName: 'Elena M. (Germany)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Watching the blue Ella train glide through the mist while drinking fresh estate tea was pure magic. Best rice & curry of our trip!', tags: ['Unforgettable Breakfast', 'Amazing Rice & Curry', 'Warmest Family'] },
      { guestName: 'Liam K. (UK)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Spotless room, genuinely warm family, and half the price of nearby hotels.', tags: ['Spotless Rooms', 'Incredible Value'] },
    ],
  },
  {
    id: 'stay-ella-2',
    slug: 'ravana-spice-courtyard',
    title: 'Ravana Spice Courtyard',
    stayType: 'garden_cottage',
    town: 'Ella',
    district: 'Badulla',
    addressHint: '8 min tuk-tuk from Ella Railway Station',
    lat: 6.8542,
    lng: 81.0451,
    description: 'A quiet cinnamon-and-pepper garden home tucked away from main road noise. Sway in a woven verandah hammock listening to highland birds and enjoy organic home-grown curry dinners.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1400,
    pickupPriceLkr: 800,
    amenities: ['rice_and_curry', 'breakfast', 'tea_view', 'quiet_garden', 'hot_water', 'free_parking'],
    whatsapp: '+94718823410',
    sltda: null,
    sltdaVerified: false,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1566073771259-6a8506099945'), caption: 'Garden courtyard surrounded by spice trees' },
      { url: U('photo-1590490360182-c33d57733427'), caption: 'Cozy timber guest room' },
      { url: U('photo-1588416936097-41850ab3d86d'), caption: 'Lush green hills outside Ella' },
    ],
    rooms: [
      { name: 'Cinnamon Garden Room', bedConfig: '1 Queen Bed · Garden Porch', maxGuests: 2, priceLkr: 5400, unitsTotal: 2, amenities: ['Garden View', 'Hot Water', 'Hammock'] },
      { name: 'Pepper Tree Triple', bedConfig: '1 Queen + 1 Single Bed', maxGuests: 3, priceLkr: 6900, unitsTotal: 1, amenities: ['Hot Water', 'Private Bath'] },
    ],
    reviews: [
      { guestName: 'Sora T. (Japan)', warmth: 5, clean: 5, value: 5, loc: 4, food: 5, comment: 'So peaceful at night! Nimal showed us cinnamon peeling right in the backyard.', tags: ['Peaceful Sleep', 'Warmest Family'] },
    ],
  },
  {
    id: 'stay-mirissa-1',
    slug: 'coconut-hill-surf-nook',
    title: 'Coconut Hill Surf Nook',
    stayType: 'beach_cabin',
    town: 'Mirissa',
    district: 'Matara',
    addressHint: '350m barefoot walk to Mirissa surf point & Coconut Tree Hill',
    lat: 5.9445,
    lng: 80.4682,
    description: 'Breezy coastal family home built for early-morning surfers and sun seekers. Outdoor rinse shower for boards, king coconuts straight from the yard, and fast Wi-Fi for remote calls.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1800,
    pickupPriceLkr: 1200,
    amenities: ['beach_walk', 'breakfast', 'fast_wifi', 'ac', 'free_parking', 'rice_and_curry'],
    whatsapp: '+94765519021',
    sltda: 'SLTDA/HS/2025/0918',
    sltdaVerified: true,
    status: 'approved',
    featured: true,
    photos: [
      { url: U('photo-1520250497591-112f2f40a3f4'), caption: 'Shaded tropical palm terrace' },
      { url: U('photo-1507525428034-b723cf961d3e'), caption: 'Mirissa beach 5 minutes on foot' },
      { url: U('photo-1611892440504-42a792e24d32'), caption: 'Cool coastal bedroom with A/C' },
    ],
    rooms: [
      { name: 'Surfer Breeze Fan Room', bedConfig: '1 Queen Bed · Board Rack', maxGuests: 2, priceLkr: 5200, unitsTotal: 2, amenities: ['Surf Rack', 'Fast Wi-Fi', 'Terrace'] },
      { name: 'Palm Shade A/C Double', bedConfig: '1 King Bed · En-suite', maxGuests: 2, priceLkr: 7400, unitsTotal: 2, amenities: ['A/C', 'Hot Water', 'Work Desk'] },
    ],
    reviews: [
      { guestName: 'Lucas B. (Australia)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Walked to the surf break in 4 minutes every dawn. Roshan arranged our scooter in 10 minutes flat.', tags: ['Incredible Value', 'Great Wi-Fi'] },
    ],
  },
  {
    id: 'stay-mirissa-2',
    slug: 'bandaramulla-reef-verandah',
    title: 'Bandaramulla Reef Verandah',
    stayType: 'beach_cabin',
    town: 'Mirissa',
    district: 'Matara',
    addressHint: 'Quiet palm lane 400m from Secret Beach',
    lat: 5.9518,
    lng: 80.4535,
    description: 'Designed for slow travelers and remote workers seeking fiber internet (100 Mbps), ergonomic teak desks, and family-cooked grilled reef fish under the stars.',
    breakfastIncluded: true,
    dinnerPriceLkr: 2100,
    pickupPriceLkr: 1500,
    amenities: ['beach_walk', 'fast_wifi', 'ac', 'hot_water', 'quiet_garden', 'breakfast', 'rice_and_curry'],
    whatsapp: '+94779014432',
    sltda: 'SLTDA/HS/2026/0119',
    sltdaVerified: true,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1571896349842-33c89424de2d'), caption: 'Sunlit verandah surrounded by coconut palms' },
      { url: U('photo-1582719478250-c89cae4dc85b'), caption: 'Bright remote-work ready suite' },
      { url: U('photo-1540541338287-41700207dee6'), caption: 'Evening ocean breeze' },
    ],
    rooms: [
      { name: 'Fiber Desk Ocean-Breeze Room', bedConfig: '1 King Bed · Ergonomic Desk', maxGuests: 2, priceLkr: 9400, unitsTotal: 2, amenities: ['100 Mbps Wi-Fi', 'A/C', 'Hot Water'] },
      { name: 'Verandah Garden Family Room', bedConfig: '1 King + 1 Single Bed', maxGuests: 3, priceLkr: 11900, unitsTotal: 1, amenities: ['100 Mbps Wi-Fi', 'A/C', 'Private Patio'] },
    ],
    reviews: [
      { guestName: 'Maya R. (Netherlands)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Ran Zoom calls all week without a single hiccup, then swam at Secret Beach at 5 PM. Perfection.', tags: ['Great Wi-Fi', 'Spotless Rooms'] },
    ],
  },
  {
    id: 'stay-galle-1',
    slug: 'fort-rampart-heritage-midula',
    title: 'Fort Rampart Heritage Midula',
    stayType: 'heritage_courtyard',
    town: 'Galle',
    district: 'Galle',
    addressHint: 'Inside UNESCO Galle Fort · 300m to Lighthouse Ramparts',
    lat: 6.0267,
    lng: 80.217,
    description: 'A restored 1880s Sri Lankan courtyard home built around an open-sky frangipani meda midula. High lime-washed ceilings, antique jackwood doors, and spiced Ceylon iced tea on arrival.',
    breakfastIncluded: true,
    dinnerPriceLkr: 2400,
    pickupPriceLkr: 1500,
    amenities: ['heritage_home', 'quiet_garden', 'ac', 'fast_wifi', 'hot_water', 'breakfast', 'beach_walk'],
    whatsapp: '+94773321198',
    sltda: 'SLTDA/HS/2024/0087',
    sltdaVerified: true,
    status: 'approved',
    featured: true,
    photos: [
      { url: U('photo-1600585154340-be6161a56a0c'), caption: 'Inner heritage courtyard bathed in twilight' },
      { url: U('photo-1578683010236-d716f9a3f461'), caption: 'Antique four-poster teak bedroom' },
      { url: U('photo-1542314831-068cd1dbfeeb'), caption: 'Architectural colonnade & lounge' },
    ],
    rooms: [
      { name: 'Frangipani Courtyard Double', bedConfig: '1 Four-Poster Queen · Courtyard Access', maxGuests: 2, priceLkr: 13200, unitsTotal: 2, amenities: ['A/C', 'Hot Water', 'Courtyard View'] },
      { name: 'Rampart Loft Family Suite', bedConfig: '1 King + 2 Singles', maxGuests: 4, priceLkr: 18500, unitsTotal: 1, amenities: ['A/C', 'Fast Wi-Fi', 'Private Verandah'] },
    ],
    reviews: [
      { guestName: 'Claire D. (France)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Staying inside an actual Galle Fort family courtyard instead of a pricey boutique hotel made our trip unforgettable.', tags: ['Warmest Family', 'Spotless Rooms', 'Unforgettable Breakfast'] },
    ],
  },
  {
    id: 'stay-galle-2',
    slug: 'thalpe-palm-family-house',
    title: 'Thalpe Palm Family House',
    stayType: 'family_room',
    town: 'Unawatuna',
    district: 'Galle',
    addressHint: '500m to Thalpe rock-pool beach · 12 min to Galle Fort',
    lat: 5.9985,
    lng: 80.2812,
    description: 'Warm coastal family house shaded by mature mango and coconut trees. Famous among repeat travelers for authentic southern fish ambul thiyal and fresh pol sambol.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1700,
    pickupPriceLkr: 1200,
    amenities: ['beach_walk', 'rice_and_curry', 'breakfast', 'ac', 'family_friendly', 'free_parking', 'quiet_garden'],
    whatsapp: '+94714492018',
    sltda: null,
    sltdaVerified: false,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1600596542815-ffad4c1539a9'), caption: 'Quiet mango-shaded family residence' },
      { url: U('photo-1560448204-e02f11c3d0e2'), caption: 'Spacious family guest room' },
    ],
    rooms: [
      { name: 'Mango Shade Double', bedConfig: '1 Queen Bed', maxGuests: 2, priceLkr: 6800, unitsTotal: 2, amenities: ['A/C', 'Garden View', 'Breakfast'] },
      { name: 'Southern Family Suite', bedConfig: '2 Queen Beds', maxGuests: 4, priceLkr: 9900, unitsTotal: 1, amenities: ['A/C', 'Kids Friendly', 'Private Verandah'] },
    ],
    reviews: [
      { guestName: 'David & Hannah (Canada)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Our kids loved playing in the garden while we learned how to cook southern fish curry!', tags: ['Amazing Rice & Curry', 'Warmest Family'] },
    ],
  },
  {
    id: 'stay-kandy-1',
    slug: 'hanthana-ridge-tea-home',
    title: 'Hanthana Ridge Tea Home',
    stayType: 'family_room',
    town: 'Kandy',
    district: 'Kandy',
    addressHint: 'Hanthana mountain slope · 10 min tuk-tuk to Temple of the Tooth',
    lat: 7.267,
    lng: 80.625,
    description: 'Cool hill-country breeze overlooking the Hanthana peaks and Kandy Lake valley. Bandara Family welcomes guests with hot Ceylon tea, legendary jackfruit curry, and quiet starlit evenings.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1500,
    pickupPriceLkr: 900,
    amenities: ['tea_view', 'rice_and_curry', 'breakfast', 'hot_water', 'fast_wifi', 'family_friendly', 'tuktuk_pickup'],
    whatsapp: '+94712247781',
    sltda: 'SLTDA/HS/2025/0304',
    sltdaVerified: true,
    status: 'approved',
    featured: true,
    photos: [
      { url: U('photo-1546708973-b339540b5162'), caption: 'Kandy misty mountain backdrop' },
      { url: U('photo-1618773928121-c32242e63f39'), caption: 'Warm Kandyan wood guest room' },
    ],
    rooms: [
      { name: 'Hanthana Ridge Double', bedConfig: '1 Queen Bed · Valley Window', maxGuests: 2, priceLkr: 6200, unitsTotal: 2, amenities: ['Hill View', 'Hot Water', 'Fast Wi-Fi'] },
      { name: 'Kandyan Family Verandah', bedConfig: '1 Queen + 2 Singles', maxGuests: 4, priceLkr: 9200, unitsTotal: 1, amenities: ['Private Balcony', 'Hot Water', 'Tea Kettle'] },
    ],
    reviews: [
      { guestName: 'Aisha N. (Singapore)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Escaped Kandy traffic up in the cool Hanthana hills. Mrs. Bandara packed us warm roti for the Ella train!', tags: ['Unforgettable Breakfast', 'Warmest Family', 'Peaceful Sleep'] },
    ],
  },
  {
    id: 'stay-kandy-2',
    slug: 'peradeniya-river-terrace',
    title: 'Peradeniya River Terrace',
    stayType: 'garden_cottage',
    town: 'Kandy',
    district: 'Kandy',
    addressHint: '700m to Royal Botanical Gardens, Peradeniya',
    lat: 7.2695,
    lng: 80.5955,
    description: 'Peaceful riverside garden home bordered by bamboo groves near Mahaweli River. Spacious airy rooms, fast Wi-Fi, and easy train access from Peradeniya Junction.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1600,
    pickupPriceLkr: 800,
    amenities: ['quiet_garden', 'fast_wifi', 'ac', 'hot_water', 'breakfast', 'family_friendly', 'free_parking'],
    whatsapp: '+94776630142',
    sltda: 'SLTDA/HS/2025/0512',
    sltdaVerified: true,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1564501049412-61c2a3083791'), caption: 'River breeze terrace & lush greenery' },
      { url: U('photo-1512918728675-ed5a9ecdebfd'), caption: 'Airy garden suite' },
    ],
    rooms: [
      { name: 'Bamboo Terrace Double', bedConfig: '1 King Bed', maxGuests: 2, priceLkr: 8400, unitsTotal: 2, amenities: ['A/C', 'Hot Water', 'River Breeze'] },
    ],
    reviews: [
      { guestName: 'Tomasz W. (Poland)', warmth: 5, clean: 5, value: 4, loc: 5, food: 5, comment: 'Walked to Peradeniya Gardens right after breakfast. Extremely clean and serene.', tags: ['Spotless Rooms', 'Peaceful Sleep'] },
    ],
  },
  {
    id: 'stay-sigiriya-1',
    slug: 'pidurangala-dawn-cottage',
    title: 'Pidurangala Dawn Cottage',
    stayType: 'garden_cottage',
    town: 'Sigiriya',
    district: 'Matale',
    addressHint: '1.2 km to Sigiriya Lion Rock & Pidurangala trailhead',
    lat: 7.9625,
    lng: 80.7618,
    description: 'Step outside at 5:30 AM to see Sigiriya Lion Rock glowing rose-gold above the canopy. Includes complimentary village bicycles and authentic firewood-cooked lotus root curry.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1600,
    pickupPriceLkr: 1000,
    amenities: ['rice_and_curry', 'breakfast', 'quiet_garden', 'free_parking', 'ac', 'tuktuk_pickup'],
    whatsapp: '+94763105542',
    sltda: 'SLTDA/HS/2025/0680',
    sltdaVerified: true,
    status: 'approved',
    featured: true,
    photos: [
      { url: U('photo-1552465011-b4e21bf6e79a'), caption: 'Golden morning light across Cultural Triangle' },
      { url: U('photo-1596394516093-501ba68a0ba6'), caption: 'Private garden veranda cabin' },
    ],
    rooms: [
      { name: 'Rock View Garden Cottage', bedConfig: '1 Queen Bed · Free Bicycles', maxGuests: 2, priceLkr: 6500, unitsTotal: 2, amenities: ['A/C', 'Rock View', 'Free Bicycles'] },
      { name: 'Canopy Family Chalet', bedConfig: '1 Queen + 2 Singles', maxGuests: 4, priceLkr: 9500, unitsTotal: 1, amenities: ['A/C', 'Hot Water', 'Garden Patio'] },
    ],
    reviews: [
      { guestName: 'Nadia S. (Italy)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Cycled to Pidurangala for sunrise and came back to the most generous Sri Lankan feast imaginable.', tags: ['Amazing Rice & Curry', 'Easy Tuk-Tuk Access'] },
    ],
  },
  {
    id: 'stay-sigiriya-2',
    slug: 'habarana-lotus-mud-house',
    title: 'Habarana Lotus Clay House',
    stayType: 'heritage_courtyard',
    town: 'Habarana',
    district: 'Anuradhapura',
    addressHint: '300m to village lotus tank · 20 min to Minneriya Safari',
    lat: 8.0362,
    lng: 80.7515,
    description: 'Naturally cool traditional Sri Lankan clay-and-timber home nestled beside a lotus lake. Wake to peacock calls and enjoy firewood-roasted kurakkan roti.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1400,
    pickupPriceLkr: 1200,
    amenities: ['heritage_home', 'rice_and_curry', 'breakfast', 'quiet_garden', 'free_parking'],
    whatsapp: '+94717761230',
    sltda: null,
    sltdaVerified: false,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1584132967334-10e028bd69f7'), caption: 'Traditional tropical earthen architecture' },
      { url: U('photo-1505693416388-ac5ce068fe85'), caption: 'Naturally cool clay-walled bedroom' },
    ],
    rooms: [
      { name: 'Lotus Lake Clay Room', bedConfig: '1 Queen Bed', maxGuests: 2, priceLkr: 4800, unitsTotal: 2, amenities: ['Natural Cooling', 'Lake Walk', 'Breakfast'] },
    ],
    reviews: [
      { guestName: 'Ben H. (New Zealand)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Most authentic stay in Sri Lanka. Unbelievably cool inside even at midday without A/C!', tags: ['Incredible Value', 'Peaceful Sleep'] },
    ],
  },
  {
    id: 'stay-haputale-1',
    slug: 'lipton-mist-stone-cottage',
    title: 'Lipton Mist Stone Cottage',
    stayType: 'hill_bungalow',
    town: 'Haputale',
    district: 'Badulla',
    addressHint: '15 min tuk-tuk to Lipton’s Seat · Above Dambatenne Tea Factory',
    lat: 6.7675,
    lng: 80.9585,
    description: 'Cloud-level colonial stone family home at 1,500m elevation. Crisp mountain air, steaming hot showers, organic garden strawberries, and estate-plucked orange pekoe tea.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1500,
    pickupPriceLkr: 1100,
    amenities: ['tea_view', 'hot_water', 'rice_and_curry', 'breakfast', 'quiet_garden', 'tuktuk_pickup'],
    whatsapp: '+94719984120',
    sltda: 'SLTDA/HS/2025/0774',
    sltdaVerified: true,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1506744038136-46273834b3fb'), caption: 'Highland tea clouds at dawn' },
      { url: U('photo-1578683010236-d716f9a3f461'), caption: 'Warm stone cottage bedroom with thick blankets' },
    ],
    rooms: [
      { name: 'Cloud Terrace Double', bedConfig: '1 Queen Bed · Valley Panorama', maxGuests: 2, priceLkr: 7000, unitsTotal: 2, amenities: ['Hot Water', 'Tea View', 'Cozy Blankets'] },
      { name: 'Estate Hearth Family Room', bedConfig: '1 Queen + 1 Bunk Bed', maxGuests: 4, priceLkr: 9800, unitsTotal: 1, amenities: ['Hot Water', 'Garden Access'] },
    ],
    reviews: [
      { guestName: 'Klara P. (Austria)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Pradeep drove us up to Lipton’s Seat at 5:45 AM before any crowds arrived. Best view in Ceylon.', tags: ['Warmest Family', 'Easy Tuk-Tuk Access'] },
    ],
  },
  {
    id: 'stay-nuwara-1',
    slug: 'gregory-cedar-hearth-home',
    title: 'Gregory Cedar Hearth Home',
    stayType: 'hill_bungalow',
    town: 'Nuwara Eliya',
    district: 'Nuwara Eliya',
    addressHint: '600m stroll to Gregory Lake · Quiet rose garden lane',
    lat: 6.9565,
    lng: 80.7832,
    description: 'Warm cedar-panelled hill home with steaming hot water, electric heaters on chilly 12°C nights, and fresh strawberry jam made from the backyard patch.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1700,
    pickupPriceLkr: 900,
    amenities: ['tea_view', 'hot_water', 'fast_wifi', 'breakfast', 'family_friendly', 'free_parking'],
    whatsapp: '+94775521094',
    sltda: 'SLTDA/HS/2025/0802',
    sltdaVerified: true,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1586611292717-f828b167408c'), caption: 'Cedar bungalow & rose garden' },
      { url: U('photo-1590490360182-c33d57733427'), caption: 'Warm wood-lined mountain bedroom' },
    ],
    rooms: [
      { name: 'Rose Garden Heated Double', bedConfig: '1 Queen Bed · Room Heater', maxGuests: 2, priceLkr: 8600, unitsTotal: 2, amenities: ['Hot Water', 'Heater', 'Fast Wi-Fi'] },
    ],
    reviews: [
      { guestName: 'Rohan M. (India)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Having real hot showers and a cozy cedar room in Nuwara Eliya cold weather was heaven.', tags: ['Spotless Rooms', 'Unforgettable Breakfast'] },
    ],
  },
  {
    id: 'stay-jaffna-1',
    slug: 'nallur-palmyrah-courtyard',
    title: 'Nallur Palmyrah Courtyard',
    stayType: 'heritage_courtyard',
    town: 'Jaffna',
    district: 'Jaffna',
    addressHint: '450m walk to Nallur Kandaswamy Kovil',
    lat: 9.6746,
    lng: 80.0294,
    description: 'Traditional red-oxide northern courtyard home hosted by Selvi & Rajan. Wake to temple bells, crispy paper thosai, and pre-ordered legendary Jaffna crab curry.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1900,
    pickupPriceLkr: 800,
    amenities: ['heritage_home', 'rice_and_curry', 'breakfast', 'ac', 'fast_wifi', 'quiet_garden', 'family_friendly'],
    whatsapp: '+94776542109',
    sltda: 'SLTDA/HS/2025/1022',
    sltdaVerified: true,
    status: 'approved',
    featured: true,
    photos: [
      { url: U('photo-1600585154340-be6161a56a0c'), caption: 'Quiet palmyrah-shaded inner courtyard' },
      { url: U('photo-1611892440504-42a792e24d32'), caption: 'Cool red-oxide & teak guest room' },
    ],
    rooms: [
      { name: 'Nallur Courtyard A/C Double', bedConfig: '1 Queen Bed', maxGuests: 2, priceLkr: 5900, unitsTotal: 2, amenities: ['A/C', 'Fast Wi-Fi', 'Courtyard'] },
      { name: 'Palmyrah Family Suite', bedConfig: '1 Queen + 2 Singles', maxGuests: 4, priceLkr: 8800, unitsTotal: 1, amenities: ['A/C', 'Private Lounge'] },
    ],
    reviews: [
      { guestName: 'Hannah G. (Switzerland)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Selvi’s Jaffna crab curry and odiyal kool were the culinary highlight of our entire month in Sri Lanka!', tags: ['Amazing Rice & Curry', 'Warmest Family', 'Incredible Value'] },
    ],
  },
  {
    id: 'stay-arugam-1',
    slug: 'pottuvil-lagoon-surf-cabana',
    title: 'Pottuvil Lagoon Cabana',
    stayType: 'beach_cabin',
    town: 'Arugam Bay',
    district: 'Ampara',
    addressHint: '5 min walk to Main Point surf break & lagoon edge',
    lat: 6.8407,
    lng: 81.8368,
    description: 'Laid-back East Coast wooden cabanas tucked inside a sandy family coconut grove. Walk to Main Point waves, watch elephants across Pottuvil Lagoon, and share fresh seafood BBQ.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1700,
    pickupPriceLkr: 1000,
    amenities: ['beach_walk', 'breakfast', 'fast_wifi', 'quiet_garden', 'free_parking', 'rice_and_curry'],
    whatsapp: '+94768839201',
    sltda: null,
    sltdaVerified: false,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1520250497591-112f2f40a3f4'), caption: 'Coconut grove cabanas by the surf' },
      { url: U('photo-1507525428034-b723cf961d3e'), caption: 'Golden East Coast waves at dawn' },
    ],
    rooms: [
      { name: 'Lagoon Breeze Cabana', bedConfig: '1 Queen Bed · Hammock Porch', maxGuests: 2, priceLkr: 5500, unitsTotal: 3, amenities: ['Surf Storage', 'Fast Wi-Fi', 'Hammock'] },
    ],
    reviews: [
      { guestName: 'Mateo C. (Spain)', warmth: 5, clean: 4, value: 5, loc: 5, food: 5, comment: 'Extended from 2 nights to 9 nights! Best chill vibe in Arugam Bay.', tags: ['Incredible Value', 'Warmest Family'] },
    ],
  },
  {
    id: 'stay-trinco-1',
    slug: 'uppuveli-coral-garden-stay',
    title: 'Uppuveli Coral Garden Stay',
    stayType: 'beach_cabin',
    town: 'Trincomalee',
    district: 'Trincomalee',
    addressHint: '200m to calm Uppuveli Beach · Pigeon Island boat dock nearby',
    lat: 8.6062,
    lng: 81.2191,
    description: 'Calm East Coast family home just steps from powdery white sand and gentle turquoise water. Host Kumar is a licensed snorkeling guide who arranges fair-priced Pigeon Island trips.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1600,
    pickupPriceLkr: 1000,
    amenities: ['beach_walk', 'ac', 'fast_wifi', 'breakfast', 'family_friendly', 'rice_and_curry'],
    whatsapp: '+94778231140',
    sltda: 'SLTDA/HS/2025/0945',
    sltdaVerified: true,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1540541338287-41700207dee6'), caption: 'Calm Uppuveli coral waters 200m away' },
      { url: U('photo-1582719478250-c89cae4dc85b'), caption: 'Bright A/C coastal double room' },
    ],
    rooms: [
      { name: 'Coral Breeze A/C Room', bedConfig: '1 Queen Bed', maxGuests: 2, priceLkr: 6400, unitsTotal: 2, amenities: ['A/C', 'Fast Wi-Fi', '200m to Beach'] },
      { name: 'East Coast Family Suite', bedConfig: '1 Queen + 2 Twins', maxGuests: 4, priceLkr: 9400, unitsTotal: 1, amenities: ['A/C', 'Family Friendly'] },
    ],
    reviews: [
      { guestName: 'Emma L. (Sweden)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Swam with reef sharks at Pigeon Island and came back to fresh prawn curry.', tags: ['Warmest Family', 'Spotless Rooms'] },
    ],
  },
  {
    id: 'stay-negombo-1',
    slug: 'lagoon-breeze-airport-home',
    title: 'Lagoon Breeze Transit Home',
    stayType: 'family_room',
    town: 'Negombo',
    district: 'Gampaha',
    addressHint: '15 min drive to BIA Colombo Airport · 24/7 family pickup',
    lat: 7.1945,
    lng: 79.8552,
    description: 'Stress-free first or final night in Sri Lanka. Malkanthi Auntie meets late-night flights personally, offers spotless air-conditioned rooms, hot showers, and crisp hoppers before you head to the hills.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1300,
    pickupPriceLkr: 1800,
    amenities: ['tuktuk_pickup', 'ac', 'hot_water', 'fast_wifi', 'breakfast', 'family_friendly', 'free_parking'],
    whatsapp: '+94771106623',
    sltda: 'SLTDA/HS/2025/0156',
    sltdaVerified: true,
    status: 'approved',
    featured: false,
    photos: [
      { url: U('photo-1618773928121-c32242e63f39'), caption: 'Spotless air-conditioned transit suite' },
      { url: U('photo-1566073771259-6a8506099945'), caption: 'Peaceful Negombo garden courtyard' },
    ],
    rooms: [
      { name: 'Late-Arrival A/C Double', bedConfig: '1 Queen Bed · 24h Check-in', maxGuests: 2, priceLkr: 4200, unitsTotal: 3, amenities: ['A/C', 'Hot Water', 'Fast Wi-Fi'] },
      { name: 'Transit Family Triple', bedConfig: '1 Queen + 1 Single Bed', maxGuests: 3, priceLkr: 5800, unitsTotal: 1, amenities: ['A/C', 'Hot Water', 'Airport Pickup'] },
    ],
    reviews: [
      { guestName: 'Oliver J. (UK)', warmth: 5, clean: 5, value: 5, loc: 5, food: 5, comment: 'Landed at 2 AM and was sleeping in a crisp A/C bed by 2:35 AM. Incredible kindness.', tags: ['Easy Tuk-Tuk Access', 'Spotless Rooms', 'Incredible Value'] },
    ],
  },
  // Pending listing so Admin Control Tower is immediately live & testable!
  {
    id: 'stay-pending-1',
    slug: 'hiriketiya-cove-palm-verandah',
    title: 'Hiriketiya Cove Palm Verandah',
    stayType: 'beach_cabin',
    town: 'Hiriketiya',
    district: 'Matara',
    addressHint: '300m walk to Hiriketiya horseshoe surf bay',
    lat: 5.9636,
    lng: 80.7068,
    description: 'Brand-new family homestay tucked behind the palm grove of Hiriketiya Bay. Peaceful morning yoga deck, homemade coconut pancakes, and surfboard storage.',
    breakfastIncluded: true,
    dinnerPriceLkr: 1700,
    pickupPriceLkr: 1200,
    amenities: ['beach_walk', 'fast_wifi', 'breakfast', 'quiet_garden', 'ac'],
    whatsapp: '+94773901122',
    sltda: 'SLTDA/HS/2026/0841',
    sltdaVerified: false,
    status: 'pending',
    featured: false,
    photos: [
      { url: U('photo-1571896349842-33c89424de2d'), caption: 'Palm-shaded verandah steps from Hiriketiya Bay' },
      { url: U('photo-1512918728675-ed5a9ecdebfd'), caption: 'Minimal sunlit timber room' },
    ],
    rooms: [
      { name: 'Horseshoe Bay Double', bedConfig: '1 Queen Bed', maxGuests: 2, priceLkr: 6900, unitsTotal: 2, amenities: ['A/C', 'Fast Wi-Fi', 'Surf Rack'] },
    ],
    reviews: [],
  },
];

let seededInIsolate = false;

export async function ensureSeeded(env: WorkerEnv, forceReindex = false): Promise<{ seeded: boolean; indexed: number }> {
  if (seededInIsolate && !forceReindex) {
    return { seeded: false, indexed: 0 };
  }

  const countRow = await env.DB.prepare('SELECT COUNT(*) as c FROM properties').first<{ c: number }>();
  if (countRow && countRow.c >= SEED_STAYS.length) {
    seededInIsolate = true;
    if (!forceReindex) return { seeded: false, indexed: 0 };
  }

  const now = new Date().toISOString();

  if (!countRow || countRow.c < SEED_STAYS.length) {
    const [guestPw, hostPw] = await Promise.all([
      hashPassword('guest1234'),
      hashPassword('host1234'),
    ]);

    const stmts: D1PreparedStatement[] = [];
    const demoUsers = [
      { id: 'user-guest-1', email: 'guest@midula.lk', hash: guestPw, name: 'Elena Traveler', phone: '+49176123456', role: 'guest' },
      { id: 'user-guest-2', email: 'liam@midula.lk', hash: guestPw, name: 'Liam Explorer', phone: '+447700900123', role: 'guest' },
      { id: 'user-host-1', email: 'host@midula.lk', hash: hostPw, name: 'Kamala & Family', phone: '+94774128890', role: 'host' },
    ];

    stmts.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO admin_emails (email, added_by, created_at) VALUES ('amilawjsrxeon@gmail.com', 'system', ?)`
      ).bind(now)
    );

    for (const u of demoUsers) {
      stmts.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO users (id, email, password_hash, full_name, phone_whatsapp, role, is_active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
        ).bind(u.id, u.email, u.hash, u.name, u.phone, u.role, now)
      );
    }

    for (const s of SEED_STAYS) {
      const lowestPrice = Math.min(...s.rooms.map((r) => r.priceLkr));
      const maxGuests = Math.max(...s.rooms.map((r) => r.maxGuests));
      const avgRating =
        s.reviews.length > 0
          ? s.reviews.reduce((acc, rv) => acc + (rv.warmth + rv.clean + rv.value + rv.loc + rv.food) / 5, 0) / s.reviews.length
          : 0;

      stmts.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO properties (
            id, host_id, slug, title, stay_type, description, district, town, address_hint,
            lat, lng, price_lkr, breakfast_included, dinner_price_lkr, pickup_price_lkr,
            rooms_count, max_guests, amenities_json, whatsapp_number, sltda_license_no,
            sltda_verified, status, is_available, is_featured, is_sample, rating_avg, review_count, created_at, updated_at
          ) VALUES (?, 'user-host-1', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?, ?, ?, ?)`
        ).bind(
          s.id,
          s.slug,
          s.title,
          s.stayType,
          s.description,
          s.district,
          s.town,
          s.addressHint,
          s.lat,
          s.lng,
          lowestPrice,
          s.breakfastIncluded ? 1 : 0,
          s.dinnerPriceLkr,
          s.pickupPriceLkr,
          s.rooms.length,
          maxGuests,
          JSON.stringify(s.amenities),
          s.whatsapp,
          s.sltda,
          s.sltdaVerified ? 1 : 0,
          s.status,
          s.featured ? 1 : 0,
          Number(avgRating.toFixed(2)),
          s.reviews.length,
          now,
          now
        )
      );

      for (let i = 0; i < s.rooms.length; i++) {
        const rm = s.rooms[i];
        stmts.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO rooms (id, property_id, name, bed_config, max_guests, price_lkr, units_total, amenities_json, is_available)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
          ).bind(`${s.id}-rm-${i + 1}`, s.id, rm.name, rm.bedConfig, rm.maxGuests, rm.priceLkr, rm.unitsTotal, JSON.stringify(rm.amenities))
        );
      }

      for (let i = 0; i < s.photos.length; i++) {
        const ph = s.photos[i];
        stmts.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO property_photos (id, property_id, url, sort_order, caption, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).bind(`${s.id}-ph-${i + 1}`, s.id, ph.url, i, ph.caption, now)
        );
      }

      for (let i = 0; i < s.reviews.length; i++) {
        const rv = s.reviews[i];
        const overall = Number(((rv.warmth + rv.clean + rv.value + rv.loc + rv.food) / 5).toFixed(2));
        const reviewerUserId = i === 0 ? 'user-guest-1' : 'user-guest-2';
        stmts.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO reviews (
              id, property_id, guest_id, guest_name, overall_rating,
              warmth_score, cleanliness_score, value_score, location_score, food_score,
              comment, tags_json, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`
          ).bind(
            `${s.id}-rv-${i + 1}`,
            s.id,
            reviewerUserId,
            rv.guestName,
            overall,
            rv.warmth,
            rv.clean,
            rv.value,
            rv.loc,
            rv.food,
            rv.comment,
            JSON.stringify(rv.tags),
            now
          )
        );
      }
    }

    // Execute in batches of 40 statements for fast atomic D1 writes
    for (let i = 0; i < stmts.length; i += 40) {
      await env.DB.batch(stmts.slice(i, i + 40));
    }
  }

  seededInIsolate = true;

  // Batch-embed all approved stays in ONE Workers AI call when explicitly requested
  let indexed = 0;
  if (forceReindex && env.AI && env.VECTORIZE) {
    const rows = await env.DB.prepare(
      `SELECT p.*, u.full_name AS host_name FROM properties p JOIN users u ON u.id = p.host_id WHERE p.status = 'approved'`
    ).all<any>();
    const hydrated = await hydrateProperties(env.DB, rows.results || []);
    if (hydrated.length > 0) {
      const texts = hydrated.map((p) => buildPropertySemanticText(p));
      const emb = (await env.AI.run('@cf/baai/bge-small-en-v1.5', { text: texts })) as { data?: number[][] };
      const vectors = hydrated
        .map((p, idx) => {
          const vals = emb?.data?.[idx];
          if (!vals || vals.length !== 384) return null;
          return { id: p.id, values: vals, metadata: { town: p.town, district: p.district, priceLkr: p.priceLkr } };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);
      if (vectors.length > 0) {
        await env.VECTORIZE.upsert(vectors);
        indexed = vectors.length;
      }
    }
  }
  return { seeded: true, indexed };
}
