/**
 * Smart competitor registry for price monitoring.
 * Wrong peers (bodybuilding-only, ad aggregators, unrelated pharmacies)
 * produce large price errors — only high-fit sources should be watched.
 */

export type CompetitorTier = 'primary' | 'peer' | 'reference' | 'risky' | 'avoid';

export interface CompetitorProfile {
  id: string;
  domain: string;
  name: string;
  url: string;
  /** 0–100 niche overlap with herbal weight-management storefront */
  fitScore: number;
  tier: CompetitorTier;
  segments: Array<'weight_loss' | 'herbal' | 'pharmacy' | 'sports' | 'beauty' | 'aggregator'>;
  why: string;
  priceCaution: string;
  suggested: boolean;
}

/** Curated pool — expand over time; user confirms before watch */
export const COMPETITOR_CATALOG: CompetitorProfile[] = [
  {
    id: 'doctorsalamat',
    domain: 'doctorsalamat.top',
    name: 'دکتر سلامت (فروشگاه)',
    url: 'https://www.doctorsalamat.top/',
    fitScore: 92,
    tier: 'primary',
    segments: ['weight_loss', 'herbal'],
    why: 'تمرکز روی کاهش/افزایش وزن و مکمل تناسب اندام — نزدیک‌ترین مدل کسب‌وکار به باربی‌باش.',
    priceCaution: 'قیمت‌های تبلیغاتی «معجزه‌ای» را جدا از SKU واقعی فیلتر کنید.',
    suggested: true,
  },
  {
    id: 'drsalamat-clinic',
    domain: 'drsalamat.clinic',
    name: 'دکتر سلامت (کلینیک/دمنوش)',
    url: 'https://drsalamat.clinic/',
    fitScore: 78,
    tier: 'peer',
    segments: ['weight_loss', 'herbal'],
    why: 'دمنوش و برنامه تغذیه؛ برای بازه پک/دمنوش مفید است نه لزوماً کپسول داروخانه‌ای.',
    priceCaution: 'بسته دمنوش چندماهه را با کپسول ۳۰عددی مقایسه نکنید.',
    suggested: true,
  },
  {
    id: 'mofidteb',
    domain: 'mofidteb.com',
    name: 'مفیدطب',
    url: 'https://www.mofidteb.com/',
    fitScore: 74,
    tier: 'reference',
    segments: ['pharmacy', 'herbal', 'weight_loss'],
    why: 'داروخانه آنلاین با برندهای مجوزدار (اسلیم‌مکس، گرین و …) — مرجع کف/میانه معتبر.',
    priceCaution: 'فقط SKUهای هم‌نام و هم‌تعداد (مثلاً ۳۰ عددی) را مبنا بگیرید.',
    suggested: true,
  },
  {
    id: 'daroobarg',
    domain: 'daroobarg.com',
    name: 'داروبرگ',
    url: 'https://daroobarg.com/',
    fitScore: 70,
    tier: 'reference',
    segments: ['pharmacy', 'herbal'],
    why: 'داروخانه گیاهی؛ برای فلوردو و مکمل‌های گیاهی داروخانه‌ای.',
    priceCaution: 'موجودی محدود برخی برندها قیمت را مصنوعی بالا/پایین می‌کند.',
    suggested: true,
  },
  {
    id: 'zartosht',
    domain: 'zartoshtpharmacy.com',
    name: 'داروخانه زرتشت',
    url: 'https://zartoshtpharmacy.com/',
    fitScore: 68,
    tier: 'reference',
    segments: ['pharmacy', 'herbal', 'weight_loss'],
    why: 'دسته مکمل لاغری گیاهی مشخص دارد.',
    priceCaution: 'تخفیف‌های مقطعی را از قیمت پایه جدا کنید.',
    suggested: true,
  },
  {
    id: 'torob',
    domain: 'torob.com',
    name: 'ترب (مقایسه‌گر)',
    url: 'https://torob.com/',
    fitScore: 45,
    tier: 'risky',
    segments: ['aggregator'],
    why: 'برای کشف بازه کلی مفید است اما آگهی‌های غیرمجاز و قیمت پرت زیاد دارد.',
    priceCaution: 'هرگز کمینه خام ترب را سقف/کف نگذارید؛ فقط میانه فروشگاه‌های تکراری معتبر.',
    suggested: false,
  },
  {
    id: 'marketban',
    domain: 'marketban.com',
    name: 'مارکت‌بان',
    url: 'https://www.marketban.com/',
    fitScore: 50,
    tier: 'risky',
    segments: ['aggregator'],
    why: 'مقایسه چند داروخانه؛ بهتر از ترب برای اقلام داروخانه‌ای است.',
    priceCaution: 'فقط وقتی حداقل ۳ فروشنده هم‌SKU دارند استفاده کنید.',
    suggested: false,
  },
  {
    id: 'doctormokamel',
    domain: 'doctormokamel.com',
    name: 'دکتر مکمل',
    url: 'https://doctormokamel.com/',
    fitScore: 35,
    tier: 'avoid',
    segments: ['sports'],
    why: 'عمدتاً مکمل ورزشی/بدنسازی — سبد متفاوت با لاغری گیاهی.',
    priceCaution: 'رصد قیمت اینجا خطای سیستماتیک برای باربی‌باش ایجاد می‌کند.',
    suggested: false,
  },
  {
    id: 'attari-generic',
    domain: 'attari',
    name: 'عطاری‌های عمومی اینستاگرام/سایت',
    url: '',
    fitScore: 20,
    tier: 'avoid',
    segments: ['weight_loss'],
    why: 'اغلب بدون مجوز و با ادعای کاهش وزن غیرواقعی.',
    priceCaution: 'برای قیمت‌گذاری مرجع نشوند.',
    suggested: false,
  },

  {
    id: 'slimshop-ir',
    domain: 'slimshop.ir',
    name: 'اسلیم شاپ',
    url: 'https://slimshop.ir/',
    fitScore: 80,
    tier: 'peer',
    segments: ['weight_loss', 'herbal'],
    why: 'فروشگاه تخصصی مکمل لاغری — همپوشانی بالا با سبد باربی‌باش.',
    priceCaution: 'قیمت پک چندماهه را با تک‌بسته مقایسه نکنید.',
    suggested: true,
  },
  {
    id: 'lagharibash',
    domain: 'lagharibash.com',
    name: 'لاغری باش',
    url: 'https://lagharibash.com/',
    fitScore: 76,
    tier: 'peer',
    segments: ['weight_loss'],
    why: 'تمرکز روی محصولات کاهش وزن و برنامه مصرف.',
    priceCaution: 'ادعاهای عددی کاهش وزن را فقط اطلاعاتی نگه دارید.',
    suggested: true,
  },
  {
    id: 'greenok',
    domain: 'greenok.ir',
    name: 'گرین اُک',
    url: 'https://greenok.ir/',
    fitScore: 72,
    tier: 'peer',
    segments: ['weight_loss', 'herbal'],
    why: 'مکمل گیاهی و لاغری؛ مرجع قیمت متوسط بازار.',
    priceCaution: 'موجودی محدود ممکن است قیمت را منحرف کند.',
    suggested: true,
  },
  {
    id: 'herbium',
    domain: 'herbium.ir',
    name: 'هربیوم',
    url: 'https://herbium.ir/',
    fitScore: 70,
    tier: 'peer',
    segments: ['herbal', 'weight_loss'],
    why: 'داروخانه گیاهی آنلاین با دسته کنترل وزن.',
    priceCaution: 'فقط SKU هم‌نام و هم‌تعداد.',
    suggested: true,
  },
  {
    id: 'darukade',
    domain: 'darukade.com',
    name: 'داروکده',
    url: 'https://www.darukade.com/',
    fitScore: 68,
    tier: 'reference',
    segments: ['pharmacy', 'herbal', 'weight_loss'],
    why: 'داروخانه آنلاین گسترده؛ برای کف قیمت برندهای مجوزدار.',
    priceCaution: 'تخفیف‌های کوتاه‌مدت را از قیمت پایه جدا کنید.',
    suggested: true,
  },
  {
    id: 'okala-health',
    domain: 'okala.com',
    name: 'اکالا (سلامت)',
    url: 'https://www.okala.com/',
    fitScore: 42,
    tier: 'risky',
    segments: ['aggregator', 'pharmacy'],
    why: 'مارکت‌پلیس — نویز قیمتی متوسط تا بالا.',
    priceCaution: 'فقط فروشندگان داروخانه‌ای معتبر را مبنا بگیرید.',
    suggested: false,
  },
  {
    id: 'digikala-beauty',
    domain: 'digikala.com',
    name: 'دیجی‌کالا (سلامت)',
    url: 'https://www.digikala.com/',
    fitScore: 38,
    tier: 'risky',
    segments: ['aggregator'],
    why: 'بازارگاه عمومی؛ برای کشف بازه کلی نه مرجع دقیق.',
    priceCaution: 'قیمت‌های پرت و فروشنده متفرقه را فیلتر کنید.',
    suggested: false,
  },
  {
    id: 'basalam-herbal',
    domain: 'basalam.com',
    name: 'باسلام (گیاهی)',
    url: 'https://basalam.com/',
    fitScore: 32,
    tier: 'risky',
    segments: ['aggregator'],
    why: 'فروشندگان خرد و عطاری — کیفیت قیمت ناپایدار.',
    priceCaution: 'برای قیمت‌گذاری مرجع اصلی نباشد.',
    suggested: false,
  },
  {
    id: 'salamati-shop',
    domain: 'salamati.shop',
    name: 'سلامتی شاپ',
    url: 'https://salamati.shop/',
    fitScore: 66,
    tier: 'peer',
    segments: ['weight_loss', 'herbal'],
    why: 'سبد مکمل تناسب اندام و لاغری.',
    priceCaution: 'پک و تک‌بسته را جدا مقایسه کنید.',
    suggested: true,
  },
  {
    id: 'fitamin',
    domain: 'fitamin.ir',
    name: 'فیتامین',
    url: 'https://fitamin.ir/',
    fitScore: 55,
    tier: 'risky',
    segments: ['sports', 'weight_loss'],
    why: 'ترکیب ورزشی و لاغری — همپوشانی متوسط.',
    priceCaution: 'محصولات بدنسازی را از لاغری گیاهی جدا کنید.',
    suggested: false,
  },
];

