/**
 * Market price bands for Iranian herbal / weight-management supplements.
 * Bands are approximate mid-market references (toman) for admin guidance — not live feeds.
 * Update periodically as market moves.
 */

import type { CategoryId, Product } from '../types';

export interface PriceBand {
  floor: number;
  mid: number;
  ceiling: number;
  label: string;
  note: string;
}

/** Category default bands (toman) */
export const CATEGORY_BANDS: Record<CategoryId, PriceBand> = {
  slim: {
    floor: 220_000,
    mid: 380_000,
    ceiling: 650_000,
    label: 'لاغری / کنترل وزن (تک‌بسته)',
    note: 'بازه رایج داروخانه‌ای کپسول/قرص گیاهی تک‌دوره',
  },
  fatburn: {
    floor: 180_000,
    mid: 350_000,
    ceiling: 600_000,
    label: 'چربی‌سوز',
    note: 'چربی‌سوزهای داروخانه‌ای (۳۰–۶۰ عدد)',
  },
  detox: {
    floor: 150_000,
    mid: 280_000,
    ceiling: 480_000,
    label: 'دتاکس / پاکسازی',
    note: 'دمنوش و مکمل‌های دتاکس سبک',
  },
  beauty: {
    floor: 200_000,
    mid: 400_000,
    ceiling: 700_000,
    label: 'زیبایی / پوست',
    note: 'مکمل‌های زیبایی و کلاژن‌مانند گیاهی',
  },
  body: {
    floor: 250_000,
    mid: 450_000,
    ceiling: 800_000,
    label: 'فرم بدن',
    note: 'فرم‌دهی و مکمل‌های ترکیبی بدن',
  },
  metabolism: {
    floor: 200_000,
    mid: 380_000,
    ceiling: 650_000,
    label: 'متابولیسم',
    note: 'تقویت متابولیسم و انرژی ملایم',
  },
};

/** Keyword overrides when name/ingredients suggest a pack or special form */
const KEYWORD_BANDS: Array<{ test: RegExp; band: PriceBand }> = [
  {
    test: /پک|بسته\s*۳۰|بسته\s*۶۰|دوره|ماهانه|۳\s*ماه|سه\s*ماه/i,
    band: {
      floor: 500_000,
      mid: 1_500_000,
      ceiling: 2_800_000,
      label: 'پک چندمحصوله / دوره',
      note: 'پک‌های ۱–۳ ماهه در بازار معمولاً بالای ۱ میلیون',
    },
  },
  {
    test: /دمنوش|چای|ساشه/i,
    band: {
      floor: 160_000,
      mid: 280_000,
      ceiling: 420_000,
      label: 'دمنوش / ساشه',
      note: 'بازه رایج دمنوش لاغری بسته‌بندی‌شده',
    },
  },
  {
    test: /پودر|معجون/i,
    band: {
      floor: 280_000,
      mid: 550_000,
      ceiling: 950_000,
      label: 'پودر / معجون',
      note: 'پودر و معجون گیاهی؛ وابسته به وزن بسته',
    },
  },
  {
    test: /کارنیتین|cla|سی\s*ال\s*ای/i,
    band: {
      floor: 300_000,
      mid: 500_000,
      ceiling: 750_000,
      label: 'ورزشی / کارنیتین',
      note: 'بازه داروخانه‌ای مکمل‌های ورزشی مرتبط',
    },
  },
];

export type PricePosition = 'below_floor' | 'low' | 'mid' | 'high' | 'above_ceiling' | 'unknown';

export interface SkuPriceReport {
  product: Product;
  band: PriceBand;
  position: PricePosition;
  positionLabel: string;
  suggestedPrice: number;
  deltaFromMid: number;
  deltaPercentFromMid: number;
  advice: string;
}

export function resolveBand(product: Product): PriceBand {
  const text = [
    product.name,
    product.shortDescription,
    product.packCount || '',
    ...(product.ingredients || []),
    ...(product.tags || []),
  ].join(' ');
  for (const row of KEYWORD_BANDS) {
    if (row.test.test(text)) return row.band;
  }
  return CATEGORY_BANDS[product.category] || CATEGORY_BANDS.slim;
}

export function positionForPrice(price: number, band: PriceBand): PricePosition {
  if (!Number.isFinite(price) || price <= 0) return 'unknown';
  if (price < band.floor) return 'below_floor';
  if (price > band.ceiling) return 'above_ceiling';
  const span = band.ceiling - band.floor || 1;
  const t = (price - band.floor) / span;
  if (t < 0.33) return 'low';
  if (t < 0.66) return 'mid';
  return 'high';
}

const POSITION_LABELS: Record<PricePosition, string> = {
  below_floor: 'زیر کف بازار',
  low: 'نیمه پایین بازار',
  mid: 'میانه بازار',
  high: 'نیمه بالای بازار',
  above_ceiling: 'بالای سقف بازار',
  unknown: 'نامشخص',
};

