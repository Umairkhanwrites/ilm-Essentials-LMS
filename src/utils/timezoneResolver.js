/**
 * resolveTimezoneFromLocation — Automatic IANA timezone detection from City & Country
 *
 * Used during manual student creation/editing and Bulk CSV student imports.
 * Priority:
 *  1. Ambiguous city disambiguation (e.g. Hyderabad PK vs Hyderabad IN, London UK vs London CA)
 *  2. Major city lookup (handles multi-timezone countries like USA, Canada, Australia, etc.)
 *  3. Native browser IANA timezone city-segment match (via Intl.supportedValuesOf)
 *  4. Country name / ISO code lookup
 */

const normalize = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[.,'`’\-_/]+/g, ' ')
    .replace(/\s+/g, ' ');

const CITY_TIMEZONES = {
  // Pakistan
  lahore: 'Asia/Karachi',
  karachi: 'Asia/Karachi',
  islamabad: 'Asia/Karachi',
  rawalpindi: 'Asia/Karachi',
  faisalabad: 'Asia/Karachi',
  multan: 'Asia/Karachi',
  peshawar: 'Asia/Karachi',
  quetta: 'Asia/Karachi',
  sialkot: 'Asia/Karachi',
  gujranwala: 'Asia/Karachi',
  bahawalpur: 'Asia/Karachi',
  sargodha: 'Asia/Karachi',
  abbottabad: 'Asia/Karachi',
  mardan: 'Asia/Karachi',
  sukkur: 'Asia/Karachi',
  gujrat: 'Asia/Karachi',
  jhelum: 'Asia/Karachi',
  sheikhupura: 'Asia/Karachi',
  sahiwal: 'Asia/Karachi',
  wah: 'Asia/Karachi',
  'rahim yar khan': 'Asia/Karachi',
  mirpur: 'Asia/Karachi',
  muzaffarabad: 'Asia/Karachi',
  gilgit: 'Asia/Karachi',
  skardu: 'Asia/Karachi',
  okara: 'Asia/Karachi',
  kasur: 'Asia/Karachi',
  chakwal: 'Asia/Karachi',
  attock: 'Asia/Karachi',
  larkana: 'Asia/Karachi',
  nawabshah: 'Asia/Karachi',
  swat: 'Asia/Karachi',
  mingora: 'Asia/Karachi',
  'dera ghazi khan': 'Asia/Karachi',
  'dg khan': 'Asia/Karachi',

  // United Kingdom
  london: 'Europe/London',
  manchester: 'Europe/London',
  birmingham: 'Europe/London',
  bradford: 'Europe/London',
  leeds: 'Europe/London',
  glasgow: 'Europe/London',
  edinburgh: 'Europe/London',
  leicester: 'Europe/London',
  luton: 'Europe/London',
  bristol: 'Europe/London',
  liverpool: 'Europe/London',
  sheffield: 'Europe/London',
  nottingham: 'Europe/London',
  cardiff: 'Europe/London',
  belfast: 'Europe/London',
  oxford: 'Europe/London',
  cambridge: 'Europe/London',
  reading: 'Europe/London',
  slough: 'Europe/London',
  ilford: 'Europe/London',
  coventry: 'Europe/London',
  newcastle: 'Europe/London',
  southampton: 'Europe/London',
  blackburn: 'Europe/London',
  bolton: 'Europe/London',
  preston: 'Europe/London',
  oldham: 'Europe/London',

  // UAE & Gulf / Middle East
  dubai: 'Asia/Dubai',
  'abu dhabi': 'Asia/Dubai',
  sharjah: 'Asia/Dubai',
  ajman: 'Asia/Dubai',
  'al ain': 'Asia/Dubai',
  'ras al khaimah': 'Asia/Dubai',
  fujairah: 'Asia/Dubai',
  riyadh: 'Asia/Riyadh',
  jeddah: 'Asia/Riyadh',
  makkah: 'Asia/Riyadh',
  mecca: 'Asia/Riyadh',
  madinah: 'Asia/Riyadh',
  medina: 'Asia/Riyadh',
  dammam: 'Asia/Riyadh',
  khobar: 'Asia/Riyadh',
  'al khobar': 'Asia/Riyadh',
  dhahran: 'Asia/Riyadh',
  taif: 'Asia/Riyadh',
  abha: 'Asia/Riyadh',
  tabuk: 'Asia/Riyadh',
  doha: 'Asia/Qatar',
  'al wakrah': 'Asia/Qatar',
  'kuwait city': 'Asia/Kuwait',
  kuwait: 'Asia/Kuwait',
  hawalli: 'Asia/Kuwait',
  salmiya: 'Asia/Kuwait',
  manama: 'Asia/Bahrain',
  muharraq: 'Asia/Bahrain',
  muscat: 'Asia/Muscat',
  salalah: 'Asia/Muscat',
  sohar: 'Asia/Muscat',
  amman: 'Asia/Amman',
  cairo: 'Africa/Cairo',
  alexandria: 'Africa/Cairo',
  giza: 'Africa/Cairo',
  istanbul: 'Europe/Istanbul',
  ankara: 'Europe/Istanbul',
  izmir: 'Europe/Istanbul',
  bursa: 'Europe/Istanbul',
  antalya: 'Europe/Istanbul',

  // United States — Eastern
  'new york': 'America/New_York',
  nyc: 'America/New_York',
  brooklyn: 'America/New_York',
  queens: 'America/New_York',
  manhattan: 'America/New_York',
  boston: 'America/New_York',
  washington: 'America/New_York',
  'washington dc': 'America/New_York',
  atlanta: 'America/New_York',
  miami: 'America/New_York',
  orlando: 'America/New_York',
  tampa: 'America/New_York',
  philadelphia: 'America/New_York',
  detroit: 'America/New_York',
  dearborn: 'America/New_York',
  charlotte: 'America/New_York',
  raleigh: 'America/New_York',
  newark: 'America/New_York',
  'jersey city': 'America/New_York',
  paterson: 'America/New_York',
  edison: 'America/New_York',
  baltimore: 'America/New_York',
  pittsburgh: 'America/New_York',
  columbus: 'America/New_York',
  cleveland: 'America/New_York',
  cincinnati: 'America/New_York',
  indianapolis: 'America/New_York',
  richmond: 'America/New_York',
  fairfax: 'America/New_York',
  herndon: 'America/New_York',
  virginia: 'America/New_York',
  maryland: 'America/New_York',
  'new jersey': 'America/New_York',
  connecticut: 'America/New_York',

  // United States — Central
  chicago: 'America/Chicago',
  dallas: 'America/Chicago',
  houston: 'America/Chicago',
  austin: 'America/Chicago',
  'san antonio': 'America/Chicago',
  plano: 'America/Chicago',
  irving: 'America/Chicago',
  frisco: 'America/Chicago',
  'sugar land': 'America/Chicago',
  minneapolis: 'America/Chicago',
  'st louis': 'America/Chicago',
  'saint louis': 'America/Chicago',
  'kansas city': 'America/Chicago',
  nashville: 'America/Chicago',
  'new orleans': 'America/Chicago',
  milwaukee: 'America/Chicago',
  'oklahoma city': 'America/Chicago',
  memphis: 'America/Chicago',
  omaha: 'America/Chicago',
  texas: 'America/Chicago',

  // United States — Mountain / Arizona
  denver: 'America/Denver',
  'salt lake city': 'America/Denver',
  albuquerque: 'America/Denver',
  'el paso': 'America/Denver',
  boise: 'America/Denver',
  phoenix: 'America/Phoenix',
  tucson: 'America/Phoenix',
  scottsdale: 'America/Phoenix',

  // United States — Pacific / Alaska / Hawaii
  'los angeles': 'America/Los_Angeles',
  la: 'America/Los_Angeles',
  'san francisco': 'America/Los_Angeles',
  'san jose': 'America/Los_Angeles',
  'san diego': 'America/Los_Angeles',
  fremont: 'America/Los_Angeles',
  irvine: 'America/Los_Angeles',
  anaheim: 'America/Los_Angeles',
  sacramento: 'America/Los_Angeles',
  seattle: 'America/Los_Angeles',
  bellevue: 'America/Los_Angeles',
  portland: 'America/Los_Angeles',
  'las vegas': 'America/Los_Angeles',
  california: 'America/Los_Angeles',
  honolulu: 'Pacific/Honolulu',
  anchorage: 'America/Anchorage',

  // Canada
  toronto: 'America/Toronto',
  mississauga: 'America/Toronto',
  brampton: 'America/Toronto',
  oakville: 'America/Toronto',
  markham: 'America/Toronto',
  scarborough: 'America/Toronto',
  ottawa: 'America/Toronto',
  montreal: 'America/Toronto',
  laval: 'America/Toronto',
  hamilton: 'America/Toronto',
  waterloo: 'America/Toronto',
  kitchener: 'America/Toronto',
  windsor: 'America/Toronto',
  'quebec city': 'America/Toronto',
  ontario: 'America/Toronto',
  calgary: 'America/Edmonton',
  edmonton: 'America/Edmonton',
  alberta: 'America/Edmonton',
  vancouver: 'America/Vancouver',
  surrey: 'America/Vancouver',
  burnaby: 'America/Vancouver',
  victoria: 'America/Vancouver',
  winnipeg: 'America/Winnipeg',
  saskatoon: 'America/Regina',
  regina: 'America/Regina',
  halifax: 'America/Halifax',

  // Australia & New Zealand
  sydney: 'Australia/Sydney',
  melbourne: 'Australia/Melbourne',
  canberra: 'Australia/Sydney',
  hobart: 'Australia/Hobart',
  brisbane: 'Australia/Brisbane',
  'gold coast': 'Australia/Brisbane',
  perth: 'Australia/Perth',
  adelaide: 'Australia/Adelaide',
  darwin: 'Australia/Darwin',
  auckland: 'Pacific/Auckland',
  wellington: 'Pacific/Auckland',
  christchurch: 'Pacific/Auckland',

  // Europe
  paris: 'Europe/Paris',
  lyon: 'Europe/Paris',
  marseille: 'Europe/Paris',
  berlin: 'Europe/Berlin',
  munich: 'Europe/Berlin',
  frankfurt: 'Europe/Berlin',
  hamburg: 'Europe/Berlin',
  cologne: 'Europe/Berlin',
  stuttgart: 'Europe/Berlin',
  amsterdam: 'Europe/Amsterdam',
  rotterdam: 'Europe/Amsterdam',
  'the hague': 'Europe/Amsterdam',
  utrecht: 'Europe/Amsterdam',
  brussels: 'Europe/Brussels',
  antwerp: 'Europe/Brussels',
  madrid: 'Europe/Madrid',
  barcelona: 'Europe/Madrid',
  valencia: 'Europe/Madrid',
  rome: 'Europe/Rome',
  milan: 'Europe/Rome',
  naples: 'Europe/Rome',
  vienna: 'Europe/Vienna',
  zurich: 'Europe/Zurich',
  geneva: 'Europe/Zurich',
  stockholm: 'Europe/Stockholm',
  gothenburg: 'Europe/Stockholm',
  oslo: 'Europe/Oslo',
  bergen: 'Europe/Oslo',
  copenhagen: 'Europe/Copenhagen',
  dublin: 'Europe/Dublin',
  cork: 'Europe/Dublin',
  lisbon: 'Europe/Lisbon',
  porto: 'Europe/Lisbon',
  warsaw: 'Europe/Warsaw',
  prague: 'Europe/Prague',
  athens: 'Europe/Athens',
  helsinki: 'Europe/Helsinki',

  // South / Southeast / East Asia
  mumbai: 'Asia/Kolkata',
  delhi: 'Asia/Kolkata',
  'new delhi': 'Asia/Kolkata',
  bangalore: 'Asia/Kolkata',
  bengaluru: 'Asia/Kolkata',
  chennai: 'Asia/Kolkata',
  kolkata: 'Asia/Kolkata',
  pune: 'Asia/Kolkata',
  lucknow: 'Asia/Kolkata',
  ahmedabad: 'Asia/Kolkata',
  jaipur: 'Asia/Kolkata',
  srinagar: 'Asia/Kolkata',
  dhaka: 'Asia/Dhaka',
  chittagong: 'Asia/Dhaka',
  sylhet: 'Asia/Dhaka',
  'kuala lumpur': 'Asia/Kuala_Lumpur',
  kl: 'Asia/Kuala_Lumpur',
  penang: 'Asia/Kuala_Lumpur',
  'johor bahru': 'Asia/Kuala_Lumpur',
  selangor: 'Asia/Kuala_Lumpur',
  singapore: 'Asia/Singapore',
  jakarta: 'Asia/Jakarta',
  bandung: 'Asia/Jakarta',
  surabaya: 'Asia/Jakarta',
  bali: 'Asia/Makassar',
  tokyo: 'Asia/Tokyo',
  osaka: 'Asia/Tokyo',
  seoul: 'Asia/Seoul',
  beijing: 'Asia/Shanghai',
  shanghai: 'Asia/Shanghai',
  guangzhou: 'Asia/Shanghai',
  shenzhen: 'Asia/Shanghai',
  'hong kong': 'Asia/Hong_Kong',
  bangkok: 'Asia/Bangkok',
  manila: 'Asia/Manila',
  colombo: 'Asia/Colombo',
  kathmandu: 'Asia/Kathmandu',
  kabul: 'Asia/Kabul',
  tehran: 'Asia/Tehran',
  baghdad: 'Asia/Baghdad',

  // Africa
  johannesburg: 'Africa/Johannesburg',
  'cape town': 'Africa/Johannesburg',
  durban: 'Africa/Johannesburg',
  pretoria: 'Africa/Johannesburg',
  nairobi: 'Africa/Nairobi',
  mombasa: 'Africa/Nairobi',
  lagos: 'Africa/Lagos',
  abuja: 'Africa/Lagos',
  casablanca: 'Africa/Casablanca',
  rabat: 'Africa/Casablanca',
  tunis: 'Africa/Tunis',
  algiers: 'Africa/Algiers',
  khartoum: 'Africa/Khartoum',
};

const COUNTRY_TIMEZONES = {
  pakistan: 'Asia/Karachi',
  pk: 'Asia/Karachi',
  pak: 'Asia/Karachi',
  'united kingdom': 'Europe/London',
  uk: 'Europe/London',
  'great britain': 'Europe/London',
  britain: 'Europe/London',
  england: 'Europe/London',
  scotland: 'Europe/London',
  wales: 'Europe/London',
  'northern ireland': 'Europe/London',
  gb: 'Europe/London',
  'united arab emirates': 'Asia/Dubai',
  uae: 'Asia/Dubai',
  ae: 'Asia/Dubai',
  'saudi arabia': 'Asia/Riyadh',
  saudi: 'Asia/Riyadh',
  ksa: 'Asia/Riyadh',
  sa: 'Asia/Riyadh',
  qatar: 'Asia/Qatar',
  qa: 'Asia/Qatar',
  kuwait: 'Asia/Kuwait',
  kw: 'Asia/Kuwait',
  bahrain: 'Asia/Bahrain',
  bh: 'Asia/Bahrain',
  oman: 'Asia/Muscat',
  om: 'Asia/Muscat',
  jordan: 'Asia/Amman',
  jo: 'Asia/Amman',
  egypt: 'Africa/Cairo',
  eg: 'Africa/Cairo',
  turkey: 'Europe/Istanbul',
  turkiye: 'Europe/Istanbul',
  türkiye: 'Europe/Istanbul',
  tr: 'Europe/Istanbul',
  'united states': 'America/New_York',
  'united states of america': 'America/New_York',
  usa: 'America/New_York',
  us: 'America/New_York',
  america: 'America/New_York',
  canada: 'America/Toronto',
  ca: 'America/Toronto',
  australia: 'Australia/Sydney',
  au: 'Australia/Sydney',
  'new zealand': 'Pacific/Auckland',
  nz: 'Pacific/Auckland',
  india: 'Asia/Kolkata',
  in: 'Asia/Kolkata',
  bangladesh: 'Asia/Dhaka',
  bd: 'Asia/Dhaka',
  malaysia: 'Asia/Kuala_Lumpur',
  my: 'Asia/Kuala_Lumpur',
  singapore: 'Asia/Singapore',
  sg: 'Asia/Singapore',
  indonesia: 'Asia/Jakarta',
  id: 'Asia/Jakarta',
  brunei: 'Asia/Brunei',
  'sri lanka': 'Asia/Colombo',
  nepal: 'Asia/Kathmandu',
  maldives: 'Indian/Maldives',
  afghanistan: 'Asia/Kabul',
  iran: 'Asia/Tehran',
  iraq: 'Asia/Baghdad',
  palestine: 'Asia/Hebron',
  lebanon: 'Asia/Beirut',
  syria: 'Asia/Damascus',
  yemen: 'Asia/Aden',
  germany: 'Europe/Berlin',
  de: 'Europe/Berlin',
  france: 'Europe/Paris',
  fr: 'Europe/Paris',
  netherlands: 'Europe/Amsterdam',
  holland: 'Europe/Amsterdam',
  nl: 'Europe/Amsterdam',
  belgium: 'Europe/Brussels',
  be: 'Europe/Brussels',
  spain: 'Europe/Madrid',
  es: 'Europe/Madrid',
  italy: 'Europe/Rome',
  it: 'Europe/Rome',
  switzerland: 'Europe/Zurich',
  ch: 'Europe/Zurich',
  austria: 'Europe/Vienna',
  at: 'Europe/Vienna',
  sweden: 'Europe/Stockholm',
  se: 'Europe/Stockholm',
  norway: 'Europe/Oslo',
  no: 'Europe/Oslo',
  denmark: 'Europe/Copenhagen',
  dk: 'Europe/Copenhagen',
  finland: 'Europe/Helsinki',
  fi: 'Europe/Helsinki',
  ireland: 'Europe/Dublin',
  ie: 'Europe/Dublin',
  portugal: 'Europe/Lisbon',
  pt: 'Europe/Lisbon',
  poland: 'Europe/Warsaw',
  pl: 'Europe/Warsaw',
  greece: 'Europe/Athens',
  gr: 'Europe/Athens',
  'south africa': 'Africa/Johannesburg',
  za: 'Africa/Johannesburg',
  kenya: 'Africa/Nairobi',
  ke: 'Africa/Nairobi',
  nigeria: 'Africa/Lagos',
  ng: 'Africa/Lagos',
  morocco: 'Africa/Casablanca',
  ma: 'Africa/Casablanca',
  tunisia: 'Africa/Tunis',
  algeria: 'Africa/Algiers',
  sudan: 'Africa/Khartoum',
  somalia: 'Africa/Mogadishu',
  japan: 'Asia/Tokyo',
  jp: 'Asia/Tokyo',
  'south korea': 'Asia/Seoul',
  korea: 'Asia/Seoul',
  kr: 'Asia/Seoul',
  china: 'Asia/Shanghai',
  cn: 'Asia/Shanghai',
  'hong kong': 'Asia/Hong_Kong',
  thailand: 'Asia/Bangkok',
  philippines: 'Asia/Manila',
  vietnam: 'Asia/Ho_Chi_Minh',
  brazil: 'America/Sao_Paulo',
  mexico: 'America/Mexico_City',
  argentina: 'America/Argentina/Buenos_Aires',
};

// Build a lazy lookup of native browser IANA timezone city names (e.g. "karachi" -> "Asia/Karachi")
let ianaCityCache = null;
function getIanaCityLookup() {
  if (ianaCityCache) return ianaCityCache;
  ianaCityCache = {};
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
      const zones = Intl.supportedValuesOf('timeZone');
      for (const tz of zones) {
        const parts = tz.split('/');
        const cityPart = parts[parts.length - 1];
        if (cityPart) {
          const key = normalize(cityPart.replace(/_/g, ' '));
          if (key && !ianaCityCache[key]) {
            ianaCityCache[key] = tz;
          }
        }
      }
    }
  } catch (_) {}
  return ianaCityCache;
}