const WATCH_KEY = 'barbibash_competitor_watchlist_v1';
const CUSTOM_KEY = 'barbibash_competitor_custom_v1';
const APPROVED_KEY = 'barbibash_competitor_approved_v1';
const REJECTED_KEY = 'barbibash_competitor_rejected_v1';
const PENDING_KEY = 'barbibash_competitor_pending_v1';

export type CompetitorSourceStatus = 'pending' | 'approved' | 'rejected';

export interface CompetitorSourceRecord extends CompetitorProfile {
  status: CompetitorSourceStatus;
  discoveredAt: string;
  decidedAt?: string;
  discoveryReason: string;
  /** manual | auto_catalog | auto_ai */
  source: 'manual' | 'auto_catalog' | 'auto_ai';
}

/** Built-in catalog only (immutable reference) */
export const BUILTIN_COMPETITOR_IDS = new Set(COMPETITOR_CATALOG.map((c) => c.id));

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Load custom competitor profiles persisted in localStorage */
export function loadCustomCompetitors(): CompetitorProfile[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(CUSTOM_KEY);
  const list = safeParseJson<CompetitorProfile[]>(raw, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((c) => c && typeof c.id === 'string' && typeof c.domain === 'string')
    .map((c) => ({
      id: String(c.id),
      domain: String(c.domain).toLowerCase(),
      name: String(c.name || c.domain),
      url: String(c.url || `https://${c.domain}/`),
      fitScore: typeof c.fitScore === 'number' ? c.fitScore : 50,
      tier: (['primary', 'peer', 'reference', 'risky', 'avoid'].includes(c.tier)
        ? c.tier
        : 'peer') as CompetitorTier,
      segments: Array.isArray(c.segments) && c.segments.length
        ? c.segments
        : (['weight_loss'] as CompetitorProfile['segments']),
      why: String(c.why || 'منبع سفارشی ذخیره‌شده'),
      priceCaution: String(c.priceCaution || 'منبع سفارشی — قبل از اتکا به قیمت، سبد را دستی چک کنید.'),
      suggested: false,
    }));
}

export function saveCustomCompetitors(list: CompetitorProfile[]) {
  if (typeof window === 'undefined') return;
  const cleaned = list
    .filter((c) => c && c.id && c.domain && !BUILTIN_COMPETITOR_IDS.has(c.id))
    .map((c) => ({
      id: c.id,
      domain: c.domain,
      name: c.name,
      url: c.url,
      fitScore: c.fitScore,
      tier: c.tier,
      segments: c.segments,
      why: c.why,
      priceCaution: c.priceCaution,
      suggested: false,
    }));
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(cleaned));
}