export function analyzeProductPrice(product: Product): SkuPriceReport {
  const band = resolveBand(product);
  const price = Number(product.price) || 0;
  const position = positionForPrice(price, band);
  const suggestedPrice = band.mid;
  const deltaFromMid = price - band.mid;
  const deltaPercentFromMid =
    band.mid > 0 ? Math.round((deltaFromMid / band.mid) * 100) : 0;

  let advice = '';
  switch (position) {
    case 'below_floor':
      advice = 'قیمت از کف بازار پایین‌تر است؛ خطر سیگنال «بی‌کیفیت» یا حاشیه کم. نزدیک‌شدن به میانه را بررسی کنید.';
      break;
    case 'low':
      advice = 'رقابتی و مناسب جذب مشتری؛ برای پک یا ارسال رایگان جا دارد.';
      break;
    case 'mid':
      advice = 'موقعیت متعادل نسبت به بازار؛ روی اعتماد و محتوا تمرکز کنید.';
      break;
    case 'high':
      advice = 'نسبت به میانه گران‌تر است؛ ارزش‌افزوده (اصالت، مشاوره، پک) را پررنگ کنید.';
      break;
    case 'above_ceiling':
      advice = 'بالای سقف رایج بازار؛ یا پک ویژه است یا ریسک ریزش تبدیل. بازنگری قیمت یا باندل پیشنهاد می‌شود.';
      break;
    default:
      advice = 'قیمت معتبر نیست؛ عدد فروش را تکمیل کنید.';
  }

  return {
    product,
    band,
    position,
    positionLabel: POSITION_LABELS[position],
    suggestedPrice,
    deltaFromMid,
    deltaPercentFromMid,
    advice,
  };
}

export function analyzeCatalog(products: Product[]): SkuPriceReport[] {
  return products
    .map(analyzeProductPrice)
    .sort((a, b) => {
      const order: Record<PricePosition, number> = {
        above_ceiling: 0,
        below_floor: 1,
        high: 2,
        low: 3,
        mid: 4,
        unknown: 5,
      };
      return order[a.position] - order[b.position];
    });
}

export interface GapSuggestion {
  id: string;
  title: string;
  category: CategoryId;
  reason: string;
  band: PriceBand;
  priority: 'high' | 'medium' | 'low';
}

/** Suggest SKUs missing from catalog based on category coverage + keywords */
export function suggestCatalogGaps(products: Product[]): GapSuggestion[] {
  const names = products.map((p) => p.name.toLowerCase()).join(' | ');
  const cats = new Set(products.map((p) => p.category));
  const suggestions: GapSuggestion[] = [];

  const candidates: GapSuggestion[] = [
    {
      id: 'pack-30',
      title: 'پک ۳۰ روزه ترکیبی (کپسول + دمنوش)',
      category: 'slim',
      reason: 'رقبا AOV را با پک ماهانه بالا می‌برند؛ مناسب سفارش واتساپی.',
      band: KEYWORD_BANDS[0].band,
      priority: 'high',
    },
    {
      id: 'tea-sachets',
      title: 'دمنوش ساشه‌ای کنترل اشتها (۳۰ عدد)',
      category: 'detox',
      reason: 'ورود آسان، مکمل سبد، هزینه ارسال مشترک با کپسول.',
      band: KEYWORD_BANDS[1].band,
      priority: 'high',
    },
    {
      id: 'fiber',
      title: 'مکمل فیبر / کنترل ریزه‌خواری',
      category: 'slim',
      reason: 'تمایز از قرص‌های ادعایی؛ تقاضای پایدار داروخانه‌ای.',
      band: CATEGORY_BANDS.slim,
      priority: 'medium',
    },
    {
      id: 'green-tea',
      title: 'کپسول چای سبز استاندارد',
      category: 'metabolism',
      reason: 'پرجستجو، توضیح علمی ساده، برندسازی آسان.',
      band: CATEGORY_BANDS.metabolism,
      priority: 'medium',
    },
    {
      id: 'carnitine',
      title: 'ال‌کارنیتین یا CLA داروخانه‌ای',
      category: 'fatburn',
      reason: 'پوشش بخش ورزشی/متابولیسم در صورت تأمین اصل.',
      band: KEYWORD_BANDS[3].band,
      priority: 'low',
    },
    {
      id: 'powder',
      title: 'پودر گیاهی فرم‌دهی با برچسب شفاف',
      category: 'body',
      reason: 'تقاضای طب سنتی؛ نیاز به منع مصرف واضح روی صفحه.',
      band: KEYWORD_BANDS[2].band,
      priority: 'medium',
    },
  ];

  for (const c of candidates) {
    const key = c.title.slice(0, 8);
    const already =
      (c.id === 'pack-30' && /پک|۳۰\s*روز|ماهانه/.test(names)) ||
      (c.id === 'tea-sachets' && /دمنوش|ساشه/.test(names)) ||
      (c.id === 'fiber' && /فیبر|ریزه‌خواری|گلوکومانان/.test(names)) ||
      (c.id === 'green-tea' && /چای سبز|گرین/.test(names)) ||
      (c.id === 'carnitine' && /کارنیتین|cla/.test(names)) ||
      (c.id === 'powder' && /پودر|معجون/.test(names));
    if (!already) {
      // boost if category missing entirely
      if (!cats.has(c.category) && c.priority === 'medium') c.priority = 'high';
      suggestions.push(c);
    }
  }

  const pri = { high: 0, medium: 1, low: 2 };
  return suggestions.sort((a, b) => pri[a.priority] - pri[b.priority]);
}

export function formatBandRange(band: PriceBand): string {
  return `${band.floor.toLocaleString('fa-IR')} – ${band.ceiling.toLocaleString('fa-IR')} تومان`;
}
