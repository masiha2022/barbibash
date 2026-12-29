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
];

const WATCH_KEY = 'barbibash_competitor_watchlist_v1';

export function loadWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCH_KEY);
    if (!raw) {
      // default: primary + high-fit suggested
      return COMPETITOR_CATALOG.filter((c) => c.suggested && c.fitScore >= 70).map((c) => c.id);
    }
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return COMPETITOR_CATALOG.filter((c) => c.id === 'doctorsalamat').map((c) => c.id);
  }
}

export function saveWatchlist(ids: string[]) {
  localStorage.setItem(WATCH_KEY, JSON.stringify([...new Set(ids)]));
}

export function getWatchedProfiles(ids: string[] = loadWatchlist()): CompetitorProfile[] {
  const map = new Map(COMPETITOR_CATALOG.map((c) => [c.id, c]));
  return ids.map((id) => map.get(id)).filter(Boolean) as CompetitorProfile[];
}

export function suggestCompetitors(watchIds: string[]): CompetitorProfile[] {
  const watched = new Set(watchIds);
  return COMPETITOR_CATALOG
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
  if (COMPETITOR_CATALOG.some((c) => c.domain === domain || domain.endsWith(c.domain))) {
    const hit = COMPETITOR_CATALOG.find((c) => c.domain === domain || domain.endsWith(c.domain))!;
    return { domain, fitScore: hit.fitScore, tier: hit.tier, why: hit.why };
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

/** Extracted competitor product from domain scan */
export interface CompetitorProductHit {
  name: string;
  price?: number;
  compareAtPrice?: number;
  origin?: string;
  packCount?: string;
  shortDescription?: string;
  description?: string;
  benefits?: string[];
  claims?: string[];
  weightClaims?: string[];
  imageUrl?: string;
  url?: string;
  matchScore?: number;
  matchedProductId?: string | null;
  matchedProductName?: string | null;
  action?: 'enrich_existing' | 'add_new' | 'skip';
  enrichNotes?: string;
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