/** Full catalog = builtins + persisted customs (no duplicates by id/domain) */
export function getFullCatalog(): CompetitorProfile[] {
  const customs = loadCustomCompetitors();
  const byId = new Map<string, CompetitorProfile>();
  for (const c of COMPETITOR_CATALOG) byId.set(c.id, c);
  for (const c of customs) {
    if (!byId.has(c.id)) byId.set(c.id, c);
  }
  return Array.from(byId.values());
}

/**
 * Upsert a custom competitor and persist it.
 * Returns the profile id. Survives page refresh.
 */
export function upsertCustomCompetitor(
  input: Partial<CompetitorProfile> & { domain: string }
): CompetitorProfile {
  const domain = normalizeDomain(input.domain);
  if (!domain) {
    throw new Error('دامنه خالی است.');
  }
  // Prefer existing builtin
  const builtin = COMPETITOR_CATALOG.find(
    (c) => c.domain === domain || domain.endsWith(c.domain) || c.domain.endsWith(domain)
  );
  if (builtin) return builtin;

  const id = input.id || `custom-${domain.replace(/\W/g, '-')}`;
  const customs = loadCustomCompetitors().filter((c) => c.id !== id && c.domain !== domain);
  const profile: CompetitorProfile = {
    id,
    domain,
    name: String(input.name || domain),
    url: String(input.url || `https://${domain}/`),
    fitScore: typeof input.fitScore === 'number' ? input.fitScore : 50,
    tier: (input.tier as CompetitorTier) || 'peer',
    segments: (input.segments as CompetitorProfile['segments']) || ['weight_loss'],
    why: String(input.why || 'منبع سفارشی ذخیره‌شده'),
    priceCaution: String(
      input.priceCaution || 'منبع سفارشی — قبل از اتکا به قیمت، سبد را دستی چک کنید.'
    ),
    suggested: false,
  };
  customs.push(profile);
  saveCustomCompetitors(customs);
  return profile;
}

