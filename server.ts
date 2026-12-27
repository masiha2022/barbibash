import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const SESSIONS_FILE = path.resolve(DATA_DIR, 'sessions.json');
const BOOT_TIME = Date.now();

type CategoryId = 'slim' | 'fatburn' | 'detox' | 'beauty' | 'body' | 'metabolism';
type VesselTheme =
  | 'emerald-bottle'
  | 'sage-tin'
  | 'ivory-jar'
  | 'blush-jar'
  | 'amber-dropper'
  | 'charcoal-bottle';
type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

interface ProductVariant {
  id: string;
  label: string;
  price: number;
  compareAtPrice?: number;
}

interface ProductFaq {
  question: string;
  answer: string;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  category: CategoryId;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  inStock: boolean;
  published?: boolean;
  featured: boolean;
  tag?: string;
  tags?: string[];
  keywords?: string[];
  vesselTheme: VesselTheme;
  imageUrl?: string;
  gallery?: string[];
  origin?: string;
  packCount?: string;
  benefits: string[];
  ingredients: string[];
  usage: string;
  safetyNote: string;
  seoMeta?: string;
  faqs?: ProductFaq[];
  variants?: ProductVariant[];
  updatedAt: string;
}

interface CategoryInfo {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

interface OrderItem {
  productId: string;
  name: string;
  variantLabel?: string;
  quantity: number;
  unitPrice: number;
}

interface Order {
  id: string;
  trackingCode: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  postalCode?: string;
  postalTrackingNumber?: string;
  referralSource?: string;
  paymentMethod: 'cod' | 'card' | 'consult';
  notes?: string;
  internalNote?: string;
  couponCode?: string;
  discountAmount?: number;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

interface Review {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

interface Coupon {
  id: string;
  code: string;
  percent: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt?: string;
  createdAt: string;
}

interface RestockAlert {
  id: string;
  productId: string;
  productName: string;
  phone: string;
  notified: boolean;
  createdAt: string;
}

interface PriceLogEntry {
  id: string;
  productId: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  reason: string;
  createdAt: string;
}

interface AnalyticsData {
  productViews: Record<string, number>;
  whatsappClicks: Record<string, number>;
  telegramClicks: Record<string, number>;
  addToCartCount: Record<string, number>;
  searchQueries: Record<string, number>;
}

interface Article {
  id: string;
  title: string;
  category: string;
  readTime: string;
  publishedAt: string;
  excerpt: string;
  content: string[];
  imageUrl?: string;
  seoMeta?: string;
  accentTheme: 'emerald' | 'stone' | 'rosewood';
}

interface StoreSettings {
  brandName: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  globalDiscount?: number;
  freeShippingThreshold: number;
  shippingFee: number;
  supportPhone: string;
  whatsappNumber?: string;
  instagramHandle: string;
  telegramHandle: string;
  workingHours: string;
  gaMeasurementId?: string;
  gscVerification?: string;
}

interface StoreSchema {
  adminPasswordSalt: string;
  adminPasswordHash: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  nextOrderNum: number;
  categories: CategoryInfo[];
  products: Product[];
  orders: Order[];
  articles: Article[];
  reviews: Review[];
  coupons: Coupon[];
  restockAlerts: RestockAlert[];
  priceLogs: PriceLogEntry[];
  analytics: AnalyticsData;
  settings: StoreSettings;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function ensureAnalytics(store: StoreSchema): AnalyticsData {
  if (!store.analytics) {
    store.analytics = {
      productViews: {},
      whatsappClicks: {},
      telegramClicks: {},
      addToCartCount: {},
      searchQueries: {},
    };
  }
  return store.analytics;
}

function ensureArrays(store: StoreSchema): StoreSchema {
  if (!Array.isArray(store.reviews)) store.reviews = [];
  if (!Array.isArray(store.coupons)) store.coupons = [];
  if (!Array.isArray(store.restockAlerts)) store.restockAlerts = [];
  if (!Array.isArray(store.priceLogs)) store.priceLogs = [];
  ensureAnalytics(store);
  return store;
}

function createInitialStore(): StoreSchema {
  const initialPassword = process.env.ADMIN_PASSWORD || 'barbibash1404';
  const { salt, hash } = hashPassword(initialPassword);
  return {
    adminPasswordSalt: salt,
    adminPasswordHash: hash,
    nextOrderNum: 1043,
    categories: [
      { id: 'slim', label: 'کپسول‌های لاغری و کنترل اشتها', shortLabel: 'لاغری', description: 'مکمل‌های لاغری و کنترل اشتها.' },
      { id: 'fatburn', label: 'چربی‌سوزهای تخصصی', shortLabel: 'چربی‌سوز', description: 'محصولات تخصصی چربی‌سوزی.' },
      { id: 'detox', label: 'دمنوش و گوارش', shortLabel: 'دمنوش', description: 'ترکیبات گیاهی مکمل.' },
      { id: 'beauty', label: 'زیبایی و مراقبت پوست', shortLabel: 'زیبایی', description: 'مراقبت از پوست و مو.' },
    ],
    products: [],
    orders: [],
    articles: [],
    reviews: [],
    coupons: [
      {
        id: 'cpn-welcome',
        code: 'WELCOME5',
        percent: 5,
        maxUses: 100,
        usedCount: 0,
        active: true,
        createdAt: new Date().toISOString(),
      },
    ],
    restockAlerts: [],
    priceLogs: [],
    analytics: {
      productViews: {},
      whatsappClicks: {},
      telegramClicks: {},
      addToCartCount: {},
      searchQueries: {},
    },
    settings: {
      brandName: 'باربی باش',
      announcementEnabled: true,
      announcementText: 'تخفیف سراسری ۱۵٪ روی تمامی محصولات · ارسال رایگان سفارش‌های بالای ۵,۰۰۰,۰۰۰ تومان',
      heroKicker: 'فروشگاه تخصصی مکمل‌های لاغری و تناسب اندام',
      heroTitle: 'انتخاب هوشمند و مطمئن مکمل‌های لاغری با مشاوره تخصصی',
      heroSubtitle: 'مشخصات کامل، قیمت‌گذاری شفاف، مقایسه تخصصی و ثبت سفارش آسان با کد رهگیری.',
      globalDiscount: 15,
      freeShippingThreshold: 5000000,
      shippingFee: 180000,
      supportPhone: '09307167748',
      whatsappNumber: '989307167748',
      instagramHandle: '@barbibash.official',
      telegramHandle: '@barbibash2427',
      workingHours: 'همه‌روزه ۹ صبح تا ۹ شب · واتساپ و تلگرام',
    },
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function readStore(): StoreSchema {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    const initial = createInitialStore();
    writeStore(initial);
    return initial;
  }
  const raw = fs.readFileSync(STORE_FILE, 'utf-8');
  return ensureArrays(JSON.parse(raw) as StoreSchema);
}

function atomicWriteJson(targetFile: string, data: unknown) {
  ensureDataDir();
  const tmpFile = `${targetFile}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, targetFile);
}

function writeStore(store: StoreSchema) {
  atomicWriteJson(STORE_FILE, store);
}

function recordPriceLog(
  store: StoreSchema,
  product: Product,
  oldPrice: number,
  newPrice: number,
  reason: string
) {
  if (oldPrice === newPrice) return;
  store.priceLogs.unshift({
    id: `plog-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    productId: product.id,
    productName: product.name,
    oldPrice,
    newPrice,
    reason,
    createdAt: new Date().toISOString(),
  });
  if (store.priceLogs.length > 200) {
    store.priceLogs = store.priceLogs.slice(0, 200);
  }
}

function csvEscape(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

function publicSettings(store: StoreSchema) {
  return {
    ...store.settings,
    telegramNotifyConfigured: Boolean(store.telegramBotToken && store.telegramChatId),
  };
}

async function notifyTelegramOrder(store: StoreSchema, order: Order) {
  if (!store.telegramBotToken || !store.telegramChatId) return;
  try {
    const summary = [
      `سفارش جدید باربی باش: ${order.trackingCode}`,
      `مشتری: ${order.customerName} (${order.phone})`,
      `شهر: ${order.city}`,
      `مبلغ کل: ${order.total.toLocaleString('en-US')} تومان`,
      `اقلام: ${order.items.map((i) => `${i.name} ×${i.quantity}`).join('، ')}`,
    ].join('\n');
    await fetch(`https://api.telegram.org/bot${store.telegramBotToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: store.telegramChatId,
        text: summary,
      }),
    });
  } catch (err) {
    console.error('Telegram order notify failed:', err);
  }
}

// Persistent admin sessions (survives server restarts) & login rate limiter
const adminSessions = new Map<string, number>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

function loadSessions() {
  try {
    if (!fs.existsSync(SESSIONS_FILE)) return;
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const now = Date.now();
    let pruned = false;
    for (const [token, expires] of Object.entries(parsed || {})) {
      if (typeof expires === 'number' && expires > now) {
        adminSessions.set(token, expires);
      } else {
        pruned = true;
      }
    }
    if (pruned) saveSessions();
  } catch {
    // ignore corrupt session file; admin can re-login cleanly
  }
}

function saveSessions() {
  const now = Date.now();
  const obj: Record<string, number> = {};
  for (const [token, expires] of adminSessions.entries()) {
    if (expires > now) {
      obj[token] = expires;
    } else {
      adminSessions.delete(token);
    }
  }
  try {
    atomicWriteJson(SESSIONS_FILE, obj);
  } catch (err) {
    console.error('Failed to persist admin sessions:', err);
  }
}

function extractToken(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

function isAdminAuthenticated(req: express.Request): boolean {
  const token = extractToken(req);
  if (!token) return false;
  const expiresAt = adminSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    adminSessions.delete(token);
    saveSessions();
    return false;
  }
  return true;
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ error: 'برای انجام این عملیات ابتدا وارد پنل مدیریت شوید.' });
    return;
  }
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function toPersianDigitsServer(input: string | number): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/\d/g, (d) => map[Number(d)]);
}

function formatTomanServer(value: number): string {
  return `${toPersianDigitsServer(Math.round(value).toLocaleString('en-US'))} تومان`;
}

function buildAnnouncementText(discountPercent: number, freeShippingThreshold: number): string {
  const parts: string[] = [];
  if (discountPercent > 0) {
    parts.push(`تخفیف سراسری ${toPersianDigitsServer(discountPercent)}٪ روی تمامی محصولات`);
  }
  if (freeShippingThreshold > 0) {
    parts.push(`ارسال رایگان سفارش‌های بالای ${formatTomanServer(freeShippingThreshold)}`);
  } else {
    parts.push('ارسال رایگان به سراسر کشور');
  }
  return parts.join(' · ');
}

function applyGlobalDiscountToStore(store: StoreSchema, percent: number, now: string) {
  for (const product of store.products) {
    const oldPrice = product.price;
    const basePrice =
      product.compareAtPrice && product.compareAtPrice > product.price
        ? product.compareAtPrice
        : product.price;
    if (percent === 0) {
      product.price = basePrice;
      product.compareAtPrice = undefined;
    } else {
      product.compareAtPrice = basePrice;
      product.price = Math.round((basePrice * (1 - percent / 100)) / 1000) * 1000;
    }
    product.updatedAt = now;
    if (oldPrice !== product.price) {
      recordPriceLog(store, product, oldPrice, product.price, `تخفیف سراسری ${percent}%`);
    }
  }
  store.settings.globalDiscount = percent;
}

function parseAiJson<T>(raw?: string): T {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('پاسخ خالی از سرویس هوش مصنوعی دریافت شد.');
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('ساختار پاسخ هوش مصنوعی معتبر نبود.');
  }
}

function sanitizeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return undefined;
}

async function startServer() {
  ensureDataDir();
  readStore();
  loadSessions();

  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Dynamic SEO sitemap.xml & robots.txt
  app.get('/robots.txt', (req, res) => {
    const base = `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const store = readStore();
    const base = `${req.protocol}://${req.get('host')}`;
    const today = new Date().toISOString().split('T')[0];
    const urls = [
      { loc: `${base}/`, priority: '1.0' },
      ...store.products
        .filter((p) => p.published !== false)
        .map((p) => ({ loc: `${base}/?product=${encodeURIComponent(p.id)}`, priority: '0.9' })),
      ...store.articles.map((a) => ({
        loc: `${base}/?article=${encodeURIComponent(a.id)}`,
        priority: '0.8',
      })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`
      )
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public bootstrap data (published products only unless admin requests full)
  app.get('/api/bootstrap', (req, res) => {
    const store = readStore();
    const includeDrafts = isAdminAuthenticated(req);
    const products = includeDrafts
      ? store.products
      : store.products.filter((p) => p.published !== false);

    res.json({
      products,
      categories: store.categories,
      articles: store.articles,
      reviews: store.reviews.filter((r) => r.approved),
      settings: publicSettings(store),
      storageMode: 'file',
    });
  });

  // Public analytics event tracker (no Firebase, lightweight local JSON counters)
  app.post('/api/analytics/event', (req, res) => {
    const store = readStore();
    const analytics = ensureAnalytics(store);
    const type = String(req.body?.type || '');
    const key = String(req.body?.key || '').trim().slice(0, 80);
    if (!key) {
      res.status(400).json({ ok: false });
      return;
    }

    if (type === 'view') {
      analytics.productViews[key] = (analytics.productViews[key] || 0) + 1;
    } else if (type === 'whatsapp') {
      analytics.whatsappClicks[key] = (analytics.whatsappClicks[key] || 0) + 1;
    } else if (type === 'telegram') {
      analytics.telegramClicks[key] = (analytics.telegramClicks[key] || 0) + 1;
    } else if (type === 'cart') {
      analytics.addToCartCount[key] = (analytics.addToCartCount[key] || 0) + 1;
    } else if (type === 'search') {
      analytics.searchQueries[key] = (analytics.searchQueries[key] || 0) + 1;
    } else {
      res.status(400).json({ ok: false });
      return;
    }
    writeStore(store);
    res.json({ ok: true });
  });

  // Public coupon validation
  app.post('/api/coupons/validate', (req, res) => {
    const store = readStore();
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'کد تخفیف را وارد کنید.' });
      return;
    }
    const coupon = store.coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!coupon) {
      res.status(404).json({ error: 'کد تخفیف معتبر نیست یا غیرفعال شده است.' });
      return;
    }
    if (coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ error: 'ظرفیت استفاده از این کد تخفیف تکمیل شده است.' });
      return;
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'تاریخ اعتبار این کد تخفیف به پایان رسیده است.' });
      return;
    }
    res.json({ code: coupon.code, percent: coupon.percent });
  });

  // Public restock alert signup
  app.post('/api/restock-alerts', (req, res) => {
    const store = readStore();
    const productId = String(req.body?.productId || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const product = store.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'محصول یافت نشد.' });
      return;
    }
    if (phone.length < 10) {
      res.status(400).json({ error: 'شماره موبایل معتبر وارد کنید.' });
      return;
    }
    const duplicate = store.restockAlerts.find(
      (a) => a.productId === productId && a.phone === phone && !a.notified
    );
    if (!duplicate) {
      store.restockAlerts.unshift({
        id: `alt-${Date.now()}`,
        productId: product.id,
        productName: product.name,
        phone,
        notified: false,
        createdAt: new Date().toISOString(),
      });
      writeStore(store);
    }
    res.status(201).json({ ok: true });
  });

  // Public review submission (moderated before appearing)
  app.post('/api/reviews', (req, res) => {
    const store = readStore();
    const productId = String(req.body?.productId || '').trim();
    const authorName = String(req.body?.authorName || '').trim();
    const comment = String(req.body?.comment || '').trim();
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));

    if (!store.products.some((p) => p.id === productId)) {
      res.status(404).json({ error: 'محصول یافت نشد.' });
      return;
    }
    if (authorName.length < 2 || comment.length < 5) {
      res.status(400).json({ error: 'لطفاً نام و متن نظر خود را کامل بنویسید.' });
      return;
    }

    const review: Review = {
      id: `rev-${Date.now()}`,
      productId,
      authorName,
      rating,
      comment,
      approved: false,
      createdAt: new Date().toISOString(),
    };
    store.reviews.unshift(review);
    writeStore(store);
    res.status(201).json({ ok: true, message: 'نظر شما ثبت شد و پس از تایید مدیر نمایش داده می‌شود.' });
  });

  // Public order creation (supports coupon & referral source)
  app.post('/api/orders', (req, res) => {
    const store = readStore();
    const body = req.body || {};

    const customerName = String(body.customerName || '').trim();
    const phone = String(body.phone || '').trim();
    const city = String(body.city || '').trim();
    const address = String(body.address || '').trim();
    const postalCode = String(body.postalCode || '').trim();
    const referralSource = String(body.referralSource || '').trim();
    const notes = String(body.notes || '').trim();
    const couponCode = String(body.couponCode || '').trim().toUpperCase();
    const paymentMethod =
      body.paymentMethod === 'card' || body.paymentMethod === 'consult' ? body.paymentMethod : 'cod';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (customerName.length < 2 || phone.length < 8 || city.length < 2 || address.length < 5) {
      res.status(400).json({ error: 'لطفاً نام، شماره تماس، شهر و نشانی دقیق را کامل وارد کنید.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'سبد خرید شما خالی است.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    let subtotal = 0;

    for (const rawItem of rawItems) {
      const product = store.products.find((p) => p.id === rawItem.productId);
      if (!product) {
        res.status(400).json({ error: 'یکی از محصولات سبد خرید دیگر موجود نیست.' });
        return;
      }
      const quantity = Math.max(1, Math.min(50, Math.floor(Number(rawItem.quantity) || 1)));
      if (!product.inStock || product.stock < quantity) {
        res.status(400).json({ error: `موجودی «${product.name}» برای این تعداد کافی نیست.` });
        return;
      }

      let unitPrice = product.price;
      let variantLabel: string | undefined;
      if (rawItem.variantId && Array.isArray(product.variants)) {
        const variant = product.variants.find((v) => v.id === rawItem.variantId);
        if (variant) {
          unitPrice = variant.price;
          variantLabel = variant.label;
        }
      }

      product.stock = Math.max(0, product.stock - quantity);
      product.inStock = product.stock > 0;
      product.updatedAt = new Date().toISOString();

      orderItems.push({
        productId: product.id,
        name: product.name,
        variantLabel,
        quantity,
        unitPrice,
      });
      subtotal += unitPrice * quantity;
    }

    let discountAmount = 0;
    let appliedCoupon: string | undefined;
    if (couponCode) {
      const coupon = store.coupons.find(
        (c) =>
          c.code.toUpperCase() === couponCode &&
          c.active &&
          c.usedCount < c.maxUses &&
          (!c.expiresAt || new Date(c.expiresAt).getTime() >= Date.now())
      );
      if (coupon) {
        discountAmount = Math.round((subtotal * coupon.percent) / 100 / 1000) * 1000;
        coupon.usedCount += 1;
        appliedCoupon = coupon.code;
      }
    }

    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const shippingFee =
      afterDiscount >= store.settings.freeShippingThreshold ? 0 : store.settings.shippingFee;
    const total = afterDiscount + shippingFee;
    const trackingCode = `BB-${store.nextOrderNum}`;
    store.nextOrderNum += 1;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      trackingCode,
      customerName,
      phone,
      city,
      address,
      postalCode: postalCode || undefined,
      referralSource: referralSource || undefined,
      paymentMethod,
      notes: notes || undefined,
      couponCode: appliedCoupon,
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      items: orderItems,
      subtotal,
      shippingFee,
      total,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    store.orders.unshift(newOrder);
    writeStore(store);

    // Optional async Telegram order alert (never blocks response)
    void notifyTelegramOrder(store, newOrder);

    res.status(201).json(newOrder);
  });

  // Public order tracking (now returns postalTrackingNumber too)
  app.get('/api/orders/track/:code', (req, res) => {
    const store = readStore();
    const code = String(req.params.code || '').trim().toUpperCase();
    const phone = String(req.query.phone || '').trim();

    const order = store.orders.find((o) => o.trackingCode.toUpperCase() === code);
    if (!order) {
      res.status(404).json({ error: 'سفارشی با این کد رهگیری پیدا نشد.' });
      return;
    }
    if (phone && !order.phone.endsWith(phone.slice(-4))) {
      res.status(404).json({ error: 'شماره تماس با این کد رهگیری مطابقت ندارد.' });
      return;
    }
    res.json({
      trackingCode: order.trackingCode,
      customerName: order.customerName,
      city: order.city,
      status: order.status,
      postalTrackingNumber: order.postalTrackingNumber,
      items: order.items,
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      shippingFee: order.shippingFee,
      total: order.total,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt,
    });
  });

  // Admin auth routes with rate limiting
  app.post('/api/admin/login', (req, res) => {
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const rec = loginAttempts.get(ip);
    if (rec && now < rec.resetAt && rec.count >= 8) {
      res.status(429).json({
        error: 'تعداد تلاش‌های ورود بیش از حد مجاز بوده است. لطفاً چند دقیقه دیگر دوباره تلاش کنید.',
      });
      return;
    }

    const store = readStore();
    const password = String(req.body?.password || '');
    if (!password) {
      res.status(400).json({ error: 'رمز عبور را وارد کنید.' });
      return;
    }
    const ok = verifyPassword(password, store.adminPasswordSalt, store.adminPasswordHash);
    if (!ok) {
      const nextCount = rec && now < rec.resetAt ? rec.count + 1 : 1;
      loginAttempts.set(ip, { count: nextCount, resetAt: now + 10 * 60 * 1000 });
      res.status(401).json({ error: 'رمز عبور اشتباه است.' });
      return;
    }
    loginAttempts.delete(ip);
    const token = crypto.randomBytes(32).toString('hex');
    adminSessions.set(token, now + SESSION_TTL_MS);
    saveSessions();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractToken(req);
    if (token) {
      adminSessions.delete(token);
      saveSessions();
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/me', (req, res) => {
    res.json({ authenticated: isAdminAuthenticated(req) });
  });

  app.post('/api/admin/password', requireAdmin, (req, res) => {
    const store = readStore();
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!verifyPassword(currentPassword, store.adminPasswordSalt, store.adminPasswordHash)) {
      res.status(400).json({ error: 'رمز عبور فعلی صحیح نیست.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    store.adminPasswordSalt = salt;
    store.adminPasswordHash = hash;
    writeStore(store);
    // Keep only the current session active after a password change
    const currentToken = extractToken(req);
    const currentExp = currentToken ? adminSessions.get(currentToken) : undefined;
    adminSessions.clear();
    if (currentToken && currentExp) {
      adminSessions.set(currentToken, currentExp);
    }
    saveSessions();
    res.json({ ok: true });
  });

  // Admin: image upload
  app.post('/api/upload', requireAdmin, (req, res) => {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'فرمت تصویر مجاز نیست. از PNG، JPG یا WebP استفاده کنید.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'حجم تصویر نباید بیشتر از ۵ مگابایت باشد.' });
      return;
    }
    ensureDataDir();
    const filename = `product-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Admin: products CRUD + duplicate + bulk pricing
  app.post('/api/products', requireAdmin, (req, res) => {
    const store = readStore();
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const price = Number(b.price);
    const category = b.category as CategoryId;
    const validCategories: CategoryId[] = ['slim', 'fatburn', 'detox', 'beauty', 'body', 'metabolism'];

    if (name.length < 2) {
      res.status(400).json({ error: 'نام محصول باید حداقل ۲ حرف باشد.' });
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      res.status(400).json({ error: 'قیمت محصول معتبر نیست.' });
      return;
    }
    if (!validCategories.includes(category)) {
      res.status(400).json({ error: 'دسته‌بندی نامعتبر است.' });
      return;
    }

    const stock = Math.max(0, Math.floor(Number(b.stock) || 0));
    const compareAtPrice = Number(b.compareAtPrice);
    const gallery = Array.isArray(b.gallery)
      ? b.gallery
          .map((u: unknown) => sanitizeImageUrl(String(u)))
          .filter((u: string | undefined): u is string => Boolean(u))
      : [];
    const mainImage = sanitizeImageUrl(b.imageUrl) || gallery[0];

    const newProduct: Product = {
      id: `prod-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      sku: String(b.sku || `BB-${Math.floor(200 + Math.random() * 799)}`).trim(),
      name,
      category,
      shortDescription: String(b.shortDescription || '').trim() || name,
      description: String(b.description || '').trim() || String(b.shortDescription || '').trim(),
      price: Math.round(price),
      compareAtPrice:
        Number.isFinite(compareAtPrice) && compareAtPrice > price ? Math.round(compareAtPrice) : undefined,
      stock,
      inStock: typeof b.inStock === 'boolean' ? b.inStock : stock > 0,
      published: typeof b.published === 'boolean' ? b.published : true,
      featured: Boolean(b.featured),
      tags: Array.isArray(b.tags)
        ? Array.from(new Set<string>(b.tags.map((t: unknown) => String(t).trim()).filter(Boolean)))
        : String(b.tag || '').trim()
          ? [String(b.tag).trim()]
          : [],
      tag: Array.isArray(b.tags)
        ? String(b.tags.find((t: unknown) => String(t).trim()) || '').trim() || undefined
        : String(b.tag || '').trim() || undefined,
      keywords: Array.isArray(b.keywords)
        ? Array.from(new Set<string>(b.keywords.map((k: unknown) => String(k).trim()).filter(Boolean))).slice(0, 12)
        : undefined,
      vesselTheme: b.vesselTheme || 'emerald-bottle',
      imageUrl: mainImage,
      gallery: gallery.length > 0 ? gallery : mainImage ? [mainImage] : undefined,
      origin: String(b.origin || '').trim() || undefined,
      packCount: String(b.packCount || '').trim() || undefined,
      benefits: Array.isArray(b.benefits)
        ? b.benefits.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      ingredients: Array.isArray(b.ingredients)
        ? b.ingredients.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      usage: String(b.usage || '').trim() || 'مطابق دستور مندرج روی بسته‌بندی مصرف شود.',
      safetyNote:
        String(b.safetyNote || '').trim() ||
        'در دوران بارداری، شیردهی یا مصرف داروهای خاص پیش از استفاده با پزشک مشورت کنید.',
      seoMeta: String(b.seoMeta || '').trim() || undefined,
      faqs: Array.isArray(b.faqs)
        ? b.faqs
            .filter(
              (f: unknown): f is ProductFaq =>
                Boolean(f) &&
                typeof f === 'object' &&
                typeof (f as ProductFaq).question === 'string' &&
                typeof (f as ProductFaq).answer === 'string'
            )
            .map((f: ProductFaq) => ({ question: f.question.trim(), answer: f.answer.trim() }))
            .filter((f: ProductFaq) => f.question && f.answer)
        : undefined,
      variants: Array.isArray(b.variants) && b.variants.length > 0 ? b.variants : undefined,
      updatedAt: new Date().toISOString(),
    };

    store.products.unshift(newProduct);
    writeStore(store);
    res.status(201).json(newProduct);
  });

  app.post('/api/products/:id/duplicate', requireAdmin, (req, res) => {
    const store = readStore();
    const original = store.products.find((p) => p.id === req.params.id);
    if (!original) {
      res.status(404).json({ error: 'محصول یافت نشد.' });
      return;
    }
    const copy: Product = {
      ...original,
      id: `prod-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      sku: `${original.sku}-COPY`,
      name: `${original.name} (کپی)`,
      published: false,
      updatedAt: new Date().toISOString(),
    };
    store.products.unshift(copy);
    writeStore(store);
    res.status(201).json(copy);
  });

  app.patch('/api/products/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'محصول یافت نشد.' });
      return;
    }

    const b = req.body || {};
    const oldPrice = product.price;

    if (typeof b.name === 'string' && b.name.trim().length >= 2) product.name = b.name.trim();
    if (typeof b.sku === 'string' && b.sku.trim()) product.sku = b.sku.trim();
    if (['slim', 'fatburn', 'detox', 'beauty', 'body', 'metabolism'].includes(b.category)) {
      product.category = b.category;
    }
    if (typeof b.shortDescription === 'string') product.shortDescription = b.shortDescription.trim();
    if (typeof b.description === 'string') product.description = b.description.trim();
    if (b.price !== undefined) {
      const nextPrice = Number(b.price);
      if (!Number.isFinite(nextPrice) || nextPrice < 0) {
        res.status(400).json({ error: 'قیمت وارد شده معتبر نیست.' });
        return;
      }
      product.price = Math.round(nextPrice);
      recordPriceLog(store, product, oldPrice, product.price, 'ویرایش دستی قیمت');
    }
    if (b.compareAtPrice !== undefined) {
      const cmp = Number(b.compareAtPrice);
      product.compareAtPrice = Number.isFinite(cmp) && cmp > product.price ? Math.round(cmp) : undefined;
    }
    if (b.stock !== undefined) {
      const nextStock = Math.max(0, Math.floor(Number(b.stock) || 0));
      product.stock = nextStock;
      if (typeof b.inStock !== 'boolean') {
        product.inStock = nextStock > 0;
      }
    }
    if (typeof b.inStock === 'boolean') product.inStock = b.inStock;
    if (typeof b.published === 'boolean') product.published = b.published;
    if (typeof b.featured === 'boolean') product.featured = b.featured;
    if (Array.isArray(b.tags)) {
      const cleanedTags: string[] = Array.from(
        new Set<string>(b.tags.map((t: unknown) => String(t).trim()).filter(Boolean))
      );
      product.tags = cleanedTags;
      product.tag = cleanedTags[0] || undefined;
    } else if (b.tag !== undefined) {
      const single = String(b.tag || '').trim();
      product.tag = single || undefined;
      product.tags = single ? [single] : [];
    }
    if (Array.isArray(b.keywords)) {
      product.keywords = Array.from(
        new Set<string>(b.keywords.map((k: unknown) => String(k).trim()).filter(Boolean))
      ).slice(0, 12);
    }
    if (b.vesselTheme) product.vesselTheme = b.vesselTheme;
    if (b.imageUrl !== undefined) {
      product.imageUrl = sanitizeImageUrl(b.imageUrl);
    }
    if (Array.isArray(b.gallery)) {
      product.gallery = b.gallery
        .map((u: unknown) => sanitizeImageUrl(String(u)))
        .filter((u: string | undefined): u is string => Boolean(u));
    }
    if (b.origin !== undefined) product.origin = String(b.origin || '').trim() || undefined;
    if (b.packCount !== undefined) product.packCount = String(b.packCount || '').trim() || undefined;
    if (Array.isArray(b.benefits)) {
      product.benefits = b.benefits.map((s: unknown) => String(s).trim()).filter(Boolean);
    }
    if (Array.isArray(b.ingredients)) {
      product.ingredients = b.ingredients.map((s: unknown) => String(s).trim()).filter(Boolean);
    }
    if (typeof b.usage === 'string') product.usage = b.usage.trim();
    if (typeof b.safetyNote === 'string') product.safetyNote = b.safetyNote.trim();
    if (typeof b.seoMeta === 'string') product.seoMeta = b.seoMeta.trim() || undefined;
    if (Array.isArray(b.faqs)) {
      product.faqs = b.faqs
        .filter(
          (f: unknown): f is ProductFaq =>
            Boolean(f) &&
            typeof f === 'object' &&
            typeof (f as ProductFaq).question === 'string' &&
            typeof (f as ProductFaq).answer === 'string'
        )
        .map((f: ProductFaq) => ({ question: f.question.trim(), answer: f.answer.trim() }))
        .filter((f: ProductFaq) => f.question && f.answer);
    }
    if (b.variants !== undefined) {
      product.variants = Array.isArray(b.variants)
        ? b.variants
            .filter(
              (v: unknown): v is { id?: string; label: string; price: number; compareAtPrice?: number } =>
                Boolean(v) &&
                typeof v === 'object' &&
                typeof (v as { label?: unknown }).label === 'string' &&
                String((v as { label: string }).label).trim().length > 0 &&
                Number.isFinite(Number((v as { price?: unknown }).price)) &&
                Number((v as { price: number }).price) >= 0
            )
            .map((v: { id?: string; label: string; price: number; compareAtPrice?: number }, idx: number) => {
              const priceVal = Math.round(Number(v.price));
              const cmpVal = Number(v.compareAtPrice);
              return {
                id: String(v.id || `var-${idx}-${crypto.randomBytes(2).toString('hex')}`).trim(),
                label: String(v.label).trim(),
                price: priceVal,
                compareAtPrice:
                  Number.isFinite(cmpVal) && cmpVal > priceVal ? Math.round(cmpVal) : undefined,
              };
            })
        : undefined;
      if (product.variants && product.variants.length === 0) {
        product.variants = undefined;
      }
    }

    product.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json(product);
  });

  app.delete('/api/products/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const index = store.products.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'محصول یافت نشد.' });
      return;
    }
    store.products.splice(index, 1);
    writeStore(store);
    res.json({ ok: true });
  });

  // Admin: bulk category price adjustment
  app.post('/api/admin/bulk-price', requireAdmin, (req, res) => {
    const store = readStore();
    const category = String(req.body?.category || 'all');
    const percentDelta = Number(req.body?.percentDelta);
    if (!Number.isFinite(percentDelta) || percentDelta < -60 || percentDelta > 100) {
      res.status(400).json({ error: 'درصد تغییر قیمت باید بین -۶۰ تا +۱۰۰ باشد.' });
      return;
    }
    let updatedCount = 0;
    const now = new Date().toISOString();
    for (const product of store.products) {
      if (category !== 'all' && product.category !== category) continue;
      const oldPrice = product.price;
      const nextPrice = Math.max(0, Math.round((oldPrice * (1 + percentDelta / 100)) / 1000) * 1000);
      product.price = nextPrice;
      if (product.compareAtPrice && product.compareAtPrice > oldPrice) {
        product.compareAtPrice = Math.round((product.compareAtPrice * (1 + percentDelta / 100)) / 1000) * 1000;
      }
      if (Array.isArray(product.variants) && product.variants.length > 0) {
        product.variants = product.variants.map((v) => ({
          ...v,
          price: Math.max(0, Math.round((v.price * (1 + percentDelta / 100)) / 1000) * 1000),
          compareAtPrice:
            v.compareAtPrice && v.compareAtPrice > v.price
              ? Math.round((v.compareAtPrice * (1 + percentDelta / 100)) / 1000) * 1000
              : undefined,
        }));
      }
      product.updatedAt = now;
      recordPriceLog(store, product, oldPrice, nextPrice, `تغییر گروهی ${percentDelta > 0 ? '+' : ''}${percentDelta}%`);
      updatedCount += 1;
    }
    writeStore(store);
    res.json({ ok: true, updatedCount });
  });

  // Admin: global discount (auto-syncs announcement banner title)
  app.post('/api/admin/global-discount', requireAdmin, (req, res) => {
    const store = readStore();
    const rawPct = Number(req.body?.percent);
    if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 80) {
      res.status(400).json({ error: 'درصد تخفیف سراسری باید بین ۰ تا ۸۰ باشد.' });
      return;
    }
    const percent = Math.round(rawPct);
    const now = new Date().toISOString();

    applyGlobalDiscountToStore(store, percent, now);
    store.settings.announcementText =
      typeof req.body?.announcementText === 'string' && req.body.announcementText.trim()
        ? req.body.announcementText.trim()
        : buildAnnouncementText(percent, store.settings.freeShippingThreshold);
    writeStore(store);
    res.json({
      ok: true,
      globalDiscount: percent,
      announcementText: store.settings.announcementText,
    });
  });

  // Admin: merge duplicate products keeping the highest price
  app.post('/api/admin/merge-duplicates', requireAdmin, (_req, res) => {
    const store = readStore();
    const norm = (s: string) =>
      String(s || '')
        .toLowerCase()
        .replace(/[\s\-_()‌]+/g, '')
        .replace(/پ/g, 'ب')
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک');
    const groups = new Map<string, Product[]>();
    for (const p of store.products) {
      const key = `${norm(p.name)}|${norm(p.packCount || '')}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(p);
    }
    const merged: Product[] = [];
    let mergedCount = 0;
    for (const list of groups.values()) {
      if (list.length === 1) {
        merged.push(list[0]);
        continue;
      }
      list.sort((a, b) => (b.price || 0) - (a.price || 0));
      const winner = { ...list[0] };
      winner.stock = Math.max(...list.map((x) => x.stock || 0));
      winner.inStock = winner.stock > 0 || list.some((x) => x.inStock);
      winner.featured = list.some((x) => x.featured);
      const tagSet = new Set<string>();
      const kwSet = new Set<string>();
      const galSet = new Set<string>();
      for (const item of list) {
        if (Array.isArray(item.tags)) item.tags.forEach((t) => tagSet.add(t));
        if (item.tag) tagSet.add(item.tag);
        if (Array.isArray(item.keywords)) item.keywords.forEach((k) => kwSet.add(k));
        if (Array.isArray(item.gallery)) item.gallery.forEach((g) => galSet.add(g));
        if (item.imageUrl) galSet.add(item.imageUrl);
      }
      winner.tags = [...tagSet];
      winner.tag = winner.tags[0] || undefined;
      if (kwSet.size > 0) winner.keywords = [...kwSet].slice(0, 12);
      if (galSet.size > 0) {
        winner.gallery = [...galSet];
        winner.imageUrl = winner.imageUrl || winner.gallery[0];
      }
      winner.updatedAt = new Date().toISOString();
      merged.push(winner);
      mergedCount += list.length - 1;
    }
    store.products = merged;
    writeStore(store);
    res.json({ ok: true, mergedCount, remainingCount: store.products.length });
  });

  // Admin: manually merge selected products into one product with selectable variants (e.g. 30-count & 60-count) or highest price
  app.post('/api/admin/merge-products', requireAdmin, (req, res) => {
    const store = readStore();
    const rawIds: unknown[] = Array.isArray(req.body?.productIds) ? req.body.productIds : [];
    const productIds: string[] = Array.from(
      new Set<string>(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
    );
    if (productIds.length < 2) {
      res.status(400).json({ error: 'برای ادغام، حداقل ۲ محصول را انتخاب کنید.' });
      return;
    }

    const selected = productIds
      .map((id) => store.products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));

    if (selected.length < 2) {
      res.status(404).json({ error: 'محصولات انتخاب‌شده برای ادغام یافت نشدند.' });
      return;
    }

    const mode: 'variants' | 'highest' = req.body?.mode === 'highest' ? 'highest' : 'variants';
    const requestedPrimaryId = String(req.body?.primaryId || '').trim();
    const requestedName = String(req.body?.mergedName || '').trim();
    const variantLabels =
      req.body?.variantLabels && typeof req.body.variantLabels === 'object'
        ? (req.body.variantLabels as Record<string, string>)
        : {};

    const sortedByPriceAsc = [...selected].sort((a, b) => (a.price || 0) - (b.price || 0));
    const sortedByPriceDesc = [...selected].sort((a, b) => (b.price || 0) - (a.price || 0));
    const baseWinner =
      selected.find((p) => p.id === requestedPrimaryId) ||
      (mode === 'highest' ? sortedByPriceDesc[0] : sortedByPriceAsc[0]);

    const winner: Product = { ...baseWinner };
    if (requestedName.length >= 2) {
      winner.name = requestedName;
    }

    // Merge tags, keywords, gallery, benefits, ingredients, faqs
    const tagSet = new Set<string>();
    const kwSet = new Set<string>();
    const galSet = new Set<string>();
    const benefitSet = new Set<string>();
    const ingSet = new Set<string>();
    const faqMap = new Map<string, ProductFaq>();

    for (const item of selected) {
      if (Array.isArray(item.tags)) item.tags.forEach((t) => { const c = String(t).trim(); if (c) tagSet.add(c); });
      if (item.tag && item.tag.trim()) tagSet.add(item.tag.trim());
      if (Array.isArray(item.keywords)) item.keywords.forEach((k) => { const c = String(k).trim(); if (c) kwSet.add(c); });
      if (Array.isArray(item.gallery)) item.gallery.forEach((g) => { if (g) galSet.add(g); });
      if (item.imageUrl) galSet.add(item.imageUrl);
      if (Array.isArray(item.benefits)) item.benefits.forEach((b) => { const c = String(b).trim(); if (c) benefitSet.add(c); });
      if (Array.isArray(item.ingredients)) item.ingredients.forEach((i) => { const c = String(i).trim(); if (c) ingSet.add(c); });
      if (Array.isArray(item.faqs)) {
        item.faqs.forEach((f) => {
          if (f?.question && !faqMap.has(f.question.trim())) {
            faqMap.set(f.question.trim(), { question: f.question.trim(), answer: String(f.answer || '').trim() });
          }
        });
      }
    }

    winner.tags = Array.from(tagSet);
    winner.tag = winner.tags[0] || undefined;
    winner.keywords = kwSet.size > 0 ? Array.from(kwSet).slice(0, 12) : winner.keywords;
    if (galSet.size > 0) {
      winner.gallery = Array.from(galSet);
      winner.imageUrl = baseWinner.imageUrl || winner.gallery[0];
    }
    if (benefitSet.size > 0) winner.benefits = Array.from(benefitSet).slice(0, 8);
    if (ingSet.size > 0) winner.ingredients = Array.from(ingSet);
    if (faqMap.size > 0) winner.faqs = Array.from(faqMap.values()).slice(0, 6);
    winner.featured = selected.some((x) => x.featured);
    winner.published = selected.some((x) => x.published !== false);

    if (mode === 'highest') {
      winner.price = Math.max(...selected.map((x) => x.price || 0));
      const highestWithCompare = sortedByPriceDesc.find(
        (x) => x.compareAtPrice && x.compareAtPrice > winner.price
      );
      winner.compareAtPrice = highestWithCompare?.compareAtPrice;
      winner.stock = Math.max(...selected.map((x) => x.stock || 0));
      winner.inStock = winner.stock > 0 || selected.some((x) => x.inStock);
      winner.variants = undefined;
    } else {
      const nextVariants: Array<{ id: string; label: string; price: number; compareAtPrice?: number }> = [];
      for (const item of sortedByPriceAsc) {
        if (Array.isArray(item.variants) && item.variants.length > 0) {
          for (const v of item.variants) {
            nextVariants.push({
              id: String(v.id || `var-${crypto.randomBytes(2).toString('hex')}`),
              label: String(v.label).trim(),
              price: Math.round(Number(v.price) || item.price),
              compareAtPrice:
                v.compareAtPrice && v.compareAtPrice > v.price ? Math.round(v.compareAtPrice) : undefined,
            });
          }
        } else {
          const customLabel = String(variantLabels[item.id] || '').trim();
          const label = customLabel || item.packCount || item.name;
          nextVariants.push({
            id: `var-${item.id}`,
            label,
            price: Math.round(item.price),
            compareAtPrice:
              item.compareAtPrice && item.compareAtPrice > item.price
                ? Math.round(item.compareAtPrice)
                : undefined,
          });
        }
      }
      nextVariants.sort((a, b) => a.price - b.price);
      winner.variants = nextVariants;
      winner.price = nextVariants[0].price;
      winner.compareAtPrice = nextVariants[0].compareAtPrice;
      winner.stock = selected.reduce((sum, x) => sum + Math.max(0, x.stock || 0), 0);
      winner.inStock = winner.stock > 0 || selected.some((x) => x.inStock);
      const uniquePackLabels = Array.from(new Set(nextVariants.map((v) => v.label)));
      winner.packCount = uniquePackLabels.slice(0, 3).join(' / ');
    }

    winner.updatedAt = new Date().toISOString();
    const removedIds = selected.filter((p) => p.id !== winner.id).map((p) => p.id);
    const removedSet = new Set(removedIds);

    store.products = store.products
      .filter((p) => !removedSet.has(p.id))
      .map((p) => (p.id === winner.id ? winner : p));

    writeStore(store);
    res.json({ ok: true, mergedProduct: winner, removedIds });
  });

  // Admin: bulk AI keyword generator for products
  app.post('/api/ai/generate-keywords', requireAdmin, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'کلید GEMINI_API_KEY در تنظیمات سرور (Secrets) یافت نشد.' });
      return;
    }
    const mode = req.body?.mode === 'all' ? 'all' : 'missing';
    const store = readStore();
    const targets = store.products.filter(
      (p) => mode === 'all' || !Array.isArray(p.keywords) || p.keywords.length === 0
    );
    if (targets.length === 0) {
      res.json({ ok: true, updatedCount: 0 });
      return;
    }

    let updatedCount = 0;
    try {
      for (let i = 0; i < targets.length; i += 12) {
        const batch = targets.slice(i, i + 12);
        const input = batch.map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          origin: p.origin || '',
          packCount: p.packCount || '',
          shortDescription: p.shortDescription,
        }));
        const interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'تو متخصص سئو فارسی فروشگاه مکمل‌های لاغری و تناسب اندام «باربی باش» هستی. برای هر محصول دقیقاً ۶ تا ۸ کلمه کلیدی جستجوشونده و مرتبط با خرید اینترنتی به فارسی (و در صورت نیاز نام انگلیسی) تولید کن.',
          input: `برای فهرست محصولات زیر کلمات کلیدی سئو تولید کن:\n${JSON.stringify(input, null, 2)}`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      keywords: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['id', 'keywords'],
                  },
                },
              },
              required: ['items'],
            },
          },
        });
        const parsed = parseAiJson<{ items: Array<{ id: string; keywords: string[] }> }>(
          interaction.output_text
        );
        const map = new Map((parsed.items || []).map((it) => [it.id, it.keywords]));
        for (const p of batch) {
          const kw = map.get(p.id);
          if (Array.isArray(kw) && kw.length > 0) {
            p.keywords = [...new Set(kw.map((k) => String(k).trim()).filter(Boolean))].slice(0, 10);
            p.updatedAt = new Date().toISOString();
            updatedCount += 1;
          }
        }
      }
      writeStore(store);
      res.json({ ok: true, updatedCount });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در تولید کلمات کلیدی.';
      res.status(502).json({ error: `خطا در تولید هوشمند کلمات کلیدی: ${message}` });
    }
  });

  // Admin: orders
  app.get('/api/orders', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json(store.orders);
  });

  app.patch('/api/orders/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'سفارش یافت نشد.' });
      return;
    }
    const b = req.body || {};
    if (b.status && ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].includes(b.status)) {
      order.status = b.status as OrderStatus;
    }
    if (b.postalTrackingNumber !== undefined) {
      order.postalTrackingNumber = String(b.postalTrackingNumber || '').trim() || undefined;
    }
    if (b.internalNote !== undefined) {
      order.internalNote = String(b.internalNote || '').trim() || undefined;
    }
    writeStore(store);
    res.json(order);
  });

  // Admin: coupons CRUD
  app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
    res.json(readStore().coupons);
  });

  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const store = readStore();
    const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const percent = Math.max(1, Math.min(70, Math.round(Number(req.body?.percent) || 5)));
    const maxUses = Math.max(1, Math.round(Number(req.body?.maxUses) || 50));
    if (code.length < 3) {
      res.status(400).json({ error: 'کد تخفیف باید حداقل ۳ کاراکتر انگلیسی یا عدد باشد.' });
      return;
    }
    if (store.coupons.some((c) => c.code.toUpperCase() === code)) {
      res.status(400).json({ error: 'این کد تخفیف قبلاً ثبت شده است.' });
      return;
    }
    const coupon: Coupon = {
      id: `cpn-${Date.now()}`,
      code,
      percent,
      maxUses,
      usedCount: 0,
      active: true,
      expiresAt: req.body?.expiresAt ? String(req.body.expiresAt) : undefined,
      createdAt: new Date().toISOString(),
    };
    store.coupons.unshift(coupon);
    writeStore(store);
    res.status(201).json(coupon);
  });

  app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const coupon = store.coupons.find((c) => c.id === req.params.id);
    if (!coupon) {
      res.status(404).json({ error: 'کد تخفیف یافت نشد.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') coupon.active = req.body.active;
    writeStore(store);
    res.json(coupon);
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const store = readStore();
    store.coupons = store.coupons.filter((c) => c.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Admin: reviews moderation
  app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
    res.json(readStore().reviews);
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      res.status(404).json({ error: 'نظر یافت نشد.' });
      return;
    }
    if (typeof req.body?.approved === 'boolean') review.approved = req.body.approved;
    writeStore(store);
    res.json(review);
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    const store = readStore();
    store.reviews = store.reviews.filter((r) => r.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Admin: restock alerts
  app.get('/api/admin/restock-alerts', requireAdmin, (_req, res) => {
    res.json(readStore().restockAlerts);
  });

  app.patch('/api/admin/restock-alerts/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const alert = store.restockAlerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'درخواست یافت نشد.' });
      return;
    }
    alert.notified = Boolean(req.body?.notified);
    writeStore(store);
    res.json(alert);
  });

  app.delete('/api/admin/restock-alerts/:id', requireAdmin, (req, res) => {
    const store = readStore();
    store.restockAlerts = store.restockAlerts.filter((a) => a.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Admin: analytics & price logs
  app.get('/api/admin/analytics', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      analytics: ensureAnalytics(store),
      priceLogs: store.priceLogs.slice(0, 40),
    });
  });

  // Admin: system health
  app.get('/api/admin/health', requireAdmin, (_req, res) => {
    const store = readStore();
    const size = fs.existsSync(STORE_FILE) ? fs.statSync(STORE_FILE).size : 0;
    const uploadsCount = fs.existsSync(UPLOADS_DIR) ? fs.readdirSync(UPLOADS_DIR).length : 0;
    res.json({
      productsCount: store.products.length,
      publishedProductsCount: store.products.filter((p) => p.published !== false).length,
      ordersCount: store.orders.length,
      articlesCount: store.articles.length,
      reviewsCount: store.reviews.length,
      pendingReviewsCount: store.reviews.filter((r) => !r.approved).length,
      restockAlertsCount: store.restockAlerts.filter((a) => !a.notified).length,
      storeSizeBytes: size,
      uploadsCount,
      uptimeSeconds: Math.floor((Date.now() - BOOT_TIME) / 1000),
      storageMode: 'file',
    });
  });

  // Admin: CSV exports
  app.get('/api/admin/export/orders.csv', requireAdmin, (_req, res) => {
    const store = readStore();
    const header = ['TrackingCode', 'Customer', 'Phone', 'City', 'Address', 'Status', 'Payment', 'Coupon', 'Total', 'PostalTracking', 'Date'];
    const rows = store.orders.map((o) => [
      o.trackingCode,
      o.customerName,
      o.phone,
      o.city,
      o.address,
      o.status,
      o.paymentMethod,
      o.couponCode || '',
      o.total,
      o.postalTrackingNumber || '',
      o.createdAt,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="barbibash-orders.csv"');
    res.send(csv);
  });

  app.get('/api/admin/export/products.csv', requireAdmin, (_req, res) => {
    const store = readStore();
    const header = ['SKU', 'Name', 'Category', 'Tag', 'Featured', 'Origin', 'PackCount', 'Price', 'CompareAt', 'Stock', 'InStock', 'Published'];
    const rows = store.products.map((p) => [
      p.sku,
      p.name,
      p.category,
      p.tag || '',
      p.featured ? 'yes' : 'no',
      p.origin || '',
      p.packCount || '',
      p.price,
      p.compareAtPrice || '',
      p.stock,
      p.inStock ? 'yes' : 'no',
      p.published === false ? 'draft' : 'published',
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="barbibash-products.csv"');
    res.send(csv);
  });

  // Admin: JSON backup download & restore
  app.get('/api/admin/backup', requireAdmin, (_req, res) => {
    const store = readStore();
    // Redact telegramBotToken & password hash for safe backup export? Keep products/orders/etc. intact so restore preserves passwords too!
    const safeBackup = { ...store, telegramBotToken: undefined };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="barbibash-backup.json"');
    res.send(JSON.stringify(safeBackup, null, 2));
  });

  app.post('/api/admin/backup/restore', requireAdmin, (req, res) => {
    const incoming = req.body;
    if (!incoming || !Array.isArray(incoming.products) || !Array.isArray(incoming.orders)) {
      res.status(400).json({ error: 'فایل بکاپ معتبر نیست.' });
      return;
    }
    const current = readStore();
    const restored: StoreSchema = ensureArrays({
      ...current,
      products: incoming.products,
      orders: incoming.orders,
      articles: Array.isArray(incoming.articles) ? incoming.articles : current.articles,
      categories: Array.isArray(incoming.categories) ? incoming.categories : current.categories,
      reviews: Array.isArray(incoming.reviews) ? incoming.reviews : current.reviews,
      coupons: Array.isArray(incoming.coupons) ? incoming.coupons : current.coupons,
      restockAlerts: Array.isArray(incoming.restockAlerts) ? incoming.restockAlerts : current.restockAlerts,
      priceLogs: Array.isArray(incoming.priceLogs) ? incoming.priceLogs : current.priceLogs,
      settings: incoming.settings ? { ...current.settings, ...incoming.settings } : current.settings,
    });
    writeStore(restored);
    res.json({ ok: true });
  });

  // Admin: articles CRUD
  app.post('/api/articles', requireAdmin, (req, res) => {
    const store = readStore();
    const b = req.body || {};
    const title = String(b.title || '').trim();
    if (title.length < 4) {
      res.status(400).json({ error: 'عنوان مقاله باید حداقل ۴ حرف باشد.' });
      return;
    }
    const article: Article = {
      id: `art-${Date.now()}`,
      title,
      category: String(b.category || 'سبک زندگی').trim(),
      readTime: String(b.readTime || '۳ دقیقه مطالعه').trim(),
      publishedAt: new Date().toISOString(),
      excerpt: String(b.excerpt || '').trim(),
      content: Array.isArray(b.content)
        ? b.content.map((p: unknown) => String(p).trim()).filter(Boolean)
        : String(b.content || '')
            .split('\n')
            .map((p) => p.trim())
            .filter(Boolean),
      imageUrl: sanitizeImageUrl(b.imageUrl),
      seoMeta: String(b.seoMeta || '').trim() || undefined,
      accentTheme: b.accentTheme || 'emerald',
    };
    store.articles.unshift(article);
    writeStore(store);
    res.status(201).json(article);
  });

  app.patch('/api/articles/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const idx = store.articles.findIndex((a) => a.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'مقاله یافت نشد.' });
      return;
    }
    const b = req.body || {};
    const prev = store.articles[idx];
    const title = b.title !== undefined ? String(b.title || '').trim() : prev.title;
    if (title.length < 4) {
      res.status(400).json({ error: 'عنوان مقاله باید حداقل ۴ حرف باشد.' });
      return;
    }
    const updated = {
      ...prev,
      title,
      category: b.category !== undefined ? String(b.category || '').trim() : prev.category,
      readTime: b.readTime !== undefined ? String(b.readTime || '').trim() : prev.readTime,
      excerpt: b.excerpt !== undefined ? String(b.excerpt || '').trim() : prev.excerpt,
      content: b.content !== undefined
        ? (Array.isArray(b.content)
            ? b.content.map((p: unknown) => String(p).trim()).filter(Boolean)
            : String(b.content || '').split('\n').map((p: string) => p.trim()).filter(Boolean))
        : prev.content,
      imageUrl: b.imageUrl !== undefined ? sanitizeImageUrl(b.imageUrl) : prev.imageUrl,
      seoMeta: b.seoMeta !== undefined ? (String(b.seoMeta || '').trim() || undefined) : prev.seoMeta,
      accentTheme: b.accentTheme !== undefined ? b.accentTheme : prev.accentTheme,
    };
    store.articles[idx] = updated;
    writeStore(store);
    res.json(updated);
  });

  app.delete('/api/articles/:id', requireAdmin, (req, res) => {
    const store = readStore();
    store.articles = store.articles.filter((a) => a.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Admin: settings & optional Telegram bot notification config
  app.patch('/api/settings', requireAdmin, (req, res) => {
    const store = readStore();
    const b = req.body || {};
    const s = store.settings;

    const prevDiscount = s.globalDiscount ?? 0;
    const prevThreshold = s.freeShippingThreshold;
    const prevAutoText = buildAnnouncementText(prevDiscount, prevThreshold);

    if (typeof b.announcementEnabled === 'boolean') s.announcementEnabled = b.announcementEnabled;
    if (typeof b.heroKicker === 'string') s.heroKicker = b.heroKicker.trim();
    if (typeof b.heroTitle === 'string' && b.heroTitle.trim()) s.heroTitle = b.heroTitle.trim();
    if (typeof b.heroSubtitle === 'string') s.heroSubtitle = b.heroSubtitle.trim();
    if (b.freeShippingThreshold !== undefined && Number.isFinite(Number(b.freeShippingThreshold))) {
      s.freeShippingThreshold = Math.max(0, Math.round(Number(b.freeShippingThreshold)));
    }
    if (b.shippingFee !== undefined && Number.isFinite(Number(b.shippingFee))) {
      s.shippingFee = Math.max(0, Math.round(Number(b.shippingFee)));
    }
    if (b.globalDiscount !== undefined && Number.isFinite(Number(b.globalDiscount))) {
      const nextDiscount = Math.max(0, Math.min(80, Math.round(Number(b.globalDiscount))));
      if (nextDiscount !== prevDiscount) {
        applyGlobalDiscountToStore(store, nextDiscount, new Date().toISOString());
      } else {
        s.globalDiscount = nextDiscount;
      }
    }

    const shouldSyncAnnouncement =
      b.syncAnnouncement === true ||
      ((s.globalDiscount ?? 0) !== prevDiscount && (!b.announcementText || b.announcementText.trim() === prevAutoText)) ||
      (s.freeShippingThreshold !== prevThreshold && (!b.announcementText || b.announcementText.trim() === prevAutoText));

    if (shouldSyncAnnouncement) {
      s.announcementText = buildAnnouncementText(s.globalDiscount ?? 0, s.freeShippingThreshold);
    } else if (typeof b.announcementText === 'string') {
      s.announcementText = b.announcementText.trim();
    }

    if (typeof b.supportPhone === 'string') s.supportPhone = b.supportPhone.trim();
    if (typeof b.whatsappNumber === 'string') s.whatsappNumber = b.whatsappNumber.trim();
    if (typeof b.instagramHandle === 'string') s.instagramHandle = b.instagramHandle.trim();
    if (typeof b.telegramHandle === 'string') s.telegramHandle = b.telegramHandle.trim();
    if (typeof b.workingHours === 'string') s.workingHours = b.workingHours.trim();
    if (typeof b.gaMeasurementId === 'string') s.gaMeasurementId = b.gaMeasurementId.trim() || undefined;
    if (typeof b.gscVerification === 'string') s.gscVerification = b.gscVerification.trim() || undefined;
    if (typeof b.telegramBotToken === 'string' && b.telegramBotToken.trim()) {
      store.telegramBotToken = b.telegramBotToken.trim();
    }
    if (typeof b.telegramChatId === 'string') {
      store.telegramChatId = b.telegramChatId.trim() || undefined;
    }

    writeStore(store);
    res.json(publicSettings(store));
  });

  // AI Route 1: Smart Customer Wellness Advisor
  app.post('/api/ai/advisor', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'سرویس مشاوره هوشمند در حال حاضر در دسترس نیست. لطفاً تنظیمات کلید API را در بخش Secrets بررسی کنید.',
      });
      return;
    }

    const store = readStore();
    const availableProducts = store.products
      .filter((p) => p.published !== false && p.inStock && p.stock > 0)
      .map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        origin: p.origin,
        shortDescription: p.shortDescription,
        price: p.price,
      }));

    const goal = String(req.body?.goal || '').trim();
    const activity = String(req.body?.activity || '').trim();
    const caffeineSensitive = Boolean(req.body?.caffeineSensitive);
    const notes = String(req.body?.notes || '').trim();
    const bmi = req.body?.bmi ? Number(req.body.bmi) : undefined;

    if (!goal) {
      res.status(400).json({ error: 'لطفاً هدف اصلی خود را انتخاب کنید.' });
      return;
    }

    try {
      const prompt = [
        'اطلاعات کاربر:',
        `- هدف اصلی: ${goal}`,
        `- میزان تحرک هفتگی: ${activity || 'متوسط'}`,
        `- حساسیت به کافئین: ${caffeineSensitive ? 'بله، حساس است' : 'خیر'}`,
        bmi ? `- شاخص توده بدنی (BMI): ${bmi.toFixed(1)}` : '',
        notes ? `- توضیحات تکمیلی کاربر: ${notes}` : '',
        '',
        'فهرست محصولات موجود فروشگاه باربی باش (فقط از این IDها انتخاب کن):',
        JSON.stringify(availableProducts, null, 2),
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction:
          'تو مشاور متخصص سبک زندگی سالم، تغذیه و مراقبت بدن در فروشگاه باربی باش هستی. به زبان فارسی روان، محترمانه، علمی و بدون اغراق تبلیغاتی پاسخ بده. هیچ وعده کاهش وزن معجزه‌آسا یا غیرایمن نده. حداکثر ۲ یا ۳ محصول مرتبط را فقط از فهرست محصولات موجود فروشگاه با id دقیق انتخاب کن و دلیل منطقی هر انتخاب را توضیح بده. حتماً عادات روزانه کاربردی و یک هشدار پزشکی محترمانه ارائه بده.',
        input: prompt,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              dailyHabits: { type: 'array', items: { type: 'string' } },
              recommendations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    productId: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['productId', 'reason'],
                },
              },
              safetyDisclaimer: { type: 'string' },
            },
            required: ['summary', 'dailyHabits', 'recommendations', 'safetyDisclaimer'],
          },
        },
      });

      const parsed = parseAiJson<{
        summary: string;
        dailyHabits: string[];
        recommendations: Array<{ productId: string; reason: string }>;
        safetyDisclaimer: string;
      }>(interaction.output_text);
      const validIds = new Set(availableProducts.map((p) => p.id));
      parsed.recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.filter((r) => validIds.has(r.productId))
        : [];
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در ارتباط با مشاور هوشمند.';
      res.status(502).json({ error: `خطا در تولید توصیه هوشمند: ${message}` });
    }
  });

  // AI Route 2: Admin smart product copy & SEO generator
  app.post('/api/ai/product-copy', requireAdmin, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'کلید GEMINI_API_KEY در تنظیمات سرور (Secrets) یافت نشد.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || '').trim();
    const keywords = String(req.body?.keywords || '').trim();
    const origin = String(req.body?.origin || '').trim();
    const packCount = String(req.body?.packCount || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'ابتدا نام محصول را وارد کنید.' });
      return;
    }
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction:
          'تو نویسنده ارشد محتوا و متخصص سئو برای فروشگاه مکمل‌های لاغری و تناسب اندام «باربی باش» هستی. توضیحات محصول را به فارسی روان، شیک، کامل (بدون هیچ‌گونه ... یا بریدگی متن)، متقاعدکننده و بدون ادعاهای پزشکی غیرایمن بنویس. shortDescription بین ۹۰ تا ۱۲۵ کاراکتر باشد. description شامل ۲ پاراگراف منظم و کامل باشد. benefits دقیقاً ۵ مورد کوتاه و کاربردی باشد. seoMeta بین ۱۳۵ تا ۱۶۰ کاراکتر باشد. keywords دقیقاً ۶ تا ۸ کلمه کلیدی جستجوشونده فارسی/انگلیسی مرتبط با خرید محصول باشد.',
        input: [
          `نام محصول: ${name}`,
          `دسته‌بندی: ${category || 'لاغری'}`,
          origin ? `کشور سازنده: ${origin}` : '',
          packCount ? `تعداد/حجم: ${packCount}` : '',
          `کلمات کلیدی و ویژگی‌ها: ${keywords || 'اصل، کنترل اشتها، افزایش متابولیسم، ارسال سریع'}`,
        ]
          .filter(Boolean)
          .join('\n'),
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              shortDescription: { type: 'string' },
              description: { type: 'string' },
              benefits: { type: 'array', items: { type: 'string' } },
              usage: { type: 'string' },
              seoMeta: { type: 'string' },
              keywords: { type: 'array', items: { type: 'string' } },
            },
            required: ['shortDescription', 'description', 'benefits', 'usage', 'seoMeta', 'keywords'],
          },
        },
      });
      res.json(parseAiJson(interaction.output_text));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در تولید محتوا.';
      res.status(502).json({ error: `خطا در تولید توضیحات هوشمند: ${message}` });
    }
  });

  // AI Route 3: Admin SEO article drafter
  app.post('/api/ai/article-draft', requireAdmin, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'کلید GEMINI_API_KEY در تنظیمات سرور (Secrets) یافت نشد.' });
      return;
    }
    const topic = String(req.body?.topic || '').trim();
    if (topic.length < 3) {
      res.status(400).json({ error: 'موضوع مقاله را وارد کنید.' });
      return;
    }
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction:
          'تو سردبیر مجله سلامت، تناسب اندام و مراقبت بدن فروشگاه «باربی باش» هستی. یک مقاله خواندنی، علمی و مناسب جذب بازدیدکننده ارگانیک به فارسی بنویس.',
        input: `موضوع مقاله: ${topic}`,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              category: { type: 'string' },
              readTime: { type: 'string' },
              excerpt: { type: 'string' },
              content: { type: 'array', items: { type: 'string' } },
              seoMeta: { type: 'string' },
            },
            required: ['title', 'category', 'readTime', 'excerpt', 'content', 'seoMeta'],
          },
        },
      });
      res.json(parseAiJson(interaction.output_text));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در تولید مقاله.';
      res.status(502).json({ error: `خطا در تولید مقاله هوشمند: ${message}` });
    }
  });

  // Frontend middleware
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Barbibash server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Barbibash server:', err);
  process.exit(1);
});