/**
 * Resolve an IANA timezone string (e.g. "Asia/Karachi", "Europe/London", "America/New_York")
 * from a student's city and/or country. Returns '' if neither can be matched.
 */
export function resolveTimezoneFromLocation(city = '', country = '') {
  const cleanCity = normalize(city);
  const cleanCountry = normalize(country);

  // 1. Disambiguate well-known duplicate city names using country
  if (cleanCity === 'hyderabad') {
    if (cleanCountry === 'india' || cleanCountry === 'in') return 'Asia/Kolkata';
    return 'Asia/Karachi';
  }
  if (cleanCity === 'london' && (cleanCountry === 'canada' || cleanCountry === 'ca')) {
    return 'America/Toronto';
  }
  if (cleanCity === 'perth' && (cleanCountry === 'uk' || cleanCountry === 'united kingdom' || cleanCountry === 'scotland')) {
    return 'Europe/London';
  }

  // 2. Direct city match
  if (cleanCity) {
    if (CITY_TIMEZONES[cleanCity]) {
      return CITY_TIMEZONES[cleanCity];
    }
    // Try stripping common state/country suffixes if user typed "Lahore Pakistan" or "Dallas TX"
    const firstToken = cleanCity.split(' ')[0];
    if (cleanCity.includes(' ') && CITY_TIMEZONES[firstToken] && firstToken.length >= 4) {
      return CITY_TIMEZONES[firstToken];
    }
    // 3. Native IANA database match (covers hundreds of additional world cities automatically)
    const ianaMap = getIanaCityLookup();
    if (ianaMap[cleanCity]) {
      return ianaMap[cleanCity];
    }
  }

  // 4. Country match fallback
  if (cleanCountry && COUNTRY_TIMEZONES[cleanCountry]) {
    return COUNTRY_TIMEZONES[cleanCountry];
  }

  return '';
}