export function removeCustomCompetitor(id: string) {
  if (BUILTIN_COMPETITOR_IDS.has(id)) return;
  const next = loadCustomCompetitors().filter((c) => c.id !== id);
  saveCustomCompetitors(next);
}

export function findCompetitorById(id: string): CompetitorProfile | undefined {
  return getFullCatalog().find((c) => c.id === id);
}

export function findCompetitorByDomain(domainRaw: string): CompetitorProfile | undefined {
  const domain = normalizeDomain(domainRaw);
  if (!domain) return undefined;
  return getFullCatalog().find(
    (c) => c.domain === domain || domain.endsWith(c.domain) || c.domain.endsWith(domain)
  );
}

export function loadWatchlist(): string[] {
  if (typeof window === 'undefined') return ['doctorsalamat'];
  const raw = localStorage.getItem(WATCH_KEY);
  const parsed = safeParseJson<string[]>(raw, []);
  if (Array.isArray(parsed) && parsed.length > 0) {
    return [...new Set(parsed.map(String))];
  }
  // default: primary suggested
  return COMPETITOR_CATALOG.filter((c) => c.id === 'doctorsalamat').map((c) => c.id);
}

export function saveWatchlist(ids: string[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(WATCH_KEY, JSON.stringify([...new Set(ids)]));
}

export function getWatchedProfiles(ids: string[] = loadWatchlist()): CompetitorProfile[] {
  const map = new Map(getFullCatalog().map((c) => [c.id, c]));
  return ids.map((id) => map.get(id)).filter(Boolean) as CompetitorProfile[];
}

export function suggestCompetitors(watchIds: string[]): CompetitorProfile[] {
  const watched = new Set(watchIds);
  return getFullCatalog()
    .filter((c) => !watched.has(c.id) && c.tier !== 'avoid')
    .sort((a, b) => b.fitScore - a.fitScore);
}

export function tierLabel(tier: CompetitorTier): string {
  switch (tier) {
    case 'primary':
      return 'مرجع اصلی';
    case 'peer':
      return 'هم‌تراز';
    case 'reference':
      return 'مرجع داروخانه‌ای';
    case 'risky':
      return 'با احتیاط';
    case 'avoid':
      return 'نامناسب';
  }
}

export function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');
}

/** Heuristic score when admin pastes a new domain */
export function scoreUnknownDomain(domainRaw: string): {
  domain: string;
  fitScore: number;
  tier: CompetitorTier;
  why: string;
} {
  const domain = normalizeDomain(domainRaw);
  if (!domain) {
    return { domain: '', fitScore: 0, tier: 'avoid', why: 'دامنه خالی است.' };
  }
  {
    const catalog = typeof window !== 'undefined' ? getFullCatalog() : COMPETITOR_CATALOG;
    const hit = catalog.find((c) => c.domain === domain || domain.endsWith(c.domain) || c.domain.endsWith(domain));
    if (hit) {
      return { domain, fitScore: hit.fitScore, tier: hit.tier, why: hit.why };
    }
  }

  let fit = 40;
  let why = 'دامنه در کاتالوگ نیست؛ با کلمات کلیدی ارزیابی شد.';
  const d = domain;
  if (/torob|digikala|basalam|emalls/.test(d)) {
    fit = 30;
    why = 'پلتفرم بازارگاهی — نویز قیمتی بالا.';
    return { domain, fitScore: fit, tier: 'risky', why };
  }
  if (/gym|body|protein|supplement-shop|sport/.test(d)) {
    fit = 28;
    why = 'احتمالاً ورزشی/بدنسازی — همپوشانی کم با لاغری گیاهی.';
    return { domain, fitScore: fit, tier: 'avoid', why };
  }
  if (/pharmacy|daroo|daru|teb|salamat|slim|herb|attari|giyah/.test(d)) {
    fit = 65;
    why = 'نشانه داروخانه/گیاهی/سلامت در دامنه — پس از بررسی سبد تأیید کنید.';
    return { domain, fitScore: fit, tier: 'peer', why };
  }
  return { domain, fitScore: fit, tier: 'risky', why };
}



// ─── Approved / Rejected / Pending source lists (persistent, editable) ───

function loadSourceList(key: string): CompetitorSourceRecord[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(key);
  const list = safeParseJson<CompetitorSourceRecord[]>(raw, []);
  if (!Array.isArray(list)) return [];
  return list.filter((c) => c && c.id && c.domain);
}

function saveSourceList(key: string, list: CompetitorSourceRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(list));
}

export function loadApprovedSources(): CompetitorSourceRecord[] {
  return loadSourceList(APPROVED_KEY);
}

export function loadRejectedSources(): CompetitorSourceRecord[] {
  return loadSourceList(REJECTED_KEY);
}

export function loadPendingSources(): CompetitorSourceRecord[] {
  return loadSourceList(PENDING_KEY);
}

export function saveApprovedSources(list: CompetitorSourceRecord[]) {
  saveSourceList(APPROVED_KEY, list.map((c) => ({ ...c, status: 'approved' as const })));
}

export function saveRejectedSources(list: CompetitorSourceRecord[]) {
  saveSourceList(REJECTED_KEY, list.map((c) => ({ ...c, status: 'rejected' as const })));
}

export function savePendingSources(list: CompetitorSourceRecord[]) {
  saveSourceList(PENDING_KEY, list.map((c) => ({ ...c, status: 'pending' as const })));
}

function toSourceRecord(
  profile: CompetitorProfile,
  status: CompetitorSourceStatus,
  discoveryReason: string,
  source: CompetitorSourceRecord['source']
): CompetitorSourceRecord {
  return {
    ...profile,
    status,
    discoveredAt: new Date().toISOString(),
    decidedAt: status === 'pending' ? undefined : new Date().toISOString(),
    discoveryReason,
    source,
  };
}

/** Remove id from all three lists */
function purgeFromAllLists(id: string, domain?: string) {
  const d = domain ? normalizeDomain(domain) : '';
  const match = (c: CompetitorSourceRecord) =>
    c.id === id || (d && (c.domain === d || c.domain.endsWith(d) || d.endsWith(c.domain)));
  savePendingSources(loadPendingSources().filter((c) => !match(c)));
  saveApprovedSources(loadApprovedSources().filter((c) => !match(c)));
  saveRejectedSources(loadRejectedSources().filter((c) => !match(c)));
}

/** Approve: move to approved list + add to watchlist */
export function approveCompetitorSource(
  input: CompetitorProfile | CompetitorSourceRecord,
  reason?: string
): CompetitorSourceRecord {
  const domain = normalizeDomain(input.domain);
  purgeFromAllLists(input.id, domain);
  const rec = toSourceRecord(
    { ...input, domain, id: input.id || `custom-${domain.replace(/\W/g, '-')}` },
    'approved',
    reason || (input as CompetitorSourceRecord).discoveryReason || 'تأیید دستی ادمین',
    (input as CompetitorSourceRecord).source || 'manual'
  );
  rec.decidedAt = new Date().toISOString();
  const approved = loadApprovedSources().filter((c) => c.id !== rec.id);
  approved.push(rec);
  saveApprovedSources(approved);
  // persist profile for catalog lookup
  upsertCustomCompetitor(rec);
  // add to watchlist
  const watch = loadWatchlist();
  if (!watch.includes(rec.id)) {
    saveWatchlist([...watch, rec.id]);
  }
  return rec;
}

/** Reject: move to rejected list, remove from watchlist */
export function rejectCompetitorSource(
  input: CompetitorProfile | CompetitorSourceRecord,
  reason?: string
): CompetitorSourceRecord {
  const domain = normalizeDomain(input.domain);
  purgeFromAllLists(input.id, domain);
  const rec = toSourceRecord(
    { ...input, domain, id: input.id || `custom-${domain.replace(/\W/g, '-')}` },
    'rejected',
    reason || (input as CompetitorSourceRecord).discoveryReason || 'رد دستی ادمین',
    (input as CompetitorSourceRecord).source || 'manual'
  );
  rec.decidedAt = new Date().toISOString();
  const rejected = loadRejectedSources().filter((c) => c.id !== rec.id);
  rejected.push(rec);
  saveRejectedSources(rejected);
  // remove from watchlist
  saveWatchlist(loadWatchlist().filter((id) => id !== rec.id));
  return rec;
}

/** Put back to pending (editable lifecycle) */
export function restoreToPending(
  input: CompetitorProfile | CompetitorSourceRecord,
  reason?: string
): CompetitorSourceRecord {
  const domain = normalizeDomain(input.domain);
  purgeFromAllLists(input.id, domain);
  const rec = toSourceRecord(
    { ...input, domain },
    'pending',
    reason || 'بازگشت به صف بررسی',
    (input as CompetitorSourceRecord).source || 'manual'
  );
  const pending = loadPendingSources().filter((c) => c.id !== rec.id);
  pending.push(rec);
  savePendingSources(pending);
  saveWatchlist(loadWatchlist().filter((id) => id !== rec.id));
  return rec;
}

export function removeFromRejected(id: string) {
  saveRejectedSources(loadRejectedSources().filter((c) => c.id !== id));
}

export function removeFromApproved(id: string) {
  saveApprovedSources(loadApprovedSources().filter((c) => c.id !== id));
  saveWatchlist(loadWatchlist().filter((x) => x !== id));
  removeCustomCompetitor(id);
}

export function updateSourceRecord(
  status: CompetitorSourceStatus,
  id: string,
  patch: Partial<CompetitorSourceRecord>
): CompetitorSourceRecord | null {
  const loaders = {
    pending: loadPendingSources,
    approved: loadApprovedSources,
    rejected: loadRejectedSources,
  };
  const savers = {
    pending: savePendingSources,
    approved: saveApprovedSources,
    rejected: saveRejectedSources,
  };
  const list = loaders[status]();
  const idx = list.findIndex((c) => c.id === id);
  if (idx < 0) return null;
  const next = { ...list[idx], ...patch, id: list[idx].id, status };
  if (patch.domain) next.domain = normalizeDomain(patch.domain);
  list[idx] = next;
  savers[status](list);
  if (status === 'approved') upsertCustomCompetitor(next);
  return next;
}

/**
 * Auto-discover potential competitors from built-in catalog + product signals.
 * Skips already approved/rejected/pending. Writes new items to pending.
 */
export function runAutoDiscovery(productNames: string[] = []): {
  added: CompetitorSourceRecord[];
  pending: CompetitorSourceRecord[];
} {
  const approved = loadApprovedSources();
  const rejected = loadRejectedSources();
  const pending = loadPendingSources();
  const knownDomains = new Set<string>();
  const knownIds = new Set<string>();
  for (const list of [approved, rejected, pending]) {
    for (const c of list) {
      knownIds.add(c.id);
      knownDomains.add(c.domain);
    }
  }
  // also skip currently watched builtins that are already decided
  for (const id of loadWatchlist()) knownIds.add(id);

  const hay = productNames.join(' ').toLowerCase();
  const added: CompetitorSourceRecord[] = [];

  for (const c of COMPETITOR_CATALOG) {
    if (c.tier === 'avoid' && c.fitScore < 30) continue;
    if (knownIds.has(c.id) || knownDomains.has(c.domain)) continue;
    // score boost if product names hint at weight-loss market
    let reason = c.why;
    let fit = c.fitScore;
    if (hay && /لاغر|اسلیم|slim|چربی|دتاکس|متابولیسم|گیاهی/.test(hay)) {
      if (c.segments.includes('weight_loss') || c.segments.includes('herbal')) {
        fit = Math.min(100, fit + 5);
        reason = `${c.why} — همپوشانی با سبد فعلی محصولات تشخیص داده شد.`;
      }
    }
    if (c.suggested || fit >= 55) {
      const rec = toSourceRecord(c, 'pending', reason, 'auto_catalog');
      rec.fitScore = fit;
      added.push(rec);
      pending.push(rec);
      knownIds.add(c.id);
      knownDomains.add(c.domain);
    }
  }

  // Seed defaults on first run: if no approved and no pending from before, ensure primary peers appear
  if (approved.length === 0 && pending.length === added.length) {
    // already added suggested ones
  }

  savePendingSources(pending);
  return { added, pending: loadPendingSources() };
}

/** Ensure at least one discovery pass has populated pending for first-time admins */
export function ensureDiscoverySeeded(productNames: string[] = []): CompetitorSourceRecord[] {
  const pending = loadPendingSources();
  const approved = loadApprovedSources();
  const rejected = loadRejectedSources();
  if (pending.length > 0 || approved.length > 0 || rejected.length > 0) {
    return pending;
  }
  return runAutoDiscovery(productNames).pending;
}

/** All approved domains — primary sources for price extraction */
export function getApprovedDomains(): string[] {
  return loadApprovedSources().map((c) => c.domain);
}


/** Extracted competitor product from domain scan */
export interface CompetitorProductHit {
  name: string;
  price?: number;
  compareAtPrice?: number;
  origin?: string;
  packCount?: string;
  shortDescription?: string;
  description?: string;
  /** ترکیبات کامل و مفصل — اولویت اصلی ارتقا */
  ingredients?: string[];
  benefits?: string[];
  claims?: string[];
  weightClaims?: string[];
  usage?: string;
  safetyNote?: string;
  imageUrl?: string;
  url?: string;
  matchScore?: number;
  matchedProductId?: string | null;
  matchedProductName?: string | null;
  action?: 'enrich_existing' | 'add_new' | 'skip';
  enrichNotes?: string;
  /** true if competitor ingredients are richer than ours */
  ingredientsRicher?: boolean;
}

export interface DomainScanResult {
  domain: string;
  url: string;
  fitScore: number;
  tier: CompetitorTier;
  why: string;
  siteTitle?: string;
  siteSummary?: string;
  products: CompetitorProductHit[];
  notes: string[];
  /** Marketing claims are informational only — never a reason to reject */
  claimsPolicyNote: string;
}

export const CLAIMS_NEUTRAL_POLICY =
  'ادعاهایی مانند «جوابدهی تضمینی»، «بدون عوارض»، «بدون بازگشت وزن» یا اعداد کاهش وزن (مثلاً ۱۵ یا ۳۰ کیلو) صرفاً اطلاعاتی بازاریابی‌اند؛ باعث رد دامنه یا محصول نمی‌شوند. لیست محصولات استخراج و اطلاعات محصولات مشابه ارتقا داده می‌شود؛ محصولات جدید پس از تأیید ادمین اضافه می‌شوند.';

/** Soften heuristic so marketing-heavy weight-loss shops are not auto-avoided */
export function scoreUnknownDomainRelaxed(domainRaw: string): {
  domain: string;
  fitScore: number;
  tier: CompetitorTier;
  why: string;
} {
  const base = scoreUnknownDomain(domainRaw);
  if (!base.domain) return base;
  // Never hard-avoid pure marketing claims language in domain scoring
  if (base.tier === 'avoid' && base.fitScore >= 25) {
    return {
      ...base,
      fitScore: Math.max(base.fitScore, 45),
      tier: 'risky',
      why: base.why + ' — بررسی کامل محتوا پیشنهاد می‌شود (ادعاهای بازاریابی مانع رصد نیست).',
    };
  }
  if (base.fitScore < 50 && /slim|laghri|weight|salamat|herb|teb|daru|daroo|giyah|detox|burn/.test(base.domain)) {
    return {
      ...base,
      fitScore: Math.max(base.fitScore, 58),
      tier: base.tier === 'avoid' ? 'peer' : base.tier === 'risky' ? 'peer' : base.tier,
      why: base.why + ' نشانه لاغری/سلامت در دامنه تقویت شد.',
    };
  }
  return base;
}
