import seedData from './seed.json';
import {
  ALLOWED_TRANSITIONS,
  canTransition,
  statusCustomerMessage,
  reserveStockLines,
  releaseStockLines,
  shouldReleaseStockOnCancel,
  isPendingHoldExpired,
  PENDING_HOLD_DAYS,
  RECEIPT_WINDOW_DAYS,
  isAwaitingPayment,
  receiptWindowStart,
  daysSince as orderDaysSince,
  receiptUrls,
} from '../src/shared/orderFlow';
import { handleReferralRequest } from './referral';

interface KVNamespace {
  get(key: string, type?: 'text'): Promise<string | null>;
  get(key: string, type: 'json'): Promise<unknown>;
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { expirationTtl?: number; metadata?: unknown }
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

interface Fetcher {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

export interface Env {
  ASSETS?: Fetcher;
  BARBIBASH_KV?: KVNamespace;
  ADMIN_PASSWORD?: string;
  /** Primary Gemini key */
  GEMINI_API_KEY?: string;
  /** Optional failover keys (Cloudflare Secrets) */
  GEMINI_API_KEY_2?: string;
  GEMINI_API_KEY_3?: string;
  GEMINI_API_KEY_4?: string;
  GEMINI_API_KEY_5?: string;
  /**
   * Optional comma/newline-separated list of extra keys.
   * Example secret value: keyA,keyB,keyC
   */
  GEMINI_API_KEYS?: string;
}

type CategoryId = 'slim' | 'fatburn' | 'detox' | 'beauty' | 'body' | 'metabolism';
type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'awaiting_payment'
  | 'payment_review'
  | 'ready_to_ship'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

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
  vesselTheme: string;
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

interface OrderItem {
  productId: string;
  name: string;
  variantLabel?: string;
  quantity: number;
  unitPrice: number;
}

interface OrderEvent {
  id: string;
  at: string;
  by: 'customer' | 'admin' | 'system';
  type: string;
  message: string;
  internal?: boolean;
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
  updatedAt?: string;
  customerMessage?: string;
  cancelReason?: string;
  timeline?: OrderEvent[];
  paymentReceiptUrl?: string;
  paymentReceiptUrls?: string[];
  paymentReceiptAt?: string;
  paymentConfirmedAt?: string;
  confirmedAt?: string;
  shippingMethod?: 'post' | 'tipax' | 'courier';
  shippingNote?: string;
  stockReserved?: boolean;
  stockReleased?: boolean;
  lastPaymentReminderAt?: string;
  messages?: Array<{
    id: string;
    sender: 'customer' | 'admin';
    text: string;
    createdAt: string;
    readByCustomer?: boolean;
    readByAdmin?: boolean;
  }>;
}



/** آزادسازی امن رزرو — یک‌بار برای هر سفارش */
function restoreStockForOrder(store: { products: Product[] }, order: Order): boolean {
  if (order.stockReleased) return false;
  if (order.stockReserved === false) return false;
  const lines = (order.items || []).map((i) => ({ productId: i.productId, quantity: i.quantity }));
  releaseStockLines(
    lines,
    (id) => {
      const p = store.products.find((x) => x.id === id);
      return p ? (p.stock || 0) : null;
    },
    (id, next) => {
      const p = store.products.find((x) => x.id === id);
      if (!p) return;
      p.stock = next;
      p.inStock = next > 0;
    }
  );
  order.stockReleased = true;
  order.stockReserved = false;
  return true;
}

/**
 * انقضای سفارش‌های pending رهاشده: آزادسازی موجودی و لغو سیستمی.
 * روی create و لیست ادمین صدا زده می‌شود تا drift کاهش یابد.
 */
function expireStalePendingOrders(store: { products: Product[]; orders: Order[] }): number {
  let n = 0;
  for (const order of store.orders) {
    if (!isPendingHoldExpired(order)) continue;
    if (order.status !== 'pending') continue;
    const prev = order.status;
    order.status = 'cancelled';
    order.cancelReason = `عدم تأیید طی ${PENDING_HOLD_DAYS} روز — لغو خودکار`;
    order.customerMessage = statusCustomerMessage(
      'cancelled',
      `سفارش به‌دلیل عدم تأیید طی ${PENDING_HOLD_DAYS} روز لغو و موجودی آزاد شد.`
    );
    order.updatedAt = new Date().toISOString();
    if (shouldReleaseStockOnCancel(prev) && restoreStockForOrder(store, order)) {
      pushOrderEvent(order, 'system', 'stock_restored', 'موجودی پس از انقضای رزرو pending آزاد شد.', true);
    }
    pushOrderEvent(order, 'system', 'expired', order.customerMessage || 'انقضای سفارش pending');
    n += 1;
  }
  return n;
}

/** سفارش‌های منتظر پرداخت بدون فیش پس از RECEIPT_WINDOW_DAYS روز — لغو + آزادسازی یک‌باره موجودی */
function expireStaleAwaitingPaymentOrders(store: { products: Product[]; orders: Order[] }): number {
  let n = 0;
  const now = Date.now();
  for (const order of store.orders) {
    if (!isAwaitingPayment(order.status)) continue;
    // فقط بدون فیش
    if (receiptUrls(order).length > 0) continue;
    const start = receiptWindowStart(order);
    if (orderDaysSince(start) < RECEIPT_WINDOW_DAYS) continue;
    const prev = order.status;
    order.status = 'cancelled';
    order.cancelReason = `عدم بارگذاری فیش طی ${RECEIPT_WINDOW_DAYS} روز — لغو خودکار`;
    order.customerMessage = statusCustomerMessage(
      'cancelled',
      `سفارش به‌دلیل عدم بارگذاری فیش طی ${RECEIPT_WINDOW_DAYS} روز لغو و موجودی آزاد شد.`
    );
    order.updatedAt = new Date().toISOString();
    // restoreStockForOrder خودش stockReleased را چک می‌کند تا double-release نشود
    if (shouldReleaseStockOnCancel(prev) && restoreStockForOrder(store, order)) {
      pushOrderEvent(order, 'system', 'stock_restored', 'موجودی پس از انقضای مهلت فیش آزاد شد.', true);
    }
    pushOrderEvent(order, 'system', 'expired', order.customerMessage || 'انقضای مهلت فیش');
    n += 1;
  }
  return n;
}

function phoneKey(phone: string): string {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

/**
 * یادآوری خودکار ۲۴ساعته برای سفارش‌های منتظر پرداخت (بدون فیش)
 * فقط وقتی settings.autoPaymentReminder24h === true
 */
function processAutoPaymentReminders(store: WorkerStore): number {
  if (!store.settings?.autoPaymentReminder24h) return 0;
  if (!Array.isArray(store.inboxMessages)) store.inboxMessages = [];
  let n = 0;
  const now = Date.now();
  const DAY_MS = 24 * 60 * 60 * 1000;
  for (const order of store.orders) {
    if (!isAwaitingPayment(order.status)) continue;
    if (receiptUrls(order).length > 0) continue;
    const last = order.lastPaymentReminderAt ? new Date(order.lastPaymentReminderAt).getTime() : 0;
    if (last && now - last < DAY_MS) continue;
    const pk = phoneKey(order.phone || '');
    if (pk.length < 7) continue;
    const title = 'یادآوری تکمیل پرداخت';
    const body =
      `سلام ${order.customerName || 'مشتری'} عزیز،\n` +
      `سفارش ${order.trackingCode} هنوز منتظر بارگذاری فیش است.\n` +
      `لطفاً از بخش «حساب من» فیش واریزی را ارسال کنید.\n` +
      `مهلت کلی ${RECEIPT_WINDOW_DAYS} روز از زمان تأیید سفارش است.`;
    store.inboxMessages.unshift({
      id: `inbox-auto-${order.id}-${now}`,
      title,
      body,
      createdAt: new Date().toISOString(),
      audience: 'phones',
      targetPhones: [pk],
      orderId: order.id,
      readBy: {},
    });
    order.lastPaymentReminderAt = new Date().toISOString();
    pushOrderEvent(order, 'system', 'payment_reminder', 'یادآوری خودکار پرداخت در صندوق پیام ارسال شد.', true);
    n += 1;
  }
  if (store.inboxMessages.length > 300) store.inboxMessages = store.inboxMessages.slice(0, 300);
  return n;
}

/** اجرای نگهداری دوره‌ای: انقضا + یادآوری */
function runOrderMaintenance(store: WorkerStore): { expiredPending: number; expiredReceipt: number; reminders: number } {
  const expiredPending = expireStalePendingOrders(store);
  const expiredReceipt = expireStaleAwaitingPaymentOrders(store);
  const reminders = processAutoPaymentReminders(store);
  return { expiredPending, expiredReceipt, reminders };
}



function pushOrderEvent(
  order: Order,
  by: 'customer' | 'admin' | 'system',
  type: string,
  message: string,
  internal = false
) {
  const ev: OrderEvent = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    by,
    type,
    message,
    internal: internal || undefined,
  };
  if (!Array.isArray(order.timeline)) order.timeline = [];
  order.timeline.push(ev);
  if (order.timeline.length > 40) order.timeline = order.timeline.slice(-40);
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
  paymentCardNumber?: string;
  paymentCardHolder?: string;
  paymentBankName?: string;
  whatsappNumber?: string;
  instagramHandle: string;
  telegramHandle: string;
  workingHours: string;
  gaMeasurementId?: string;
  gscVerification?: string;
  autoConfirmReturningCustomers?: boolean;
  autoPaymentReminder24h?: boolean;
  tipaxEnabled?: boolean;
  courierAllowedCities?: string[];
}

interface InboxReply {
  id: string;
  text: string;
  createdAt: string;
  fromPhone: string;
  fromName?: string;
}

interface InboxMessage {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  audience?: 'all' | 'buyers' | 'phones';
  targetPhones?: string[];
  /** phone digits -> read flag; missing key = unread */
  readBy?: Record<string, boolean>;
  orderId?: string;
  replies?: InboxReply[];
  hasCustomerReply?: boolean;
  lastReplyAt?: string;
}

interface AdminAuthRecord {
  salt: string;
  hash: string;
}

interface WorkerStore {
  adminAuth?: AdminAuthRecord;
  telegramBotToken?: string;
  telegramChatId?: string;
  nextOrderNum: number;
  categories: Array<{ id: CategoryId; label: string; shortLabel: string; description: string }>;
  products: Product[];
  orders: Order[];
  articles: Article[];
  reviews: Review[];
  coupons: Coupon[];
  restockAlerts: RestockAlert[];
  priceLogs: PriceLogEntry[];
  analytics: AnalyticsData;
  settings: StoreSettings;
  /** صندوق پیام درون‌برنامه‌ای (پخش + سیستمی) */
  inboxMessages?: InboxMessage[];
}

const STORE_KEY = 'barbibash:store:v1';
const COMPETITOR_IMAGE_INDEX_KEY = 'barbibash:competitor-image-index:v1';
const SESSIONS_KEY = 'barbibash:sessions:v1';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const BOOT_TIME = Date.now();
const INITIAL_FALLBACK_PASSWORD = 'barbibash1404';

// Isolate-level fallback when BARBIBASH_KV is not yet bound
let memoryStore: WorkerStore | null = null;
const memorySessions = new Map<string, number>();

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}


/** قوانین ارسال — هم‌تراز با src/utils/shippingRules.ts */
function normalizeCityName(city: string): string {
  return String(city || '')
    .trim()
    .replace(/\u200c/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/أ|إ|آ/g, 'ا')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}
function isCityAllowedForCourier(city: string, allowed: string[]): boolean {
  const list = (allowed || []).map((c) => normalizeCityName(c)).filter(Boolean);
  if (list.length === 0) return true;
  const n = normalizeCityName(city);
  if (!n) return false;
  return list.some((a) => n === a || n.startsWith(a + ' ') || n.startsWith(a + '،') || n.startsWith(a + ','));
}
function isTehranCity(city: string): boolean {
  const n = normalizeCityName(city);
  if (!n) return false;
  if (n === 'tehran' || n === 'تهران') return true;
  if (n.startsWith('تهران ') || n.startsWith('تهران،') || n.startsWith('تهران,')) return true;
  if (n.startsWith('tehran ') || n.startsWith('tehran,')) return true;
  return false;
}
function assertShippingMethod(
  method: string | undefined,
  city: string,
  settings?: { tipaxEnabled?: boolean; courierAllowedCities?: string[] }
): string | null {
  const tipaxOn = Boolean(settings?.tipaxEnabled);
  const allowedRaw = settings?.courierAllowedCities;
  const allowed = Array.isArray(allowedRaw) ? allowedRaw : ['تهران'];
  const m = String(method || 'post').trim();
  if (m === 'tipax') {
    if (!tipaxOn) return 'ارسال با تیپاکس فعلاً غیرفعال است';
    return null;
  }
  if (m === 'courier') {
    if (!isCityAllowedForCourier(city, allowed)) return 'ارسال با پیک برای این شهر فعال نیست';
    return null;
  }
  if (m && m !== 'post' && m !== 'courier' && m !== 'tipax') return 'روش ارسال نامعتبر است';
  return null;
}


async function hashPasswordPbkdf2(password: string, salt?: string): Promise<AdminAuthRecord> {
  const actualSalt = salt || randomHex(16);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(actualSalt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return { salt: actualSalt, hash: toHex(bits) };
}

async function verifyAdminPassword(password: string, store: WorkerStore, env: Env): Promise<boolean> {
  if (store.adminAuth?.salt && store.adminAuth?.hash) {
    const derived = await hashPasswordPbkdf2(password, store.adminAuth.salt);
    return timingSafeEqualStr(derived.hash, store.adminAuth.hash);
  }
  const expected = env.ADMIN_PASSWORD || INITIAL_FALLBACK_PASSWORD;
  return timingSafeEqualStr(password, expected);
}

function cloneSeedStore(): WorkerStore {
  const cloned = JSON.parse(JSON.stringify(seedData)) as WorkerStore;
  return ensureArrays(cloned);
}

function ensureArrays(store: WorkerStore): WorkerStore {
  if (!Array.isArray(store.products)) store.products = [];
  if (!Array.isArray(store.categories)) store.categories = [];
  if (!Array.isArray(store.orders)) store.orders = [];
  if (!Array.isArray(store.articles)) store.articles = [];
  if (!Array.isArray(store.reviews)) store.reviews = [];
  if (!Array.isArray(store.coupons)) store.coupons = [];
  if (!Array.isArray(store.restockAlerts)) store.restockAlerts = [];
  if (!Array.isArray(store.priceLogs)) store.priceLogs = [];
  if (!store.analytics) {
    store.analytics = {
      productViews: {},
      whatsappClicks: {},
      telegramClicks: {},
      addToCartCount: {},
      searchQueries: {},
    };
  }
  return store;
}

async function readStore(env: Env): Promise<WorkerStore> {
  if (env.BARBIBASH_KV) {
    const existing = (await env.BARBIBASH_KV.get(STORE_KEY, 'json')) as WorkerStore | null;
    if (existing && Array.isArray(existing.products)) {
      return ensureArrays(existing);
    }
    const seeded = cloneSeedStore();
    await env.BARBIBASH_KV.put(STORE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  if (!memoryStore) {
    memoryStore = cloneSeedStore();
  }
  return ensureArrays(memoryStore);
}

async function writeStore(env: Env, store: WorkerStore): Promise<void> {
  if (env.BARBIBASH_KV) {
    await env.BARBIBASH_KV.put(STORE_KEY, JSON.stringify(store));
    return;
  }
  memoryStore = store;
}

function getStorageMode(env: Env): 'kv' | 'memory' {
  return env.BARBIBASH_KV ? 'kv' : 'memory';
}


type CompetitorImageEntry = {
  name: string;
  imageUrl: string;
  domain: string;
  pageUrl?: string;
  updatedAt: number;
};

async function readCompetitorImageIndex(env: Env): Promise<CompetitorImageEntry[]> {
  if (!env.BARBIBASH_KV) return [];
  const raw = (await env.BARBIBASH_KV.get(COMPETITOR_IMAGE_INDEX_KEY, 'json')) as
    | CompetitorImageEntry[]
    | null;
  return Array.isArray(raw) ? raw : [];
}

async function mergeCompetitorImageIndex(
  env: Env,
  entries: Array<{ name?: string; imageUrl?: string; domain?: string; pageUrl?: string }>
): Promise<number> {
  if (!env.BARBIBASH_KV) return 0;
  const now = Date.now();
  const list = await readCompetitorImageIndex(env);
  const byImage = new Map(list.map((e) => [e.imageUrl, e]));
  let added = 0;
  for (const e of entries) {
    const name = String(e.name || '').trim();
    const imageUrl = String(e.imageUrl || '').trim();
    const domain = String(e.domain || '').trim().toLowerCase();
    if (!name || !imageUrl || !/^https?:\/\//i.test(imageUrl)) continue;
    if (!byImage.has(imageUrl)) added++;
    byImage.set(imageUrl, {
      name,
      imageUrl,
      domain,
      pageUrl: e.pageUrl ? String(e.pageUrl) : undefined,
      updatedAt: now,
    });
  }
  // keep last 500
  const next = Array.from(byImage.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 500);
  await env.BARBIBASH_KV.put(COMPETITOR_IMAGE_INDEX_KEY, JSON.stringify(next));
  return added;
}


async function readSessions(env: Env): Promise<Record<string, number>> {
  const now = Date.now();
  if (env.BARBIBASH_KV) {
    const raw = ((await env.BARBIBASH_KV.get(SESSIONS_KEY, 'json')) || {}) as Record<string, number>;
    const clean: Record<string, number> = {};
    for (const [t, exp] of Object.entries(raw)) {
      if (typeof exp === 'number' && exp > now) clean[t] = exp;
    }
    return clean;
  }
  const clean: Record<string, number> = {};
  for (const [t, exp] of memorySessions.entries()) {
    if (exp > now) clean[t] = exp;
    else memorySessions.delete(t);
  }
  return clean;
}

async function writeSessions(env: Env, sessions: Record<string, number>): Promise<void> {
  if (env.BARBIBASH_KV) {
    await env.BARBIBASH_KV.put(SESSIONS_KEY, JSON.stringify(sessions));
    return;
  }
  memorySessions.clear();
  for (const [t, exp] of Object.entries(sessions)) {
    memorySessions.set(t, exp);
  }
}

function extractToken(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

async function isAdminAuthenticated(request: Request, env: Env): Promise<boolean> {
  const token = extractToken(request);
  if (!token) return false;
  const sessions = await readSessions(env);
  const expiresAt = sessions[token];
  if (!expiresAt || Date.now() > expiresAt) {
    if (expiresAt) {
      delete sessions[token];
      await writeSessions(env, sessions);
    }
    return false;
  }
  return true;
}

function publicSettings(store: WorkerStore) {
  return {
    ...store.settings,
    globalDiscount: store.settings?.globalDiscount ?? 0,
    whatsappNumber: store.settings?.whatsappNumber || '989307167748',
    telegramNotifyConfigured: Boolean(store.telegramBotToken && store.telegramChatId),
  };
}

function toPersianDigits(input: string | number): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/\d/g, (d) => map[Number(d)]);
}

function formatToman(value: number): string {
  return `${toPersianDigits(Math.round(value).toLocaleString('en-US'))} تومان`;
}

function buildAnnouncementText(discountPercent: number, freeShippingThreshold: number): string {
  const parts: string[] = [];
  if (discountPercent > 0) {
    parts.push(`تخفیف سراسری ${toPersianDigits(discountPercent)}٪ روی تمامی محصولات`);
  }
  if (freeShippingThreshold > 0) {
    parts.push(`ارسال رایگان سفارش‌های بالای ${formatToman(freeShippingThreshold)}`);
  } else {
    parts.push('ارسال رایگان به سراسر کشور');
  }
  return parts.join(' · ');
}

function recordPriceLog(
  store: WorkerStore,
  product: Product,
  oldPrice: number,
  newPrice: number,
  reason: string
) {
  if (oldPrice === newPrice) return;
  store.priceLogs.unshift({
    id: `plog-${Date.now()}-${randomHex(2)}`,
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

function applyGlobalDiscountToStore(store: WorkerStore, percent: number, now: string) {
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

function sanitizeImageUrl(raw?: string): string | undefined {
  const s = String(raw || '').trim();
  if (!s) return undefined;
  if (s.startsWith('/') || s.startsWith('https://') || s.startsWith('http://') || s.startsWith('data:image/')) {
    return s;
  }
  return undefined;
}

function normalizeDuplicateKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/لیمپ/g, 'لیمب')
    .replace(/[\s‌\-_]+/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim();
}

function csvEscape(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

async function readJsonBody<T = Record<string, unknown>>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    return {} as T;
  }
}

/** Collect all configured Gemini API keys (primary + failover). */
function getGeminiApiKeys(env: Env): string[] {
  const keys: string[] = [];
  const push = (v?: string) => {
    const s = String(v || '').trim();
    if (!s) return;
    // support comma / newline separated blobs
    for (const part of s.split(/[\s,;]+/)) {
      const k = part.trim();
      if (k && !keys.includes(k)) keys.push(k);
    }
  };
  push(env.GEMINI_API_KEY);
  push(env.GEMINI_API_KEY_2);
  push(env.GEMINI_API_KEY_3);
  push(env.GEMINI_API_KEY_4);
  push(env.GEMINI_API_KEY_5);
  push(env.GEMINI_API_KEYS);
  return keys;
}

function hasGeminiKey(env: Env): boolean {
  return getGeminiApiKeys(env).length > 0;
}

function isRetryableGeminiStatus(status: number): boolean {
  return status === 429 || status === 503 || status === 500 || status === 502;
}

async function callGeminiJsonWithKey<T>(
  apiKey: string,
  systemInstruction: string,
  prompt: string,
  responseSchema: Record<string, unknown>
): Promise<T> {
  const host = ['generativelanguage', 'googleapis', 'com'].join('.');
  const path = '/v1beta/models/gemini-3.5-flash-lite:generateContent';
  const res = await fetch(`https://${host}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim(),
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Gemini API ${res.status}: ${errText.slice(0, 180)}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    }>;
  };
  const parts = data.candidates?.[0]?.content?.parts || [];
  const textBody = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text || '')
    .join('');
  const cleaned = textBody
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) throw new Error('پاسخ خالی از سرویس هوش مصنوعی دریافت شد.');
  return JSON.parse(cleaned) as T;
}

/**
 * Call Gemini with automatic failover across all configured keys
 * on 429/503/5xx (quota / high demand / transient errors).
 */
async function callGeminiJson<T>(
  apiKeyOrEnv: string | Env,
  systemInstruction: string,
  prompt: string,
  responseSchema: Record<string, unknown>
): Promise<T> {
  const keys =
    typeof apiKeyOrEnv === 'string'
      ? [apiKeyOrEnv.trim()].filter(Boolean)
      : getGeminiApiKeys(apiKeyOrEnv);
  if (keys.length === 0) {
    throw new Error('هیچ کلید GEMINI_API_KEY در Secrets تعریف نشده است.');
  }
  let lastError: Error | null = null;
  for (let i = 0; i < keys.length; i++) {
    try {
      return await callGeminiJsonWithKey<T>(keys[i], systemInstruction, prompt, responseSchema);
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      const status = (e as { status?: number })?.status;
      const msg = lastError.message || '';
      const retryable =
        (typeof status === 'number' && isRetryableGeminiStatus(status)) ||
        /\b(429|503|502|500)\b/.test(msg) ||
        /high demand|unavailable|resource.?exhausted|quota/i.test(msg);
      if (!retryable || i === keys.length - 1) throw lastError;
      // try next key
    }
  }
  throw lastError || new Error('خطای ناشناخته Gemini');
}

async function handleApiRequest(request: Request, url: URL, env: Env): Promise<Response> {
  const { pathname } = url;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    const reqOrigin = request.headers.get('Origin');
    const headers: Record<string, string> = {
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    };
    if (reqOrigin && reqOrigin === url.origin) {
      headers['Access-Control-Allow-Origin'] = reqOrigin;
      headers.Vary = 'Origin';
    }
    return new Response(null, { status: 204, headers });
  }

  // Dynamic SEO endpoints
  if (pathname === '/robots.txt' && (method === 'GET' || method === 'HEAD')) {
    const body = `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${url.origin}/sitemap.xml\n`;
    return new Response(method === 'HEAD' ? null : body, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  if (pathname === '/sitemap.xml' && (method === 'GET' || method === 'HEAD')) {
    const store = await readStore(env);
    const today = new Date().toISOString().split('T')[0];
    const urls = [
      { loc: `${url.origin}/`, priority: '1.0' },
      { loc: `${url.origin}/journal`, priority: '0.85' },
      { loc: `${url.origin}/advisor`, priority: '0.85' },
      ...store.products
        .filter((p) => p.published !== false)
        .map((p) => ({ loc: `${url.origin}/product/${encodeURIComponent(p.id)}`, priority: '0.9' })),
      ...store.articles.map((a) => ({
        loc: `${url.origin}/article/${encodeURIComponent(a.id)}`,
        priority: '0.8',
      })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`
      )
      .join('\n')}\n</urlset>`;
    return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
  }

  // Uploaded image served from KV
  if (pathname.startsWith('/uploads/') && method === 'GET') {
    const filename = decodeURIComponent(pathname.slice('/uploads/'.length));
    if (env.BARBIBASH_KV && filename) {
      const stored = (await env.BARBIBASH_KV.get(`upload:${filename}`, 'json')) as {
        mime: string;
        base64: string;
      } | null;
      if (stored?.base64) {
        const binStr = atob(stored.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i += 1) bytes[i] = binStr.charCodeAt(i);
        return new Response(bytes, {
          headers: {
            'Content-Type': stored.mime || 'image/jpeg',
            'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
            'CDN-Cache-Control': 'public, max-age=604800',
          },
        });
      }
    }
    return new Response('Not Found', { status: 404 });
  }

  // Referral / club — admin endpoints require token
  if (pathname.startsWith('/api/referral')) {
    const needsAdmin =
      pathname.startsWith('/api/referral/admin') ||
      (pathname === '/api/referral/settings' && method === 'POST');
    if (needsAdmin) {
      const ok = await isAdminAuthenticated(request, env);
      if (!ok) {
        return json({ error: 'Unauthorized' }, 401);
      }
    }
    const referralRes = await handleReferralRequest(request, url, env);
    if (referralRes) return referralRes;
  }

  // Health
  if (pathname === '/api/health' && method === 'GET') {
    return json({ ok: true, storageMode: getStorageMode(env) });
  }

  // Bootstrap
  if (pathname === '/api/bootstrap' && method === 'GET') {
    const store = await readStore(env);
    const includeDrafts = await isAdminAuthenticated(request, env);
    return json({
      products: includeDrafts ? store.products : store.products.filter((p) => p.published !== false),
      categories: store.categories,
      articles: store.articles,
      reviews: store.reviews.filter((r) => r.approved),
      settings: publicSettings(store),
      storageMode: getStorageMode(env),
    });
  }

  // Analytics event
  if (pathname === '/api/analytics/event' && method === 'POST') {
    const body = await readJsonBody<{ type?: string; key?: string }>(request);
    const key = String(body.key || '').trim().slice(0, 80);
    const type = String(body.type || '');
    if (!key) return json({ ok: false }, 400);
    const store = await readStore(env);
    if (type === 'view') store.analytics.productViews[key] = (store.analytics.productViews[key] || 0) + 1;
    else if (type === 'whatsapp')
      store.analytics.whatsappClicks[key] = (store.analytics.whatsappClicks[key] || 0) + 1;
    else if (type === 'telegram')
      store.analytics.telegramClicks[key] = (store.analytics.telegramClicks[key] || 0) + 1;
    else if (type === 'cart')
      store.analytics.addToCartCount[key] = (store.analytics.addToCartCount[key] || 0) + 1;
    else if (type === 'search')
      store.analytics.searchQueries[key] = (store.analytics.searchQueries[key] || 0) + 1;
    else return json({ ok: false }, 400);
    await writeStore(env, store);
    return json({ ok: true });
  }

  // Coupon validate
  if (pathname === '/api/coupons/validate' && method === 'POST') {
    const body = await readJsonBody<{ code?: string }>(request);
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) return json({ error: 'کد تخفیف را وارد کنید.' }, 400);
    const store = await readStore(env);
    const coupon = store.coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!coupon) return json({ error: 'کد تخفیف معتبر نیست یا غیرفعال شده است.' }, 404);
    if (coupon.usedCount >= coupon.maxUses)
      return json({ error: 'ظرفیت استفاده از این کد تخفیف تکمیل شده است.' }, 400);
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now())
      return json({ error: 'تاریخ اعتبار این کد تخفیف به پایان رسیده است.' }, 400);
    return json({ code: coupon.code, percent: coupon.percent });
  }

  // Restock alerts
  if (pathname === '/api/restock-alerts' && method === 'POST') {
    const body = await readJsonBody<{ productId?: string; phone?: string }>(request);
    const store = await readStore(env);
    const product = store.products.find((p) => p.id === String(body.productId || '').trim());
    const phone = String(body.phone || '').trim();
    if (!product) return json({ error: 'محصول یافت نشد.' }, 404);
    if (phone.length < 10) return json({ error: 'شماره موبایل معتبر وارد کنید.' }, 400);
    const dup = store.restockAlerts.find(
      (a) => a.productId === product.id && a.phone === phone && !a.notified
    );
    if (!dup) {
      store.restockAlerts.unshift({
        id: `alt-${Date.now()}`,
        productId: product.id,
        productName: product.name,
        phone,
        notified: false,
        createdAt: new Date().toISOString(),
      });
      await writeStore(env, store);
    }
    return json({ ok: true }, 201);
  }

  // Reviews
  if (pathname === '/api/reviews' && method === 'POST') {
    const body = await readJsonBody<{
      productId?: string;
      authorName?: string;
      rating?: number;
      comment?: string;
    }>(request);
    const store = await readStore(env);
    const productId = String(body.productId || '').trim();
    const authorName = String(body.authorName || '').trim();
    const comment = String(body.comment || '').trim();
    const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating) || 5)));
    if (!store.products.some((p) => p.id === productId)) return json({ error: 'محصول یافت نشد.' }, 404);
    if (authorName.length < 2 || comment.length < 5)
      return json({ error: 'لطفاً نام و متن نظر خود را کامل بنویسید.' }, 400);
    store.reviews.unshift({
      id: `rev-${Date.now()}`,
      productId,
      authorName,
      rating,
      comment,
      approved: false,
      createdAt: new Date().toISOString(),
    });
    await writeStore(env, store);
    return json({ ok: true, message: 'نظر شما ثبت شد و پس از تایید مدیر نمایش داده می‌شود.' }, 201);
  }

  // Track order
  if (pathname.startsWith('/api/orders/track/') && method === 'GET') {
    const code = decodeURIComponent(pathname.slice('/api/orders/track/'.length)).trim().toUpperCase();
    const phoneQuery = (url.searchParams.get('phone') || '').replace(/\D/g, '');
    const store = await readStore(env);
    const order = store.orders.find((o) => o.trackingCode.toUpperCase() === code);
    if (!order) return json({ error: 'سفارشی با این کد رهگیری یافت نشد.' }, 404);
    if (phoneQuery && !order.phone.replace(/\D/g, '').endsWith(phoneQuery.slice(-7))) {
      return json({ error: 'شماره موبایل با این کد رهگیری مطابقت ندارد.' }, 403);
    }
    return json({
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
  }

  // Create order
  if (pathname === '/api/orders' && method === 'POST') {
    const body = await readJsonBody<{
      customerName?: string;
      phone?: string;
      city?: string;
      address?: string;
      postalCode?: string;
      shippingMethod?: 'post' | 'tipax' | 'courier';
      shippingNote?: string;
      referralSource?: string;
      couponCode?: string;
      paymentMethod?: 'cod' | 'card' | 'consult';
      notes?: string;
      items?: Array<{ productId: string; variantId?: string; quantity: number }>;
    }>(request);
    const customerName = String(body.customerName || '').trim();
    const phone = String(body.phone || '').trim();
    const city = String(body.city || '').trim();
    const address = String(body.address || '').trim();
    const reqItems = Array.isArray(body.items) ? body.items : [];
    if (customerName.length < 2 || phone.length < 10 || !city || address.length < 5) {
      return json({ error: 'لطفاً اطلاعات گیرنده را کامل و صحیح وارد کنید.' }, 400);
    }
    if (reqItems.length === 0) return json({ error: 'سبد خرید خالی است.' }, 400);
    const store = await readStore(env);
    // نگهداری: انقضای pending/فیش + یادآوری خودکار پرداخت
    runOrderMaintenance(store);
    const orderItems: OrderItem[] = [];
    let subtotal = 0;
    for (const ri of reqItems) {
      const prod = store.products.find((p) => p.id === ri.productId);
      if (!prod) return json({ error: 'یکی از محصولات سبد خرید یافت نشد.' }, 400);
      const qty = Math.max(1, Math.min(20, Math.floor(Number(ri.quantity) || 1)));
      const variant = ri.variantId ? prod.variants?.find((v) => v.id === ri.variantId) : undefined;
      const unitPrice = variant ? variant.price : prod.price;
      orderItems.push({
        productId: prod.id,
        name: prod.name,
        variantLabel: variant?.label,
        quantity: qty,
        unitPrice,
      });
      subtotal += unitPrice * qty;
    }
    // رزرو نرم اتمیک در حافظهٔ همین درخواست (validate-all سپس apply)
    const reserveResult = reserveStockLines(
      orderItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      (id) => {
        const p = store.products.find((x) => x.id === id);
        return p ? (p.stock || 0) : null;
      },
      (id, next) => {
        const p = store.products.find((x) => x.id === id);
        if (!p) return;
        p.stock = next;
        p.inStock = next > 0;
      }
    );
    if (!reserveResult.ok) {
      return json({ error: reserveResult.error || 'موجودی کافی نیست.' }, 409);
    }
    let discountAmount = 0;
    let appliedCoupon: string | undefined;
    if (body.couponCode) {
      const code = String(body.couponCode).trim().toUpperCase();
      const coupon = store.coupons.find(
        (c) => c.code.toUpperCase() === code && c.active && c.usedCount < c.maxUses
      );
      if (coupon) {
        discountAmount = Math.round((subtotal * coupon.percent) / 100);
        coupon.usedCount += 1;
        appliedCoupon = coupon.code;
      }
    }
    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const shippingFee =
      store.settings.freeShippingThreshold > 0 && afterDiscount >= store.settings.freeShippingThreshold
        ? 0
        : store.settings.shippingFee;
    const orderNum = store.nextOrderNum++;
    
    const shipErr = assertShippingMethod(body.shippingMethod as string | undefined, city, store.settings);
    if (shipErr) {
      return json({ success: false, error: shipErr }, 400);
    }
const order: Order = {
      id: `ord-${Date.now()}-${randomHex(2)}`,
      trackingCode: `BB-${orderNum}`,
      customerName,
      phone,
      city,
      address,
      postalCode: String(body.postalCode || '').trim() || undefined,
      shippingMethod: (['post', 'courier'] as const).includes(body.shippingMethod as 'post')
        ? (body.shippingMethod as 'post' | 'courier')
        : 'post',
      shippingNote: String(body.shippingNote || '').trim() || undefined,
      referralSource: String(body.referralSource || '').trim() || undefined,
      paymentMethod: body.paymentMethod === 'cod' || body.paymentMethod === 'card' ? body.paymentMethod : 'consult',
      notes: String(body.notes || '').trim() || undefined,
      couponCode: appliedCoupon,
      discountAmount: discountAmount || undefined,
      items: orderItems,
      subtotal,
      shippingFee,
      total: afterDiscount + shippingFee,
      messages: [],
      status: 'pending',
      stockReserved: true,
      stockReleased: false,
      createdAt: new Date().toISOString(),
    };

    // مسیر سریع مشتری قدیمی: سابقه ready_to_ship|shipped|delivered + سوئیچ تنظیمات
    const autoConfirm = store.settings.autoConfirmReturningCustomers !== false; // پیش‌فرض روشن
    const phoneDigits = String(phone || '').replace(/\D/g, '');
    const isReturning =
      autoConfirm &&
      phoneDigits.length >= 7 &&
      (store.orders || []).some((prev) => {
        const op = String(prev.phone || '').replace(/\D/g, '');
        if (!op) return false;
        const match =
          op === phoneDigits ||
          op.slice(-7) === phoneDigits.slice(-7) ||
          op.endsWith(phoneDigits.slice(-10)) ||
          phoneDigits.endsWith(op.slice(-10));
        return (
          match &&
          (prev.status === 'ready_to_ship' ||
            prev.status === 'shipped' ||
            prev.status === 'delivered')
        );
      });

    if (!order.timeline) order.timeline = [];
    if (isReturning) {
      order.status = 'awaiting_payment';
      order.confirmedAt = new Date().toISOString();
      order.customerMessage =
        'منتظر پرداخت: مبلغ را واریز و تصویر فیش واریزی را همین‌جا یا از «حساب من» ارسال کنید.';
      pushOrderEvent(
        order,
        'system',
        'fast_track',
        'مسیر سریع مشتری قدیمی — مستقیم awaiting_payment (منتظر پرداخت).',
        true
      );
      pushOrderEvent(order, 'system', 'status:awaiting_payment', order.customerMessage, false);
    } else {
      pushOrderEvent(order, 'customer', 'created', 'درخواست سفارش ثبت شد و منتظر تأیید فروشگاه است.');
      order.customerMessage =
        'درخواست شما ثبت شد. پس از تأیید فروشگاه می‌توانید فیش واریزی را بارگذاری کنید.';
    }

    store.orders.unshift(order);
    await writeStore(env, store);
    return json(
      {
        ...order,
        fastTrack: isReturning,
        paymentCardNumber: isReturning ? store.settings.paymentCardNumber || '' : undefined,
        paymentCardHolder: isReturning ? store.settings.paymentCardHolder || '' : undefined,
        paymentBankName: isReturning ? store.settings.paymentBankName || '' : undefined,
      },
      201
    );
  }

  // Public AI Advisor
  if (pathname === '/api/ai/advisor' && method === 'POST') {
    if (!hasGeminiKey(env)) {
      return json(
        { error: 'سرویس مشاوره هوشمند روی Cloudflare هنوز کلید GEMINI_API_KEY ندارد.' },
        503
      );
    }
    const body = await readJsonBody<{
      goal?: string;
      activity?: string;
      caffeineSensitive?: boolean;
      bmi?: number;
      notes?: string;
    }>(request);
    const goal = String(body.goal || '').trim();
    if (!goal) return json({ error: 'لطفاً هدف اصلی خود را انتخاب کنید.' }, 400);
    const store = await readStore(env);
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
    try {
      const prompt = [
        `هدف اصلی: ${goal}`,
        `تحرک هفتگی: ${body.activity || 'متوسط'}`,
        `حساسیت به کافئین: ${body.caffeineSensitive ? 'بله' : 'خیر'}`,
        body.bmi ? `BMI: ${Number(body.bmi).toFixed(1)}` : '',
        body.notes ? `توضیحات: ${body.notes}` : '',
        `فهرست محصولات موجود (فقط از این idها انتخاب کن):\n${JSON.stringify(availableProducts)}`,
      ]
        .filter(Boolean)
        .join('\n');
      const parsed = await callGeminiJson<{
        summary: string;
        dailyHabits: string[];
        recommendations: Array<{ productId: string; reason: string }>;
        safetyDisclaimer: string;
      }>(
        env,
        'تو مشاور متخصص سبک زندگی سالم فروشگاه باربی باش هستی. به فارسی روان و بدون اغراق تبلیغاتی پاسخ بده و حداکثر ۳ محصول را فقط با id دقیق از فهرست انتخاب کن.',
        prompt,
        {
          type: 'OBJECT',
          properties: {
            summary: { type: 'STRING' },
            dailyHabits: { type: 'ARRAY', items: { type: 'STRING' } },
            recommendations: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: { productId: { type: 'STRING' }, reason: { type: 'STRING' } },
                required: ['productId', 'reason'],
              },
            },
            safetyDisclaimer: { type: 'STRING' },
          },
          required: ['summary', 'dailyHabits', 'recommendations', 'safetyDisclaimer'],
        }
      );
      const validIds = new Set(availableProducts.map((p) => p.id));
      parsed.recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.filter((r) => validIds.has(r.productId))
        : [];
      return json(parsed);
    } catch (err) {
      return json(
        { error: `خطا در تولید توصیه هوشمند: ${err instanceof Error ? err.message : 'خطای نامشخص'}` },
        502
      );
    }
  }

  // Admin auth
  if (pathname === '/api/admin/login' && method === 'POST') {
    const body = await readJsonBody<{ password?: string }>(request);
    const password = String(body.password || '');
    if (!password) return json({ error: 'رمز عبور را وارد کنید.' }, 400);
    const store = await readStore(env);
    const ok = await verifyAdminPassword(password, store, env);
    if (!ok) return json({ error: 'رمز عبور اشتباه است.' }, 401);
    const token = randomHex(32);
    const sessions = await readSessions(env);
    sessions[token] = Date.now() + SESSION_TTL_MS;
    await writeSessions(env, sessions);
    return json({ token });
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    const token = extractToken(request);
    if (token) {
      const sessions = await readSessions(env);
      delete sessions[token];
      await writeSessions(env, sessions);
    }
    return json({ ok: true });
  }

  if (pathname === '/api/admin/me' && method === 'GET') {
    return json({ authenticated: await isAdminAuthenticated(request, env) });
  }

    if (pathname === '/api/orders/mine' && method === 'GET') {
    const phone = String(url.searchParams.get('phone') || '').replace(/\D/g, '');
    if (phone.length < 10) return json({ error: 'شماره موبایل معتبر نیست' }, 400);
    const store = await readStore(env);
    const norm = (p: string) => {
      let d = String(p || '').replace(/\D/g, '');
      if (d.startsWith('98') && d.length >= 12) d = '0' + d.slice(2);
      if (d.length === 10 && d.startsWith('9')) d = '0' + d;
      return d;
    };
    const key = norm(phone);
    const mine = (store.orders || []).filter((o) => {
      const op = norm(o.phone);
      return op === key || op.endsWith(key.slice(-10)) || key.endsWith(op.slice(-10));
    });
    return json({ success: true, orders: mine });
  }

  // بارگذاری / تعویض فیش توسط مشتری (تا ۳ تصویر)
  

  // —— صندوق پیام درون‌برنامه‌ای ——
  if (pathname === '/api/inbox/mine' && method === 'GET') {
    const url = new URL(request.url);
    const phone = String(url.searchParams.get('phone') || '').replace(/\D/g, '');
    if (phone.length < 7) return json({ success: false, error: 'شماره نامعتبر' }, 400);
    const store = await readStore(env);
    const all = Array.isArray(store.inboxMessages) ? store.inboxMessages : [];
    // خریدار؟
    const isBuyer = (store.orders || []).some((o) => {
      const op = String(o.phone || '').replace(/\D/g, '');
      return (
        op &&
        (op.endsWith(phone.slice(-7)) || phone.endsWith(op.slice(-7))) &&
        (o.status === 'ready_to_ship' || o.status === 'shipped' || o.status === 'delivered' || o.status === 'payment_review' || o.status === 'confirmed' || o.status === 'awaiting_payment')
      );
    });
    const list = all
      .filter((m) => {
        if (!m.audience || m.audience === 'all') return true;
        if (m.audience === 'buyers') return isBuyer;
        if (m.audience === 'phones') {
          const targets = Array.isArray(m.targetPhones) ? m.targetPhones : [];
          return targets.some((tp) => {
            const t = String(tp || '').replace(/\D/g, '');
            return t && (t.endsWith(phone.slice(-7)) || phone.endsWith(t.slice(-7)));
          });
        }
        return false;
      })
      .map((m) => ({
        id: m.id,
        title: m.title,
        body: m.body,
        createdAt: m.createdAt,
        audience: m.audience,
        orderId: m.orderId,
        read: Boolean(m.readBy && m.readBy[phone.slice(-10)]),
        replies: Array.isArray(m.replies)
          ? m.replies.filter((r) => {
              const fp = String(r.fromPhone || '').replace(/\D/g, '');
              return fp && (fp.endsWith(phone.slice(-7)) || phone.endsWith(fp.slice(-7)));
            })
          : [],
      }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const unread = list.filter((m) => !m.read).length;
    return json({ success: true, messages: list, unread });
  }

  if (pathname === '/api/inbox/read' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as { phone?: string; ids?: string[] };
    const phone = String(body.phone || '').replace(/\D/g, '');
    if (phone.length < 7) return json({ success: false, error: 'شماره نامعتبر' }, 400);
    const store = await readStore(env);
    if (!Array.isArray(store.inboxMessages)) store.inboxMessages = [];
    const key = phone.slice(-10);
    const ids = Array.isArray(body.ids) ? body.ids : null;
    for (const m of store.inboxMessages) {
      if (ids && !ids.includes(m.id)) continue;
      if (!m.readBy) m.readBy = {};
      m.readBy[key] = true;
    }
    await writeStore(env, store);
    return json({ success: true });
  }


  if (pathname === '/api/inbox/reply' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      phone?: string;
      messageId?: string;
      text?: string;
    };
    const phone = String(body.phone || '').replace(/\D/g, '');
    const messageId = String(body.messageId || '').trim();
    const text = String(body.text || '').trim().slice(0, 1000);
    if (phone.length < 7) return json({ success: false, error: 'شماره نامعتبر' }, 400);
    if (!messageId) return json({ success: false, error: 'شناسه پیام لازم است' }, 400);
    if (text.length < 2) return json({ success: false, error: 'متن پاسخ خیلی کوتاه است' }, 400);

    const store = await readStore(env);
    if (!Array.isArray(store.inboxMessages)) store.inboxMessages = [];
    const msg = store.inboxMessages.find((m: { id: string }) => m.id === messageId);
    if (!msg) return json({ success: false, error: 'پیام یافت نشد' }, 404);

    if (!Array.isArray(msg.replies)) msg.replies = [];
    const reply = {
      id: `reply-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      createdAt: new Date().toISOString(),
      fromPhone: phone,
      fromName: '',
    };
    // نام مشتری از سفارش یا رفرال
    try {
      const storeAny = store as WorkerStore & { referralUsers?: Array<{ phone?: string; name?: string }> };
      const refUser = (storeAny.referralUsers || []).find((u) => {
        const up = String(u.phone || '').replace(/\D/g, '');
        return up && (up.endsWith(phone.slice(-7)) || phone.endsWith(up.slice(-7)));
      });
      if (refUser?.name) reply.fromName = String(refUser.name);
    } catch { /* */ }

    msg.replies.push(reply);
    // پرچم برای ادمین: پیام پاسخ‌داده شده
    msg.hasCustomerReply = true;
    msg.lastReplyAt = reply.createdAt;

    // علامت خوانده‌شده برای همین مشتری
    if (!msg.readBy) msg.readBy = {};
    msg.readBy[phone.slice(-10)] = true;

    await writeStore(env, store);
    return json({ success: true, reply });
  }

  if (pathname === '/api/admin/inbox/broadcast' && method === 'POST') {
    if (!(await isAdminAuthenticated(request, env))) {
      return json({ success: false, error: 'دسترسی ادمین لازم است' }, 401);
    }
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      body?: string;
      audience?: string;
      targetPhones?: string[];
      orderIds?: string[];
    };
    const title = String(body.title || '').trim().slice(0, 120);
    const msgBody = String(body.body || '').trim().slice(0, 2000);
    if (!title || !msgBody) return json({ success: false, error: 'عنوان و متن لازم است' }, 400);
    const rawPhones = Array.isArray(body.targetPhones)
      ? body.targetPhones.map((p) => String(p || '').replace(/\D/g, '').slice(-10)).filter((p) => p.length >= 7)
      : [];
    let audience: 'all' | 'buyers' | 'phones' = 'all';
    if (rawPhones.length) audience = 'phones';
    else if (body.audience === 'buyers') audience = 'buyers';
    else if (body.audience === 'phones') audience = 'phones';
    const store = await readStore(env);
    if (!Array.isArray(store.inboxMessages)) store.inboxMessages = [];
    const msg = {
      id: `inbox-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      body: msgBody,
      createdAt: new Date().toISOString(),
      audience,
      targetPhones: audience === 'phones' ? Array.from(new Set(rawPhones)) : undefined,
      readBy: {},
    };
    store.inboxMessages.unshift(msg);
    if (store.inboxMessages.length > 300) store.inboxMessages = store.inboxMessages.slice(0, 300);
    // ثبت زمان یادآوری روی سفارش‌های مرتبط
    if (Array.isArray(body.orderIds) && body.orderIds.length) {
      const idSet = new Set(body.orderIds.map(String));
      const nowIso = new Date().toISOString();
      for (const o of store.orders) {
        if (idSet.has(o.id)) o.lastPaymentReminderAt = nowIso;
      }
    }
    await writeStore(env, store);
    return json({ success: true, message: msg, recipients: audience === 'phones' ? rawPhones.length : audience });
  }

  if (pathname === '/api/admin/inbox' && method === 'GET') {
    if (!(await isAdminAuthenticated(request, env))) {
      return json({ success: false, error: 'دسترسی ادمین لازم است' }, 401);
    }
    const store = await readStore(env);
    const list = Array.isArray(store.inboxMessages) ? store.inboxMessages : [];
    return json({ success: true, messages: list });
  }


  // —— پیام درون‌سفارشی (چت پینگ‌پونگ) ——
  if (pathname.startsWith('/api/orders/') && pathname.endsWith('/messages') && method === 'POST') {
    const id = decodeURIComponent(pathname.slice('/api/orders/'.length, -'/messages'.length));
    const body = (await request.json().catch(() => ({}))) as {
      text?: string;
      role?: string;
      phone?: string;
    };
    const text = String(body.text || '').trim().slice(0, 1000);
    if (!text) return json({ success: false, error: 'متن پیام خالی است' }, 400);
    const role = body.role === 'admin' ? 'admin' : 'customer';
    const store = await readStore(env);
    const order = (store.orders || []).find((o) => o.id === id);
    if (!order) return json({ success: false, error: 'سفارش یافت نشد' }, 404);

    if (role === 'admin') {
      if (!(await isAdminAuthenticated(request, env))) {
        return json({ success: false, error: 'دسترسی ادمین لازم است' }, 401);
      }
    } else {
      const digits = String(body.phone || '').replace(/\D/g, '');
      const op = String(order.phone || '').replace(/\D/g, '');
      if (!digits || !op.endsWith(digits.slice(-7))) {
        return json({ success: false, error: 'احراز هویت ناموفق' }, 403);
      }
    }

    if (!Array.isArray(order.messages)) order.messages = [];
    const msg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: role as 'customer' | 'admin',
      text,
      createdAt: new Date().toISOString(),
      readByCustomer: role === 'customer',
      readByAdmin: role === 'admin',
    };
    order.messages.push(msg);
    if (order.messages.length > 80) order.messages = order.messages.slice(-80);
    order.updatedAt = new Date().toISOString();
    pushOrderEvent(
      order,
      role === 'admin' ? 'admin' : 'customer',
      'chat',
      role === 'admin' ? `پیام ادمین: ${text.slice(0, 80)}` : `پیام مشتری: ${text.slice(0, 80)}`,
      false
    );
    await writeStore(env, store);
    return json({ success: true, message: msg, messages: order.messages });
  }


  if (pathname.startsWith('/api/orders/') && pathname.endsWith('/messages/edit') && method === 'POST') {
    const id = decodeURIComponent(pathname.slice('/api/orders/'.length, -'/messages/edit'.length));
    const body = (await request.json().catch(() => ({}))) as {
      messageId?: string;
      text?: string;
      role?: string;
      phone?: string;
    };
    const messageId = String(body.messageId || '').trim();
    const text = String(body.text || '').trim().slice(0, 1000);
    const role = body.role === 'admin' ? 'admin' : 'customer';
    if (!messageId || text.length < 1) return json({ success: false, error: 'پیام نامعتبر' }, 400);

    const store = await readStore(env);
    const order = (store.orders || []).find((o) => o.id === id);
    if (!order) return json({ success: false, error: 'سفارش یافت نشد' }, 404);

    if (role === 'admin') {
      if (!(await isAdminAuthenticated(request, env))) {
        return json({ success: false, error: 'دسترسی ادمین لازم است' }, 401);
      }
    } else {
      const digits = String(body.phone || '').replace(/\D/g, '');
      const op = String(order.phone || '').replace(/\D/g, '');
      if (!digits || (!op.endsWith(digits.slice(-7)) && !digits.endsWith(op.slice(-7)))) {
        return json({ success: false, error: 'احراز هویت ناموفق' }, 403);
      }
    }

    if (!Array.isArray(order.messages)) order.messages = [];
    const idx = order.messages.findIndex((m) => m.id === messageId);
    if (idx < 0) return json({ success: false, error: 'پیام یافت نشد' }, 404);
    const target = order.messages[idx];
    if (target.sender !== role) return json({ success: false, error: 'فقط پیام خودتان را می‌توانید ویرایش کنید' }, 403);

    // فقط آخرین پیام خود کاربر و فقط اگر طرف مقابل هنوز پاسخ نداده
    const ownIndices = order.messages
      .map((m, i) => (m.sender === role ? i : -1))
      .filter((i) => i >= 0);
    const lastOwn = ownIndices.length ? ownIndices[ownIndices.length - 1] : -1;
    if (idx !== lastOwn) {
      return json({ success: false, error: 'فقط آخرین پیام خودتان قابل ویرایش است' }, 400);
    }
    const after = order.messages.slice(idx + 1);
    const otherReplied = after.some((m) => m.sender !== role);
    if (otherReplied) {
      return json({ success: false, error: 'پس از پاسخ طرف مقابل امکان ویرایش نیست' }, 400);
    }

    target.text = text;
    (target as { editedAt?: string }).editedAt = new Date().toISOString();
    order.updatedAt = new Date().toISOString();
    await writeStore(env, store);
    return json({ success: true, messages: order.messages });
  }

  if (pathname.startsWith('/api/orders/') && pathname.endsWith('/messages/read') && method === 'POST') {
    const id = decodeURIComponent(
      pathname.slice('/api/orders/'.length, -'/messages/read'.length)
    );
    const body = (await request.json().catch(() => ({}))) as { role?: string; phone?: string };
    const role = body.role === 'admin' ? 'admin' : 'customer';
    const store = await readStore(env);
    const order = (store.orders || []).find((o) => o.id === id);
    if (!order) return json({ success: false, error: 'سفارش یافت نشد' }, 404);
    if (role === 'admin') {
      if (!(await isAdminAuthenticated(request, env))) {
        return json({ success: false, error: 'دسترسی ادمین لازم است' }, 401);
      }
    } else {
      const digits = String(body.phone || '').replace(/\D/g, '');
      const op = String(order.phone || '').replace(/\D/g, '');
      if (!digits || !op.endsWith(digits.slice(-7))) {
        return json({ success: false, error: 'احراز هویت ناموفق' }, 403);
      }
    }
    if (!Array.isArray(order.messages)) order.messages = [];
    for (const m of order.messages) {
      if (role === 'customer' && m.sender === 'admin') m.readByCustomer = true;
      if (role === 'admin' && m.sender === 'customer') m.readByAdmin = true;
    }
    order.updatedAt = new Date().toISOString();
    await writeStore(env, store);
    return json({ success: true, messages: order.messages });
  }


  if (pathname.startsWith('/api/orders/') && pathname.endsWith('/receipt') && method === 'POST') {
    const id = decodeURIComponent(pathname.slice('/api/orders/'.length, -'/receipt'.length));
    const body = await readJsonBody<{
      phone?: string;
      receiptDataUrl?: string;
      /** 0..2 — جایگزینی یک اسلات؛ بدون slot به انتهای لیست اضافه می‌شود */
      slot?: number;
      /** جایگزینی کامل لیست (حداکثر ۳) */
      receiptDataUrls?: string[];
    }>(request);
    const phone = String(body.phone || '').replace(/\D/g, '');
    const store = await readStore(env);
    const order = store.orders.find((o) => o.id === id);
    if (!order) return json({ error: 'سفارش یافت نشد' }, 404);
    const op = order.phone.replace(/\D/g, '');
    if (phone.length >= 10 && !op.endsWith(phone.slice(-10)) && !phone.endsWith(op.slice(-10))) {
      return json({ error: 'شماره با سفارش مطابقت ندارد' }, 403);
    }
    if (order.status !== 'confirmed' && order.status !== 'awaiting_payment' && order.status !== 'payment_review') {
      return json({ error: 'فقط پس از تأیید سفارش می‌توانید فیش بارگذاری کنید' }, 400);
    }
    if (order.status === 'confirmed') {
      const start = order.confirmedAt || order.createdAt;
      const days = Math.floor((Date.now() - new Date(start).getTime()) / 86_400_000);
      if (days >= 7) {
        return json(
          {
            error:
              'مهلت ۷روزه بارگذاری فیش به پایان رسیده است. لطفاً با پشتیبانی هماهنگ کنید.',
          },
          400
        );
      }
    }

    const validateOne = (receipt: string) => {
      if (!receipt.startsWith('data:image/') || receipt.length > 2_500_000) {
        throw new Error('تصویر فیش معتبر نیست (حداکثر حدود ۲ مگابایت)');
      }
    };

    let urls = Array.isArray(order.paymentReceiptUrls)
      ? [...order.paymentReceiptUrls]
      : order.paymentReceiptUrl
        ? [order.paymentReceiptUrl]
        : [];

    try {
      if (Array.isArray(body.receiptDataUrls) && body.receiptDataUrls.length > 0) {
        const next = body.receiptDataUrls.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 3);
        for (const r of next) validateOne(r);
        urls = next;
      } else {
        const receipt = String(body.receiptDataUrl || '');
        validateOne(receipt);
        const slotRaw = body.slot;
        if (typeof slotRaw === 'number' && slotRaw >= 0 && slotRaw <= 2) {
          const padded = [urls[0] || '', urls[1] || '', urls[2] || ''];
          padded[slotRaw] = receipt;
          urls = padded.filter((u) => Boolean(u));
        } else if (urls.length >= 3) {
          urls[2] = receipt;
        } else {
          urls.push(receipt);
        }
      }
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : 'فیش نامعتبر' }, 400);
    }

    urls = urls.filter(Boolean).slice(0, 3);
    order.paymentReceiptUrls = urls;
    order.paymentReceiptUrl = urls[0];
    order.paymentReceiptAt = new Date().toISOString();
    order.status = 'payment_review';
    order.customerMessage = statusCustomerMessage('payment_review');
    pushOrderEvent(
      order,
      'customer',
      'receipt_uploaded',
      `فیش واریزی بارگذاری/به‌روز شد (${urls.length} تصویر).`,
      false
    );
    order.updatedAt = new Date().toISOString();
    await writeStore(env, store);
    return json({ success: true, order });
  }


  
  // ویرایش سفارش توسط مشتری (فقط pending یا confirmed قبل از ارسال)
  if (pathname.startsWith('/api/orders/') && pathname.endsWith('/customer-edit') && method === 'POST') {
    const id = decodeURIComponent(pathname.slice('/api/orders/'.length, -'/customer-edit'.length));
    const body = await readJsonBody<{
      phone?: string;
      customerName?: string;
      city?: string;
      address?: string;
      postalCode?: string;
      shippingMethod?: 'post' | 'tipax' | 'courier';
      shippingNote?: string;
      notes?: string;
    }>(request);
    const phone = String(body.phone || '').replace(/\D/g, '');
    const store = await readStore(env);
    const order = store.orders.find((o) => o.id === id);
    if (!order) return json({ error: 'سفارش یافت نشد' }, 404);
    const op = order.phone.replace(/\D/g, '');
    if (phone.length >= 10 && !op.endsWith(phone.slice(-10)) && !phone.endsWith(op.slice(-10))) {
      return json({ error: 'شماره با سفارش مطابقت ندارد' }, 403);
    }
    const recUrlsEdit = Array.isArray(order.paymentReceiptUrls) && order.paymentReceiptUrls.length
      ? order.paymentReceiptUrls.filter(Boolean)
      : order.paymentReceiptUrl
        ? [order.paymentReceiptUrl]
        : [];
    if (
      (order.status !== 'pending' && order.status !== 'confirmed' && order.status !== 'awaiting_payment') ||
      recUrlsEdit.length > 0
    ) {
      return json({ error: 'پس از بارگذاری فیش امکان ویرایش سفارش وجود ندارد' }, 400);
    }
    if (typeof body.customerName === 'string' && body.customerName.trim().length >= 2) {
      order.customerName = body.customerName.trim();
    }
    if (typeof body.city === 'string' && body.city.trim()) order.city = body.city.trim();
    if (typeof body.address === 'string' && body.address.trim().length >= 5) {
      order.address = body.address.trim();
    }
    if (typeof body.postalCode === 'string') order.postalCode = body.postalCode.trim() || undefined;
    if (body.shippingMethod === 'post' || body.shippingMethod === 'tipax' || body.shippingMethod === 'courier') {
      const cityForShip = typeof body.city === 'string' && body.city.trim() ? body.city : order.city;
      const shipErrEdit = assertShippingMethod(body.shippingMethod, cityForShip, store.settings);
      if (shipErrEdit) return json({ success: false, error: shipErrEdit }, 400);
      if (body.shippingMethod === 'tipax') return json({ success: false, error: 'ارسال با تیپاکس فعلاً غیرفعال است' }, 400);
      order.shippingMethod = body.shippingMethod as 'post' | 'courier';
    }
    if (typeof body.shippingNote === 'string') order.shippingNote = body.shippingNote.trim() || undefined;
    if (typeof body.notes === 'string') order.notes = body.notes.trim() || undefined;

    // ویرایش اقلام + همگام‌سازی موجودی رزرو
    if (Array.isArray((body as { items?: unknown }).items)) {
      const rawItems = (body as { items: Array<{ productId?: string; name?: string; quantity?: number; unitPrice?: number; variantLabel?: string }> }).items;
      const nextItems = rawItems
        .map((it) => ({
          productId: String(it.productId || ''),
          name: String(it.name || ''),
          quantity: Math.max(0, Math.floor(Number(it.quantity) || 0)),
          unitPrice: Math.max(0, Number(it.unitPrice) || 0),
          variantLabel: it.variantLabel ? String(it.variantLabel) : undefined,
        }))
        .filter((it) => it.productId && it.quantity > 0);
      if (nextItems.length === 0) {
        return json({ error: 'حداقل یک قلم کالا لازم است' }, 400);
      }
      // محاسبه اختلاف موجودی: آزادسازی قدیم + رزرو جدید
      const oldLines = (order.items || []).map((it) => ({ productId: it.productId, quantity: it.quantity }));
      const newLines = nextItems.map((it) => ({ productId: it.productId, quantity: it.quantity }));
      // delta map
      const delta = new Map<string, number>();
      for (const l of oldLines) delta.set(l.productId, (delta.get(l.productId) || 0) + l.quantity); // release = +
      for (const l of newLines) delta.set(l.productId, (delta.get(l.productId) || 0) - l.quantity); // reserve = -
      // validate negative deltas (need stock)
      for (const [pid, d] of delta) {
        if (d >= 0) continue; // only releasing or same
        const need = -d;
        const p = store.products.find((x) => x.id === pid);
        if (!p) return json({ error: 'محصول یافت نشد' }, 400);
        if ((p.stock || 0) < need) {
          return json({ error: `موجودی کافی برای «${p.name}» نیست (نیاز ${need}، موجود ${p.stock || 0})` }, 409);
        }
      }
      for (const [pid, d] of delta) {
        if (d === 0) continue;
        const p = store.products.find((x) => x.id === pid);
        if (!p) continue;
        p.stock = Math.max(0, (p.stock || 0) + d);
        p.inStock = p.stock > 0;
      }
      order.items = nextItems;
      order.total = nextItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
      pushOrderEvent(order, 'customer', 'items_updated', 'اقلام سفارش توسط مشتری ویرایش شد.', false);
    }
    order.updatedAt = new Date().toISOString();
    await writeStore(env, store);
    return json({ success: true, order });
  }

// لغو/حذف سفارش توسط مشتری (فقط pending)
  if (pathname === '/api/orders/cancel' && method === 'POST') {
    const body = await readJsonBody<{ phone?: string; orderId?: string }>(request);
    const phone = String(body.phone || '').replace(/\D/g, '');
    const orderId = String(body.orderId || '').trim();
    if (phone.length < 10 || !orderId) return json({ error: 'اطلاعات ناقص است' }, 400);
    const store = await readStore(env);
    const norm = (p: string) => {
      let d = String(p || '').replace(/\D/g, '');
      if (d.startsWith('98') && d.length >= 12) d = '0' + d.slice(2);
      if (d.length === 10 && d.startsWith('9')) d = '0' + d;
      return d;
    };
    const key = norm(phone);
    const idx = store.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) return json({ error: 'سفارش یافت نشد' }, 404);
    const order = store.orders[idx];
    const op = norm(order.phone);
    if (op !== key && !op.endsWith(key.slice(-10)) && !key.endsWith(op.slice(-10))) {
      return json({ error: 'دسترسی مجاز نیست' }, 403);
    }
    // حذف فقط تا قبل از ثبت فیش (pending / confirmed / awaiting_payment بدون فیش)
    const recUrls = Array.isArray(order.paymentReceiptUrls) && order.paymentReceiptUrls.length
      ? order.paymentReceiptUrls.filter(Boolean)
      : order.paymentReceiptUrl
        ? [order.paymentReceiptUrl]
        : [];
    const deletableStatus =
      order.status === 'pending' ||
      order.status === 'confirmed' ||
      order.status === 'awaiting_payment';
    if (order.status === 'cancelled') {
      store.orders.splice(idx, 1);
      await writeStore(env, store);
      return json({ success: true });
    }
    if (!deletableStatus || recUrls.length > 0) {
      return json({ error: 'فقط تا قبل از بارگذاری فیش می‌توانید سفارش را حذف کنید' }, 400);
    }
    if (shouldReleaseStockOnCancel(order.status as OrderStatus)) {
      restoreStockForOrder(store, order);
    }
    pushOrderEvent(order, 'customer', 'cancelled', 'سفارش توسط مشتری حذف شد.', false);
    store.orders.splice(idx, 1);
    await writeStore(env, store);
    return json({ success: true });
  }

// --- All routes below require Admin Authentication ---
  if (!(await isAdminAuthenticated(request, env))) {
    return json({ error: 'برای انجام این عملیات ابتدا وارد پنل مدیریت شوید.' }, 401);
  }

  // Change password
  if (pathname === '/api/admin/password' && method === 'POST') {
    const body = await readJsonBody<{ currentPassword?: string; newPassword?: string }>(request);
    const store = await readStore(env);
    const ok = await verifyAdminPassword(String(body.currentPassword || ''), store, env);
    if (!ok) return json({ error: 'رمز عبور فعلی صحیح نیست.' }, 400);
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) return json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' }, 400);
    store.adminAuth = await hashPasswordPbkdf2(newPassword);
    await writeStore(env, store);
    const currentToken = extractToken(request);
    const sessions: Record<string, number> = {};
    if (currentToken) sessions[currentToken] = Date.now() + SESSION_TTL_MS;
    await writeSessions(env, sessions);
    return json({ ok: true });
  }

  // Image upload
  if (pathname === '/api/upload' && method === 'POST') {
    const body = await readJsonBody<{ dataUrl?: string }>(request);
    const dataUrl = String(body.dataUrl || '');
    const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i.exec(dataUrl);
    if (!match) return json({ error: 'فرمت تصویر معتبر نیست.' }, 400);
    if (env.BARBIBASH_KV) {
      const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      const ext = mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1];
      const hash = randomHex(8);
      const filename = `img-${hash}-${Date.now().toString(36)}.${ext}`;
      await env.BARBIBASH_KV.put(`upload:${filename}`, JSON.stringify({ mime, base64: match[2] }));
      return json({ url: `/uploads/${filename}?v=${hash}` }, 201);
    }
    return json({ url: dataUrl }, 201);
  }

  // Products CRUD
  if (pathname === '/api/products' && method === 'POST') {
    const b = await readJsonBody<Partial<Product>>(request);
    const name = String(b.name || '').trim();
    const price = Number(b.price);
    const validCategories: CategoryId[] = ['slim', 'fatburn', 'detox', 'beauty', 'body', 'metabolism'];
    if (name.length < 2) return json({ error: 'نام محصول باید حداقل ۲ حرف باشد.' }, 400);
    if (!Number.isFinite(price) || price < 0) return json({ error: 'قیمت محصول معتبر نیست.' }, 400);
    if (!validCategories.includes(b.category as CategoryId))
      return json({ error: 'دسته‌بندی نامعتبر است.' }, 400);
    const store = await readStore(env);
    const stock = Math.max(0, Math.floor(Number(b.stock) || 0));
    const cmp = Number(b.compareAtPrice);
    const gallery = Array.isArray(b.gallery)
      ? b.gallery.map((u) => sanitizeImageUrl(String(u))).filter((u): u is string => Boolean(u))
      : [];
    const mainImage = sanitizeImageUrl(b.imageUrl) || gallery[0];
    const tags = Array.isArray(b.tags)
      ? Array.from(new Set(b.tags.map((t) => String(t).trim()).filter(Boolean)))
      : String(b.tag || '').trim()
        ? [String(b.tag).trim()]
        : [];
    const newProduct: Product = {
      id: `prod-${Date.now()}-${randomHex(2)}`,
      sku: String(b.sku || `BB-${Math.floor(200 + Math.random() * 799)}`).trim(),
      name,
      category: b.category as CategoryId,
      shortDescription: String(b.shortDescription || '').trim() || name,
      description: String(b.description || '').trim() || String(b.shortDescription || '').trim(),
      price: Math.round(price),
      compareAtPrice: Number.isFinite(cmp) && cmp > price ? Math.round(cmp) : undefined,
      stock,
      inStock: typeof b.inStock === 'boolean' ? b.inStock : stock > 0,
      published: typeof b.published === 'boolean' ? b.published : true,
      featured: Boolean(b.featured),
      tags,
      tag: tags[0] || undefined,
      keywords: Array.isArray(b.keywords)
        ? Array.from(new Set(b.keywords.map((k) => String(k).trim()).filter(Boolean))).slice(0, 12)
        : undefined,
      vesselTheme: b.vesselTheme || 'emerald-bottle',
      imageUrl: mainImage,
      gallery: gallery.length > 0 ? gallery : mainImage ? [mainImage] : undefined,
      origin: String(b.origin || '').trim() || undefined,
      packCount: String(b.packCount || '').trim() || undefined,
      benefits: Array.isArray(b.benefits) ? b.benefits.map((s) => String(s).trim()).filter(Boolean) : [],
      ingredients: Array.isArray(b.ingredients)
        ? b.ingredients.map((s) => String(s).trim()).filter(Boolean)
        : [],
      usage: String(b.usage || '').trim() || 'مطابق دستور مندرج روی بسته‌بندی مصرف شود.',
      safetyNote:
        String(b.safetyNote || '').trim() ||
        'در دوران بارداری، شیردهی یا مصرف داروهای خاص پیش از استفاده با پزشک مشورت کنید.',
      seoMeta: String(b.seoMeta || '').trim() || undefined,
      faqs: Array.isArray(b.faqs) ? b.faqs : undefined,
      variants: Array.isArray(b.variants) && b.variants.length > 0 ? b.variants : undefined,
      updatedAt: new Date().toISOString(),
    };
    store.products.unshift(newProduct);
    await writeStore(env, store);
    return json(newProduct, 201);
  }

  const dupMatch = /^\/api\/products\/([^/]+)\/duplicate$/.exec(pathname);
  if (dupMatch && method === 'POST') {
    const id = decodeURIComponent(dupMatch[1]);
    const store = await readStore(env);
    const orig = store.products.find((p) => p.id === id);
    if (!orig) return json({ error: 'محصول یافت نشد.' }, 404);
    const copy: Product = {
      ...orig,
      id: `prod-${Date.now()}-${randomHex(2)}`,
      sku: `${orig.sku}-COPY`,
      name: `${orig.name} (کپی)`,
      published: false,
      updatedAt: new Date().toISOString(),
    };
    store.products.unshift(copy);
    await writeStore(env, store);
    return json(copy, 201);
  }

  const prodMatch = /^\/api\/products\/([^/]+)$/.exec(pathname);
  if (prodMatch && method === 'PATCH') {
    const id = decodeURIComponent(prodMatch[1]);
    const b = await readJsonBody<Record<string, unknown>>(request);
    const store = await readStore(env);
    const product = store.products.find((p) => p.id === id);
    if (!product) return json({ error: 'محصول یافت نشد.' }, 404);
    const oldPrice = product.price;
    if (typeof b.name === 'string' && b.name.trim().length >= 2) product.name = b.name.trim();
    if (typeof b.sku === 'string' && b.sku.trim()) product.sku = b.sku.trim();
    if (['slim', 'fatburn', 'detox', 'beauty', 'body', 'metabolism'].includes(String(b.category))) {
      product.category = b.category as CategoryId;
    }
    if (typeof b.shortDescription === 'string') product.shortDescription = b.shortDescription.trim();
    if (typeof b.description === 'string') product.description = b.description.trim();
    if (b.price !== undefined) {
      const nextPrice = Number(b.price);
      if (!Number.isFinite(nextPrice) || nextPrice < 0)
        return json({ error: 'قیمت وارد شده معتبر نیست.' }, 400);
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
      if (typeof b.inStock !== 'boolean') product.inStock = nextStock > 0;
    }
    if (typeof b.inStock === 'boolean') product.inStock = b.inStock;
    if (typeof b.published === 'boolean') product.published = b.published;
    if (typeof b.featured === 'boolean') product.featured = b.featured;
    if (Array.isArray(b.tags)) {
      const cleaned = Array.from(new Set(b.tags.map((t) => String(t).trim()).filter(Boolean)));
      product.tags = cleaned;
      product.tag = cleaned[0] || undefined;
    } else if (b.tag !== undefined) {
      const single = String(b.tag || '').trim();
      product.tag = single || undefined;
      product.tags = single ? [single] : [];
    }
    if (Array.isArray(b.keywords)) {
      product.keywords = Array.from(
        new Set(b.keywords.map((k) => String(k).trim()).filter(Boolean))
      ).slice(0, 12);
    }
    if (typeof b.vesselTheme === 'string' && b.vesselTheme) product.vesselTheme = b.vesselTheme;
    if (b.imageUrl !== undefined) product.imageUrl = sanitizeImageUrl(String(b.imageUrl));
    if (Array.isArray(b.gallery)) {
      product.gallery = b.gallery
        .map((u) => sanitizeImageUrl(String(u)))
        .filter((u): u is string => Boolean(u));
    }
    if (b.origin !== undefined) product.origin = String(b.origin || '').trim() || undefined;
    if (b.packCount !== undefined) product.packCount = String(b.packCount || '').trim() || undefined;
    if (Array.isArray(b.benefits))
      product.benefits = b.benefits.map((s) => String(s).trim()).filter(Boolean);
    if (Array.isArray(b.ingredients))
      product.ingredients = b.ingredients.map((s) => String(s).trim()).filter(Boolean);
    if (typeof b.usage === 'string') product.usage = b.usage.trim();
    if (typeof b.safetyNote === 'string') product.safetyNote = b.safetyNote.trim();
    if (typeof b.seoMeta === 'string') product.seoMeta = b.seoMeta.trim() || undefined;
    if (b.variants !== undefined) {
      product.variants = Array.isArray(b.variants)
        ? b.variants
            .filter(
              (v): v is ProductVariant =>
                Boolean(v) &&
                typeof v === 'object' &&
                typeof (v as ProductVariant).label === 'string' &&
                (v as ProductVariant).label.trim().length > 0 &&
                Number.isFinite(Number((v as ProductVariant).price))
            )
            .map((v, idx) => ({
              id: String(v.id || `var-${idx}-${randomHex(2)}`).trim(),
              label: v.label.trim(),
              price: Math.max(0, Math.round(Number(v.price))),
              compareAtPrice:
                v.compareAtPrice && Number(v.compareAtPrice) > Number(v.price)
                  ? Math.round(Number(v.compareAtPrice))
                  : undefined,
            }))
        : undefined;
      if (product.variants && product.variants.length === 0) product.variants = undefined;
    }
    product.updatedAt = new Date().toISOString();
    await writeStore(env, store);
    return json(product);
  }

  if (prodMatch && method === 'DELETE') {
    const id = decodeURIComponent(prodMatch[1]);
    const store = await readStore(env);
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) return json({ error: 'محصول یافت نشد.' }, 404);
    store.products.splice(idx, 1);
    await writeStore(env, store);
    return json({ ok: true });
  }

  // Bulk price
  if (pathname === '/api/admin/bulk-price' && method === 'POST') {
    const body = await readJsonBody<{ category?: string; percentDelta?: number }>(request);
    const category = String(body.category || 'all');
    const percentDelta = Number(body.percentDelta);
    if (!Number.isFinite(percentDelta) || percentDelta < -60 || percentDelta > 100) {
      return json({ error: 'درصد تغییر قیمت باید بین -۶۰ تا +۱۰۰ باشد.' }, 400);
    }
    const store = await readStore(env);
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
    await writeStore(env, store);
    return json({ ok: true, updatedCount });
  }

  // Global discount
  if (pathname === '/api/admin/global-discount' && method === 'POST') {
    const body = await readJsonBody<{ percent?: number; announcementText?: string }>(request);
    const rawPct = Number(body.percent);
    if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 80) {
      return json({ error: 'درصد تخفیف سراسری باید بین ۰ تا ۸۰ باشد.' }, 400);
    }
    const percent = Math.round(rawPct);
    const store = await readStore(env);
    applyGlobalDiscountToStore(store, percent, new Date().toISOString());
    store.settings.announcementText =
      typeof body.announcementText === 'string' && body.announcementText.trim()
        ? body.announcementText.trim()
        : buildAnnouncementText(percent, store.settings.freeShippingThreshold);
    await writeStore(env, store);
    return json({
      ok: true,
      globalDiscount: percent,
      announcementText: store.settings.announcementText,
    });
  }

  // Merge duplicates
  if (pathname === '/api/admin/merge-duplicates' && method === 'POST') {
    const store = await readStore(env);
    const groups = new Map<string, Product[]>();
    for (const p of store.products) {
      const key = normalizeDuplicateKey(p.name);
      const arr = groups.get(key) || [];
      arr.push(p);
      groups.set(key, arr);
    }
    let mergedCount = 0;
    const merged: Product[] = [];
    for (const items of groups.values()) {
      if (items.length === 1) {
        merged.push(items[0]);
        continue;
      }
      mergedCount += items.length - 1;
      const sorted = [...items].sort((a, b) => (b.price || 0) - (a.price || 0));
      const winner: Product = { ...sorted[0] };
      const tags = new Set<string>();
      const kws = new Set<string>();
      for (const it of items) {
        (it.tags || []).forEach((t) => tags.add(t));
        if (it.tag) tags.add(it.tag);
        (it.keywords || []).forEach((k) => kws.add(k));
      }
      winner.tags = Array.from(tags);
      winner.tag = winner.tags[0] || undefined;
      winner.keywords = Array.from(kws).slice(0, 12);
      winner.updatedAt = new Date().toISOString();
      merged.push(winner);
    }
    store.products = merged;
    await writeStore(env, store);
    return json({ ok: true, mergedCount, remainingCount: store.products.length });
  }

  // Manual merge products
  if (pathname === '/api/admin/merge-products' && method === 'POST') {
    const body = await readJsonBody<{
      productIds?: string[];
      primaryId?: string;
      mergedName?: string;
      mode?: 'variants' | 'highest';
      variantLabels?: Record<string, string>;
    }>(request);
    const productIds = Array.from(
      new Set((Array.isArray(body.productIds) ? body.productIds : []).map((id) => String(id).trim()).filter(Boolean))
    );
    if (productIds.length < 2) return json({ error: 'برای ادغام، حداقل ۲ محصول را انتخاب کنید.' }, 400);
    const store = await readStore(env);
    const selected = productIds
      .map((id) => store.products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    if (selected.length < 2) return json({ error: 'محصولات انتخاب‌شده برای ادغام یافت نشدند.' }, 404);
    const mode = body.mode === 'highest' ? 'highest' : 'variants';
    const sortedAsc = [...selected].sort((a, b) => a.price - b.price);
    const sortedDesc = [...selected].sort((a, b) => b.price - a.price);
    const baseWinner =
      selected.find((p) => p.id === body.primaryId) || (mode === 'highest' ? sortedDesc[0] : sortedAsc[0]);
    const winner: Product = { ...baseWinner };
    if (body.mergedName && body.mergedName.trim().length >= 2) winner.name = body.mergedName.trim();
    const tagSet = new Set<string>();
    const kwSet = new Set<string>();
    const galSet = new Set<string>();
    for (const item of selected) {
      (item.tags || []).forEach((t) => tagSet.add(t));
      if (item.tag) tagSet.add(item.tag);
      (item.keywords || []).forEach((k) => kwSet.add(k));
      (item.gallery || []).forEach((g) => galSet.add(g));
      if (item.imageUrl) galSet.add(item.imageUrl);
    }
    winner.tags = Array.from(tagSet);
    winner.tag = winner.tags[0] || undefined;
    winner.keywords = Array.from(kwSet).slice(0, 12);
    if (galSet.size > 0) {
      winner.gallery = Array.from(galSet);
      winner.imageUrl = baseWinner.imageUrl || winner.gallery[0];
    }
    if (mode === 'highest') {
      winner.price = Math.max(...selected.map((x) => x.price));
      winner.stock = Math.max(...selected.map((x) => x.stock));
      winner.inStock = winner.stock > 0;
      winner.variants = undefined;
    } else {
      const variants: ProductVariant[] = [];
      for (const item of sortedAsc) {
        if (Array.isArray(item.variants) && item.variants.length > 0) {
          variants.push(...item.variants);
        } else {
          variants.push({
            id: `var-${item.id}`,
            label: (body.variantLabels?.[item.id] || item.packCount || item.name).trim(),
            price: Math.round(item.price),
            compareAtPrice:
              item.compareAtPrice && item.compareAtPrice > item.price ? item.compareAtPrice : undefined,
          });
        }
      }
      variants.sort((a, b) => a.price - b.price);
      winner.variants = variants;
      winner.price = variants[0].price;
      winner.compareAtPrice = variants[0].compareAtPrice;
      winner.stock = selected.reduce((s, x) => s + Math.max(0, x.stock), 0);
      winner.inStock = winner.stock > 0;
      winner.packCount = Array.from(new Set(variants.map((v) => v.label))).slice(0, 3).join(' / ');
    }
    winner.updatedAt = new Date().toISOString();
    const removedIds = selected.filter((p) => p.id !== winner.id).map((p) => p.id);
    const removedSet = new Set(removedIds);
    store.products = store.products
      .filter((p) => !removedSet.has(p.id))
      .map((p) => (p.id === winner.id ? winner : p));
    await writeStore(env, store);
    return json({ ok: true, mergedProduct: winner, removedIds });
  }

  // Admin Orders
  // سفارش‌های مشتری با موبایل



  if (pathname === '/api/orders' && method === 'GET') {
    const store = await readStore(env);
    const maint = runOrderMaintenance(store);
    if (maint.expiredPending + maint.expiredReceipt + maint.reminders > 0) await writeStore(env, store);
    return json(store.orders);
  }
  const ordMatch = /^\/api\/orders\/([^/]+)$/.exec(pathname);
  if (ordMatch && method === 'PATCH') {
    const id = decodeURIComponent(ordMatch[1]);
    const b = await readJsonBody<{ status?: OrderStatus; postalTrackingNumber?: string; internalNote?: string; confirmedAt?: string; shippingMethod?: 'post' | 'tipax' | 'courier'; shippingNote?: string; city?: string; address?: string; customerName?: string; phone?: string }>(
      request
    );
    const store = await readStore(env);
    const order = store.orders.find((o) => o.id === id);
    if (!order) return json({ error: 'سفارش یافت نشد.' }, 404);
    const prevStatus = order.status;
    if (b.status && ['pending', 'confirmed', 'payment_review', 'ready_to_ship', 'shipped', 'delivered', 'cancelled'].includes(b.status)) {
      if (!canTransition(prevStatus, b.status)) {
        return json(
          {
            error: `انتقال وضعیت از «${prevStatus}» به «${b.status}» مجاز نیست.`,
            allowed: ALLOWED_TRANSITIONS[prevStatus] || [],
          },
          400
        );
      }
      order.status = b.status;
    }
    if (order.status === 'confirmed' && !order.confirmedAt) {
      order.confirmedAt = new Date().toISOString();
    }
    if (typeof b.postalTrackingNumber === 'string') order.postalTrackingNumber = b.postalTrackingNumber.trim();
    if (typeof b.internalNote === 'string') order.internalNote = b.internalNote.trim();
    if (typeof (b as { customerMessage?: string }).customerMessage === 'string') {
      order.customerMessage = String((b as { customerMessage?: string }).customerMessage).trim() || undefined;
    }
    if (typeof (b as { cancelReason?: string }).cancelReason === 'string') {
      order.cancelReason = String((b as { cancelReason?: string }).cancelReason).trim() || undefined;
    }
    // همگام‌سازی شفاف وضعیت برای مشتری
    if (order.status !== prevStatus) {
      const track = order.postalTrackingNumber || '';
      const autoMsg =
        (typeof (b as { customerMessage?: string }).customerMessage === 'string' &&
          String((b as { customerMessage?: string }).customerMessage).trim()) ||
        (order.status === 'cancelled'
          ? order.customerMessage || order.cancelReason || 'سفارش لغو شد.'
          : statusCustomerMessage(order.status, track));
      order.customerMessage = autoMsg;
      pushOrderEvent(
        order,
        'admin',
        `status:${order.status}`,
        autoMsg,
        false
      );
      if (
        order.status === 'cancelled' &&
        shouldReleaseStockOnCancel(prevStatus)
      ) {
        if (restoreStockForOrder(store, order)) {
          pushOrderEvent(order, 'system', 'stock_restored', 'موجودی اقلام به انبار برگشت.', true);
        }
      }
      if (order.status === 'ready_to_ship' || order.status === 'payment_review') {
        order.paymentConfirmedAt = order.paymentConfirmedAt || new Date().toISOString();
      }
    } else if (typeof b.postalTrackingNumber === 'string' && b.postalTrackingNumber.trim()) {
      const msg = `کد رهگیری به‌روز شد: ${b.postalTrackingNumber.trim()}`;
      order.customerMessage = msg;
      pushOrderEvent(order, 'admin', 'tracking_updated', msg, false);
    }
    if (Array.isArray((b as { paymentReceiptUrls?: string[] }).paymentReceiptUrls)) {
      order.paymentReceiptUrls = ((b as { paymentReceiptUrls?: string[] }).paymentReceiptUrls || [])
        .map((u) => String(u || '').trim())
        .filter(Boolean)
        .slice(0, 3);
      order.paymentReceiptUrl = order.paymentReceiptUrls[0];
    }
    order.updatedAt = new Date().toISOString();
    if (b.shippingMethod === 'post' || b.shippingMethod === 'tipax' || b.shippingMethod === 'courier') {
      const cityForShip = typeof b.city === 'string' && b.city.trim() ? b.city : order.city;
      const shipErrAdm = assertShippingMethod(b.shippingMethod, cityForShip, store.settings);
      if (shipErrAdm) return json({ success: false, error: shipErrAdm }, 400);
      order.shippingMethod = (b.shippingMethod === 'tipax' ? order.shippingMethod : b.shippingMethod) as typeof order.shippingMethod;
    }
    if (typeof b.shippingNote === 'string') order.shippingNote = b.shippingNote.trim();
    if (typeof b.city === 'string' && b.city.trim()) order.city = b.city.trim();
    if (typeof b.address === 'string' && b.address.trim()) order.address = b.address.trim();
    if (typeof b.customerName === 'string' && b.customerName.trim()) order.customerName = b.customerName.trim();
    if (typeof b.phone === 'string' && b.phone.trim()) order.phone = b.phone.trim();
    await writeStore(env, store);
    return json(order);
  }

  // Admin Coupons
  if (pathname === '/api/admin/coupons' && method === 'GET') {
    return json((await readStore(env)).coupons);
  }
  if (pathname === '/api/admin/coupons' && method === 'POST') {
    const b = await readJsonBody<{ code?: string; percent?: number; maxUses?: number; expiresAt?: string }>(
      request
    );
    const code = String(b.code || '').trim().toUpperCase();
    const percent = Math.max(1, Math.min(80, Math.round(Number(b.percent) || 0)));
    const maxUses = Math.max(1, Math.round(Number(b.maxUses) || 50));
    if (code.length < 3) return json({ error: 'کد تخفیف باید حداقل ۳ حرف باشد.' }, 400);
    const store = await readStore(env);
    if (store.coupons.some((c) => c.code.toUpperCase() === code))
      return json({ error: 'این کد تخفیف قبلاً ثبت شده است.' }, 400);
    const coupon: Coupon = {
      id: `cpn-${Date.now()}`,
      code,
      percent,
      maxUses,
      usedCount: 0,
      active: true,
      expiresAt: b.expiresAt ? String(b.expiresAt).trim() : undefined,
      createdAt: new Date().toISOString(),
    };
    store.coupons.unshift(coupon);
    await writeStore(env, store);
    return json(coupon, 201);
  }
  const cpnMatch = /^\/api\/admin\/coupons\/([^/]+)$/.exec(pathname);
  if (cpnMatch && method === 'PATCH') {
    const id = decodeURIComponent(cpnMatch[1]);
    const b = await readJsonBody<{ active?: boolean }>(request);
    const store = await readStore(env);
    const c = store.coupons.find((x) => x.id === id);
    if (!c) return json({ error: 'کد تخفیف یافت نشد.' }, 404);
    if (typeof b.active === 'boolean') c.active = b.active;
    await writeStore(env, store);
    return json(c);
  }
  if (cpnMatch && method === 'DELETE') {
    const id = decodeURIComponent(cpnMatch[1]);
    const store = await readStore(env);
    store.coupons = store.coupons.filter((c) => c.id !== id);
    await writeStore(env, store);
    return json({ ok: true });
  }

  // Admin Reviews
  if (pathname === '/api/admin/reviews' && method === 'GET') {
    return json((await readStore(env)).reviews);
  }
  const revMatch = /^\/api\/admin\/reviews\/([^/]+)$/.exec(pathname);
  if (revMatch && method === 'PATCH') {
    const id = decodeURIComponent(revMatch[1]);
    const b = await readJsonBody<{ approved?: boolean }>(request);
    const store = await readStore(env);
    const r = store.reviews.find((x) => x.id === id);
    if (!r) return json({ error: 'نظر یافت نشد.' }, 404);
    if (typeof b.approved === 'boolean') r.approved = b.approved;
    await writeStore(env, store);
    return json(r);
  }
  if (revMatch && method === 'DELETE') {
    const id = decodeURIComponent(revMatch[1]);
    const store = await readStore(env);
    store.reviews = store.reviews.filter((r) => r.id !== id);
    await writeStore(env, store);
    return json({ ok: true });
  }

  // Admin Restock Alerts
  if (pathname === '/api/admin/restock-alerts' && method === 'GET') {
    return json((await readStore(env)).restockAlerts);
  }
  const altMatch = /^\/api\/admin\/restock-alerts\/([^/]+)$/.exec(pathname);
  if (altMatch && method === 'PATCH') {
    const id = decodeURIComponent(altMatch[1]);
    const b = await readJsonBody<{ notified?: boolean }>(request);
    const store = await readStore(env);
    const a = store.restockAlerts.find((x) => x.id === id);
    if (!a) return json({ error: 'اعلان یافت نشد.' }, 404);
    if (typeof b.notified === 'boolean') a.notified = b.notified;
    await writeStore(env, store);
    return json(a);
  }
  if (altMatch && method === 'DELETE') {
    const id = decodeURIComponent(altMatch[1]);
    const store = await readStore(env);
    store.restockAlerts = store.restockAlerts.filter((a) => a.id !== id);
    await writeStore(env, store);
    return json({ ok: true });
  }

  // Admin Analytics & Health
  if (pathname === '/api/admin/analytics' && method === 'GET') {
    const store = await readStore(env);
    return json({ analytics: store.analytics, priceLogs: store.priceLogs });
  }
  if (pathname === '/api/admin/health' && method === 'GET') {
    const store = await readStore(env);
    return json({
      productsCount: store.products.length,
      publishedProductsCount: store.products.filter((p) => p.published !== false).length,
      ordersCount: store.orders.length,
      articlesCount: store.articles.length,
      reviewsCount: store.reviews.length,
      pendingReviewsCount: store.reviews.filter((r) => !r.approved).length,
      restockAlertsCount: store.restockAlerts.filter((a) => !a.notified).length,
      storeSizeBytes: new TextEncoder().encode(JSON.stringify(store)).byteLength,
      uploadsCount: 0,
      uptimeSeconds: Math.floor((Date.now() - BOOT_TIME) / 1000),
      storageMode: getStorageMode(env),
    });
  }

  // Exports & Backup
  if (pathname === '/api/admin/export/orders.csv' && method === 'GET') {
    const store = await readStore(env);
    const header = ['TrackingCode', 'Customer', 'Phone', 'City', 'Address', 'Status', 'Payment', 'Coupon', 'Total', 'PostalTracking', 'Date'];
    const rows = store.orders.map((o) => [
      o.trackingCode, o.customerName, o.phone, o.city, o.address, o.status, o.paymentMethod,
      o.couponCode || '', o.total, o.postalTrackingNumber || '', o.createdAt,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="barbibash-orders.csv"',
      },
    });
  }
  if (pathname === '/api/admin/export/products.csv' && method === 'GET') {
    const store = await readStore(env);
    const header = ['SKU', 'Name', 'Category', 'Tag', 'Featured', 'Origin', 'PackCount', 'Price', 'CompareAt', 'Stock', 'InStock', 'Published'];
    const rows = store.products.map((p) => [
      p.sku, p.name, p.category, p.tag || '', p.featured ? 'yes' : 'no', p.origin || '', p.packCount || '',
      p.price, p.compareAtPrice || '', p.stock, p.inStock ? 'yes' : 'no', p.published === false ? 'draft' : 'published',
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="barbibash-products.csv"',
      },
    });
  }
  if (pathname === '/api/admin/backup' && method === 'GET') {
    const store = await readStore(env);
    const safeBackup = { ...store, telegramBotToken: undefined, adminAuth: undefined };
    return new Response(JSON.stringify(safeBackup, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="barbibash-backup.json"',
      },
    });
  }
  if (pathname === '/api/admin/backup/restore' && method === 'POST') {
    const incoming = await readJsonBody<Partial<WorkerStore>>(request);
    if (!Array.isArray(incoming.products) || !Array.isArray(incoming.orders)) {
      return json({ error: 'فایل بکاپ معتبر نیست.' }, 400);
    }
    const current = await readStore(env);
    const restored: WorkerStore = ensureArrays({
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
    await writeStore(env, restored);
    return json({ ok: true });
  }

  // Articles
  if (pathname === '/api/articles' && method === 'POST') {
    const b = await readJsonBody<Partial<Article>>(request);
    const title = String(b.title || '').trim();
    if (title.length < 4) return json({ error: 'عنوان مقاله باید حداقل ۴ حرف باشد.' }, 400);
    const store = await readStore(env);
    const article: Article = {
      id: `art-${Date.now()}`,
      title,
      category: String(b.category || 'سبک زندگی').trim(),
      readTime: String(b.readTime || '۳ دقیقه مطالعه').trim(),
      publishedAt: new Date().toISOString(),
      excerpt: String(b.excerpt || '').trim(),
      content: Array.isArray(b.content)
        ? b.content.map((p) => String(p).trim()).filter(Boolean)
        : String(b.content || '')
            .split('\n')
            .map((p) => p.trim())
            .filter(Boolean),
      imageUrl: sanitizeImageUrl(b.imageUrl),
      seoMeta: String(b.seoMeta || '').trim() || undefined,
      accentTheme: b.accentTheme || 'emerald',
    };
    store.articles.unshift(article);
    await writeStore(env, store);
    return json(article, 201);
  }
  const artMatch = /^\/api\/articles\/([^/]+)$/.exec(pathname);
  if (artMatch && method === 'PATCH') {
    const id = decodeURIComponent(artMatch[1]);
    const b = await readJsonBody<Partial<Article>>(request);
    const store = await readStore(env);
    const idx = store.articles.findIndex((a) => a.id === id);
    if (idx < 0) return json({ error: 'مقاله یافت نشد.' }, 404);
    const prev = store.articles[idx];
    const title = b.title !== undefined ? String(b.title || '').trim() : prev.title;
    if (title.length < 4) return json({ error: 'عنوان مقاله باید حداقل ۴ حرف باشد.' }, 400);
    const updated: Article = {
      ...prev,
      title,
      category: b.category !== undefined ? String(b.category || '').trim() : prev.category,
      readTime: b.readTime !== undefined ? String(b.readTime || '').trim() : prev.readTime,
      excerpt: b.excerpt !== undefined ? String(b.excerpt || '').trim() : prev.excerpt,
      content: b.content !== undefined
        ? (Array.isArray(b.content)
            ? b.content.map((p) => String(p).trim()).filter(Boolean)
            : String(b.content || '').split('\n').map((p) => p.trim()).filter(Boolean))
        : prev.content,
      imageUrl: b.imageUrl !== undefined ? sanitizeImageUrl(b.imageUrl) : prev.imageUrl,
      seoMeta: b.seoMeta !== undefined ? (String(b.seoMeta || '').trim() || undefined) : prev.seoMeta,
      accentTheme: b.accentTheme !== undefined ? b.accentTheme : prev.accentTheme,
    };
    store.articles[idx] = updated;
    await writeStore(env, store);
    return json(updated);
  }
  if (artMatch && method === 'DELETE') {
    const id = decodeURIComponent(artMatch[1]);
    const store = await readStore(env);
    store.articles = store.articles.filter((a) => a.id !== id);
    await writeStore(env, store);
    return json({ ok: true });
  }

  // Settings
  if (pathname === '/api/settings' && method === 'PATCH') {
    const b = await readJsonBody<
      Partial<StoreSettings> & {
        telegramBotToken?: string;
        telegramChatId?: string;
        syncAnnouncement?: boolean;
      }
    >(request);
    const store = await readStore(env);
    const s = store.settings;
    const prevDiscount = s.globalDiscount ?? 0;
    const prevThreshold = s.freeShippingThreshold;
    const prevAutoText = buildAnnouncementText(prevDiscount, prevThreshold);
    if (typeof b.announcementEnabled === 'boolean') s.announcementEnabled = b.announcementEnabled;
    if (typeof b.autoConfirmReturningCustomers === 'boolean') {
      s.autoConfirmReturningCustomers = b.autoConfirmReturningCustomers;
    }
    if (typeof (b as { autoPaymentReminder24h?: boolean }).autoPaymentReminder24h === 'boolean') {
      s.autoPaymentReminder24h = Boolean((b as { autoPaymentReminder24h?: boolean }).autoPaymentReminder24h);
    }
    if (typeof b.tipaxEnabled === 'boolean') {
      s.tipaxEnabled = b.tipaxEnabled;
    }
    if (Array.isArray(b.courierAllowedCities)) {
      s.courierAllowedCities = b.courierAllowedCities
        .map((c: unknown) => String(c || '').trim())
        .filter(Boolean);
    }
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
    if (typeof (b as { paymentCardNumber?: string }).paymentCardNumber === 'string')
      (s as { paymentCardNumber?: string }).paymentCardNumber = String((b as { paymentCardNumber?: string }).paymentCardNumber).trim();
    if (typeof (b as { paymentCardHolder?: string }).paymentCardHolder === 'string')
      (s as { paymentCardHolder?: string }).paymentCardHolder = String((b as { paymentCardHolder?: string }).paymentCardHolder).trim();
    if (typeof (b as { paymentBankName?: string }).paymentBankName === 'string')
      (s as { paymentBankName?: string }).paymentBankName = String((b as { paymentBankName?: string }).paymentBankName).trim();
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
    await writeStore(env, store);
    return json(publicSettings(store));
  }

  // Admin AI helpers
  if (pathname === '/api/ai/product-copy' && method === 'POST') {
    if (!hasGeminiKey(env))
      return json({ error: 'کلید GEMINI_API_KEY در Secrets تنظیمات Cloudflare تعریف نشده است.' }, 503);
    const b = await readJsonBody<{
      name?: string;
      category?: string;
      keywords?: string;
      origin?: string;
      packCount?: string;
    }>(request);
    if (String(b.name || '').trim().length < 2) return json({ error: 'ابتدا نام محصول را وارد کنید.' }, 400);
    try {
      const parsed = await callGeminiJson(env,
        'تو نویسنده ارشد محتوا و متخصص سئو فارسی فروشگاه «باربی باش» هستی. توضیحات را روان و کامل بدون بریدگی متن و بدون ادعای پزشکی غیرایمن بنویس.',
        `نام: ${b.name}\nدسته: ${b.category || 'لاغری'}\nکشور: ${b.origin || ''}\nتعداد: ${b.packCount || ''}\nکلیدواژه‌ها: ${b.keywords || ''}`,
        {
          type: 'OBJECT',
          properties: {
            shortDescription: { type: 'STRING' },
            description: { type: 'STRING' },
            benefits: { type: 'ARRAY', items: { type: 'STRING' } },
            usage: { type: 'STRING' },
            seoMeta: { type: 'STRING' },
            keywords: { type: 'ARRAY', items: { type: 'STRING' } },
          },
          required: ['shortDescription', 'description', 'benefits', 'usage', 'seoMeta', 'keywords'],
        }
      );
      return json(parsed);
    } catch (err) {
      return json(
        { error: `خطا در تولید توضیحات هوشمند: ${err instanceof Error ? err.message : 'خطا'}` },
        502
      );
    }
  }

  if (pathname === '/api/ai/article-draft' && method === 'POST') {
    if (!hasGeminiKey(env))
      return json({ error: 'کلید GEMINI_API_KEY در Secrets تنظیمات Cloudflare تعریف نشده است.' }, 503);
    const b = await readJsonBody<{ topic?: string }>(request);
    if (String(b.topic || '').trim().length < 3) return json({ error: 'موضوع مقاله را وارد کنید.' }, 400);
    try {
      const parsed = await callGeminiJson(env,
        'تو سردبیر مجله سلامت فروشگاه «باربی باش» هستی. مقاله خواندنی و سئومحور به فارسی بنویس.',
        `موضوع مقاله: ${b.topic}`,
        {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' },
            category: { type: 'STRING' },
            readTime: { type: 'STRING' },
            excerpt: { type: 'STRING' },
            content: { type: 'ARRAY', items: { type: 'STRING' } },
            seoMeta: { type: 'STRING' },
          },
          required: ['title', 'category', 'readTime', 'excerpt', 'content', 'seoMeta'],
        }
      );
      return json(parsed);
    } catch (err) {
      return json(
        { error: `خطا در تولید مقاله هوشمند: ${err instanceof Error ? err.message : 'خطا'}` },
        502
      );
    }
  }


  if (pathname === '/api/ai/article-topics' && method === 'POST') {
    if (!hasGeminiKey(env))
      return json({ error: 'کلید GEMINI_API_KEY در Secrets تنظیمات Cloudflare تعریف نشده است.' }, 503);
    const body = await readJsonBody<{ seed?: string }>(request);
    const seed = String(body.seed || '').trim();
    const store = await readStore(env);
    try {
      const searches = Object.entries(store.analytics?.searchQueries || {})
        .sort((a, b) => Number(b[1]) - Number(a[1]))
        .slice(0, 8)
        .map(([q]) => q);
      const searchHint = searches.length
        ? `جستجوهای پرتکرار کاربران: ${searches.join('، ')}.`
        : '';
      const parsed = await callGeminiJson<{
        topics: Array<{ title: string; angle: string; category: string }>;
      }>(
        env,
        'تو استراتژیست محتوای سئو فروشگاه مکمل لاغری ایرانی «باربی باش» هستی. فقط JSON معتبر برگردان.',
        `۶ ایده موضوع مقاله فارسی برای جذب ترافیک گوگل و اعتماد خریدار پیشنهاد بده.
${seed ? `تمرکز یا کلمه کلیدی: ${seed}` : 'موضوعات متنوع: مقایسه محصول، راهنمای خرید، مکانیسم مکمل، اشتباهات رایج رژیم، دمنوش و چربی‌سوز.'}
${searchHint}
هر مورد: title (عنوان جذاب)، angle (زاویه محتوا در یک جمله)، category (مثل راهنمای خرید / مقایسه تخصصی / دانشنامه سلامت).`,
        {
          type: 'object',
          properties: {
            topics: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  angle: { type: 'string' },
                  category: { type: 'string' },
                },
                required: ['title', 'angle', 'category'],
              },
            },
          },
          required: ['topics'],
        }
      );
      return json(parsed);
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'خطا در پیشنهاد موضوع' }, 500);
    }
  }

  if (pathname === '/api/ai/article-image' && method === 'POST') {
    if (!hasGeminiKey(env))
      return json({ error: 'کلید GEMINI_API_KEY در Secrets تنظیمات Cloudflare تعریف نشده است.' }, 503);
    const body = await readJsonBody<{ title?: string; excerpt?: string }>(request);
    const title = String(body.title || '').trim();
    if (title.length < 3) return json({ error: 'عنوان مقاله برای ساخت تصویر لازم است.' }, 400);
    const excerpt = String(body.excerpt || '').trim();
    const prompt =
      `Create a clean, premium editorial cover image for a Persian wellness/supplement magazine article. ` +
      `Theme: healthy lifestyle, soft pink and ivory palette, no text, no logos, no watermark. ` +
      `Subject inspired by: ${title}. ${excerpt ? `Context: ${excerpt.slice(0, 180)}` : ''} ` +
      `Style: soft studio light, minimal, high-end ecommerce aesthetic, 16:9 composition.`;

    try {
      // Try Gemini image-capable model; if unavailable, return prompt only
      const host = ['generativelanguage', 'googleapis', 'com'].join('.');
      const models = [
        'gemini-2.5-flash-image',
        'gemini-2.0-flash-preview-image-generation',
        'gemini-2.0-flash-exp',
      ];
      let dataUrl: string | undefined;
      let lastErr = '';
      const geminiKeys = getGeminiApiKeys(env);
      outer: for (const apiKey of geminiKeys) {
        for (const model of models) {
          const res = await fetch(`https://${host}/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: {
                responseModalities: ['TEXT', 'IMAGE'],
              },
            }),
          });
          if (!res.ok) {
            lastErr = `${model}: ${res.status}`;
            if (res.status === 429 || res.status === 503) continue; // try next model/key
            continue;
          }
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: {
                parts?: Array<{ text?: string; inlineData?: { mimeType?: string; data?: string } }>;
              };
            }>;
          };
          const parts = data.candidates?.[0]?.content?.parts || [];
          for (const p of parts) {
            if (p.inlineData?.data) {
              const mime = p.inlineData.mimeType || 'image/png';
              dataUrl = `data:${mime};base64,${p.inlineData.data}`;
              break;
            }
          }
          if (dataUrl) break outer;
          lastErr = `${model}: no image part`;
        }
      }

      if (dataUrl && env.BARBIBASH_KV) {
        const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i.exec(dataUrl);
        if (match) {
          const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
          const ext = mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1];
          const filename = `ai-${Date.now()}-${randomHex(3)}.${ext}`;
          await env.BARBIBASH_KV.put(`upload:${filename}`, JSON.stringify({ mime, base64: match[2] }));
          return json({ url: `/uploads/${filename}`, prompt, note: 'تصویر توسط AI ساخته و ذخیره شد.' });
        }
      }
      if (dataUrl) {
        return json({ dataUrl, prompt, note: 'تصویر ساخته شد (بدون KV به‌صورت data URL).' });
      }
      return json({
        prompt,
        note: `ساخت خودکار تصویر در این مدل در دسترس نبود (${lastErr}). از پرامپت برای ابزار تصویرسازی استفاده کنید یا تصویر را دستی آپلود کنید.`,
      });
    } catch (err) {
      return json({
        prompt,
        note: err instanceof Error ? err.message : 'خطا در ساخت تصویر',
      });
    }
  }


  if (pathname === '/api/ai/bulk-product-copy' && method === 'POST') {
    if (!hasGeminiKey(env))
      return json({ error: 'کلید GEMINI_API_KEY در Secrets تنظیمات Cloudflare تعریف نشده است.' }, 503);
    const body = await readJsonBody<{ mode?: string }>(request);
    const mode = body.mode === 'all' ? 'all' : 'missing';
    const store = await readStore(env);
    const targets = store.products.filter((p) => {
      if (mode === 'all') return true;
      const seo = (p.seoMeta || '').trim();
      const short = (p.shortDescription || '').trim();
      return seo.length < 20 || short.length < 20;
    }).slice(0, 12);
    let updatedCount = 0;
    for (const p of targets) {
      try {
        const parsed = await callGeminiJson<{
          shortDescription: string;
          description: string;
          benefits: string[];
          usage: string;
          seoMeta: string;
          keywords?: string[];
        }>(
          env,
          'تو کپی‌رایتر فروشگاه مکمل ایرانی باربی باش هستی. لحن شفاف، بدون اغراق پزشکی. فقط JSON.',
          `برای محصول «${p.name}» دسته ${p.category} مبدأ ${p.origin || 'نامشخص'} متن فروشگاهی بنویس.`,
          {
            type: 'object',
            properties: {
              shortDescription: { type: 'string' },
              description: { type: 'string' },
              benefits: { type: 'array', items: { type: 'string' } },
              usage: { type: 'string' },
              seoMeta: { type: 'string' },
              keywords: { type: 'array', items: { type: 'string' } },
            },
            required: ['shortDescription', 'description', 'benefits', 'usage', 'seoMeta'],
          }
        );
        const idx = store.products.findIndex((x) => x.id === p.id);
        if (idx >= 0) {
          store.products[idx] = {
            ...store.products[idx],
            shortDescription: parsed.shortDescription || store.products[idx].shortDescription,
            description: parsed.description || store.products[idx].description,
            benefits: Array.isArray(parsed.benefits) && parsed.benefits.length
              ? parsed.benefits
              : store.products[idx].benefits,
            usage: parsed.usage || store.products[idx].usage,
            seoMeta: parsed.seoMeta || store.products[idx].seoMeta,
            keywords:
              Array.isArray(parsed.keywords) && parsed.keywords.length
                ? parsed.keywords
                : store.products[idx].keywords,
            updatedAt: new Date().toISOString(),
          };
          updatedCount += 1;
        }
      } catch {
        // continue next product
      }
    }
    if (updatedCount > 0) await writeStore(env, store);
    return json({ ok: true, updatedCount });
  }

  if (pathname === '/api/ai/generate-keywords' && method === 'POST') {
    if (!hasGeminiKey(env))
      return json({ error: 'کلید GEMINI_API_KEY در Secrets تنظیمات Cloudflare تعریف نشده است.' }, 503);
    const b = await readJsonBody<{ mode?: 'missing' | 'all' }>(request);
    const mode = b.mode === 'all' ? 'all' : 'missing';
    const store = await readStore(env);
    const targets = store.products.filter(
      (p) => mode === 'all' || !Array.isArray(p.keywords) || p.keywords.length === 0
    );
    if (targets.length === 0) return json({ ok: true, updatedCount: 0 });
    let updatedCount = 0;
    try {
      for (let i = 0; i < targets.length; i += 12) {
        const batch = targets.slice(i, i + 12);
        const parsed = await callGeminiJson<{ items: Array<{ id: string; keywords: string[] }> }>(
          env,
          'برای هر محصول ۶ تا ۸ کلمه کلیدی سئو فارسی/انگلیسی تولید کن.',
          JSON.stringify(batch.map((p) => ({ id: p.id, name: p.name, category: p.category }))),
          {
            type: 'OBJECT',
            properties: {
              items: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    id: { type: 'STRING' },
                    keywords: { type: 'ARRAY', items: { type: 'STRING' } },
                  },
                  required: ['id', 'keywords'],
                },
              },
            },
            required: ['items'],
          }
        );
        const map = new Map((parsed.items || []).map((it) => [it.id, it.keywords]));
        for (const p of batch) {
          const kw = map.get(p.id);
          if (Array.isArray(kw) && kw.length > 0) {
            p.keywords = Array.from(new Set(kw.map((k) => String(k).trim()).filter(Boolean))).slice(0, 10);
            p.updatedAt = new Date().toISOString();
            updatedCount += 1;
          }
        }
      }
      await writeStore(env, store);
      return json({ ok: true, updatedCount });
    } catch (err) {
      return json(
        { error: `خطا در تولید کلمات کلیدی: ${err instanceof Error ? err.message : 'خطا'}` },
        502
      );
    }
  }


  // Smart competitor domain scan: fetch page text + Gemini extract products (claims-neutral)
  if (pathname === '/api/ai/competitor-domain-scan' && method === 'POST') {
    if (!hasGeminiKey(env))
      return json({ error: 'کلید GEMINI_API_KEY در Secrets تنظیمات Cloudflare تعریف نشده است.' }, 503);
    const b = await readJsonBody<{
      domain?: string;
      url?: string;
      existingProducts?: Array<{
        id: string;
        name: string;
        category?: string;
        price?: number;
        ingredients?: string[];
        benefits?: string[];
        shortDescription?: string;
        description?: string;
      }>;
    }>(request);
    const domainRaw = String(b.domain || b.url || '').trim();
    if (domainRaw.length < 3) return json({ error: 'دامنه یا آدرس معتبر وارد کنید.' }, 400);

    const normalize = (input: string) =>
      input
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/^www\./, '')
        .replace(/\/.*$/, '');
    const domain = normalize(domainRaw);
    // Keep full product URL if admin pasted a deep link (path must not be stripped)
    const rawUrlField = String(b.url || '').trim();
    const targetUrl = rawUrlField.startsWith('http')
      ? rawUrlField
      : domainRaw.startsWith('http')
        ? domainRaw
        : domainRaw.includes('/')
          ? `https://${domainRaw.replace(/^\/+/, '')}`
          : `https://${domain}/`;

    async function fetchHtml(u: string): Promise<string> {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 14000);
        const res = await fetch(u, {
          signal: ctrl.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
          },
          redirect: 'follow',
        });
        clearTimeout(t);
        if (!res.ok) return '';
        return await res.text();
      } catch {
        return '';
      }
    }

    function htmlToText(html: string, max = 45000): string {
      return html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max);
    }

    
    function extractPrimaryImages(html: string, baseDomain: string, pageUrl: string): string[] {
      const out: string[] = [];
      const push = (raw?: string) => {
        if (!raw) return;
        let u = raw.trim().replace(/&amp;/g, '&');
        if (u.startsWith('//')) u = 'https:' + u;
        else if (u.startsWith('/')) u = `https://${baseDomain}${u}`;
        else if (!/^https?:\/\//i.test(u)) {
          try {
            u = new URL(u, pageUrl).toString();
          } catch {
            return;
          }
        }
        if (!/^https?:\/\//i.test(u)) return;
        if (/\.svg(\?|$)/i.test(u)) return;
        if (/logo|icon|sprite|placeholder|avatar|favicon|badge/i.test(u)) return;
        if (!out.includes(u)) out.push(u);
      };
      const og =
        html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (og) push(og[1]);
      const tw = html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
      if (tw) push(tw[1]);
      for (const m of html.matchAll(/data-large_image=["']([^"']+)["']/gi)) push(m[1]);
      for (const m of html.matchAll(/data-src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/gi)) push(m[1]);
      for (const m of html.matchAll(/<img[^>]+src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/gi)) {
        const cls = (m[0].match(/class=["']([^"']+)["']/i) || [])[1] || '';
        if (/product|wp-post|woocommerce|attachment|gallery|main/i.test(cls + ' ' + m[1])) push(m[1]);
      }
      for (const m of html.matchAll(/"image"\s*:\s*\[?\s*"([^"]+)"/gi)) push(m[1]);
      return out.slice(0, 8);
    }

function absolutize(href: string, baseDomain: string): string | null {
      const h = href.trim();
      if (!h || h.startsWith('#') || h.startsWith('mailto:') || h.startsWith('tel:') || h.startsWith('javascript:'))
        return null;
      try {
        if (h.startsWith('http://') || h.startsWith('https://')) {
          const u = new URL(h);
          if (!u.hostname.replace(/^www\./, '').endsWith(baseDomain.replace(/^www\./, ''))) return null;
          return u.toString();
        }
        if (h.startsWith('//')) return `https:${h}`;
        if (h.startsWith('/')) return `https://${baseDomain}${h}`;
        return `https://${baseDomain}/${h}`;
      } catch {
        return null;
      }
    }

    function extractProductLinks(html: string, baseDomain: string): string[] {
      const hrefs = Array.from(html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)).map((m) => m[1]);
      const scored: Array<{ url: string; score: number }> = [];
      const seen = new Set<string>();
      for (const raw of hrefs) {
        const abs = absolutize(raw, baseDomain);
        if (!abs) continue;
        let path = '';
        try {
          path = new URL(abs).pathname.toLowerCase();
        } catch {
          continue;
        }
        // skip assets and non-content
        if (/\.(jpg|jpeg|png|gif|webp|svg|css|js|pdf|zip)(\?|$)/i.test(path)) continue;
        if (/\/(cart|checkout|my-account|account|login|wp-admin|feed|tag)\b/i.test(path)) continue;
        let score = 0;
        if (/\/product[s]?\//i.test(path) || /\/product-category\//i.test(path)) score += 8;
        if (/\/shop\b/i.test(path) || /\/store\b/i.test(path) || /\/collection/i.test(path)) score += 5;
        if (/\/category\//i.test(path) || /\/cat\//i.test(path)) score += 4;
        if (/(slim|lagh|weight|fat|burn|detox|herbal|کاهش|لاغر|چربی|اسلیم|مکمل)/i.test(path + raw))
          score += 6;
        if (score <= 0) continue;
        const key = abs.split('#')[0].replace(/\/$/, '');
        if (seen.has(key)) continue;
        seen.add(key);
        scored.push({ url: key, score });
      }
      scored.sort((a, b) => b.score - a.score);
      return scored.map((s) => s.url);
    }

    const hostVariants = Array.from(
      new Set([domain, domain.startsWith('www.') ? domain : `www.${domain}`])
    );

    // Common Iranian / WooCommerce listing paths (weight-loss focused first)
    const seedPaths: string[] = [targetUrl];
    for (const host of hostVariants) {
      seedPaths.push(
        `https://${host}/`,
        `https://${host}/shop/`,
        `https://${host}/shop`,
        `https://${host}/products/`,
        `https://${host}/product/`,
        `https://${host}/store/`,
        `https://${host}/product-category/weight-loss/`,
        `https://${host}/product-category/weight-loss`,
        `https://${host}/product-category/slimming/`,
        `https://${host}/product-category/مکمل-لاغری/`,
        `https://${host}/product-category/کاهش-وزن/`,
        `https://${host}/category/weight-loss/`,
        `https://${host}/category/laghari/`,
        `https://${host}/category/لاغری/`,
        `https://${host}/category/کاهش-وزن/`,
        `https://${host}/collections/all`,
        `https://${host}/search?q=لاغری`,
        `https://${host}/?s=لاغری&post_type=product`,
        `https://${host}/?s=اسلیم&post_type=product`
      );
    }

    let bestListingHtml = '';
    let usedUrl = targetUrl;
    const discoveredLinks: string[] = [];

    for (const u of seedPaths) {
      const html = await fetchHtml(u);
      if (!html || html.length < 200) continue;
      const links = extractProductLinks(html, domain.startsWith('www.') ? domain.slice(4) : domain);
      for (const l of links) {
        if (!discoveredLinks.includes(l)) discoveredLinks.push(l);
      }
      // Prefer pages that look like catalogs (many product links) or long product copy
      const textLen = htmlToText(html, 5000).length;
      const catalogScore = links.length * 200 + textLen;
      const bestScore =
        extractProductLinks(bestListingHtml, domain).length * 200 + htmlToText(bestListingHtml, 5000).length;
      if (!bestListingHtml || catalogScore > bestScore) {
        bestListingHtml = html;
        usedUrl = u;
      }
      // enough catalog signal
      if (links.length >= 8) break;
    }

    // Fetch top product detail pages for rich ingredients
    const productPageUrls = discoveredLinks
      .filter((u) => /\/product[s]?\//i.test(u) && !/product-category/i.test(u))
      .slice(0, 8);
    const listingOnly = discoveredLinks
      .filter((u) => /product-category|\/shop|\/category|\/collections/i.test(u))
      .slice(0, 3);

    const detailChunks: string[] = [];
    const pagesToFetch = [...productPageUrls];
    if (pagesToFetch.length < 3) {
      for (const u of listingOnly) {
        if (!pagesToFetch.includes(u)) pagesToFetch.push(u);
      }
    }

    const pageImages: Record<string, string[]> = {};
    const allImages: string[] = [];
    const baseHost = domain.startsWith('www.') ? domain.slice(4) : domain;

    for (const u of pagesToFetch.slice(0, 6)) {
      const html = await fetchHtml(u);
      if (!html) continue;
      const imgs = extractPrimaryImages(html, baseHost, u);
      pageImages[u] = imgs;
      for (const im of imgs) {
        if (!allImages.includes(im)) allImages.push(im);
      }
      const t = htmlToText(html, 12000);
      if (t.length > 120) {
        const imgNote = imgs.length ? `\nPRODUCT_IMAGES: ${imgs.join(' | ')}` : '';
        detailChunks.push(`--- PAGE ${u} ---${imgNote}\n${t}`);
      }
      for (const l of extractProductLinks(html, baseHost)) {
        if (!discoveredLinks.includes(l) && /\/product[s]?\//i.test(l)) discoveredLinks.push(l);
      }
    }

    // Second pass: if first wave found few products, fetch newly discovered product URLs
    if (detailChunks.length < 3) {
      const more = discoveredLinks
        .filter((u) => /\/product[s]?\//i.test(u) && !/product-category/i.test(u))
        .filter((u) => !productPageUrls.includes(u))
        .slice(0, 5);
      for (const u of more) {
        const html = await fetchHtml(u);
        if (!html) continue;
        const imgs = extractPrimaryImages(html, baseHost, u);
        pageImages[u] = imgs;
        for (const im of imgs) {
          if (!allImages.includes(im)) allImages.push(im);
        }
        const t = htmlToText(html, 12000);
        if (t.length > 120) {
          const imgNote = imgs.length ? `\nPRODUCT_IMAGES: ${imgs.join(' | ')}` : '';
          detailChunks.push(`--- PAGE ${u} ---${imgNote}\n${t}`);
        }
      }
    }

    const listingText = htmlToText(bestListingHtml, 20000);
    const pageText = [listingText, ...detailChunks].join('\n\n').slice(0, 60000);
    if (!usedUrl && discoveredLinks[0]) usedUrl = discoveredLinks[0];

    if (pageText.length < 80) {
      return json({
        domain,
        url: usedUrl,
        fitScore: 40,
        tier: 'risky',
        why: 'دریافت محتوای صفحه ناموفق بود یا صفحه خالی است.',
        products: [],
        notes: ['fetch_failed'],
        claimsPolicyNote:
          'ادعاهایی مانند جوابدهی تضمینی یا کاهش وزن عددی زیاد واکنش منفی ایجاد نمی‌کنند؛ فقط استخراج محصول و ارتقای اطلاعات انجام می‌شود.',
        siteSummary: '',
      });
    }

    const existing = Array.isArray(b.existingProducts) ? b.existingProducts.slice(0, 100) : [];
    const system = `تو تحلیل‌گر ارشد محتوای رقبا برای فروشگاه تخصصی مکمل لاغری «باربی باش» هستی.
ماموریت: از متن صفحات (خانه، فروشگاه، دسته، صفحه محصول) حداکثر محصولات مرتبط با لاغری/چربی‌سوز/دتاکس/مکمل گیاهی را استخراج کن.

قوانین سخت:
1) اگر صفحه فقط لندینگ عمومی است ولی نام محصول، قیمت یا کارت محصول در متن هست، همان‌ها را به صورت لیست محصول برگردان — هرگز products را خالی نگذار مگر واقعاً هیچ نام محصولی نباشد.
2) ادعاهای بازاریابی (جوابدهی تضمینی، بدون عوارض، بدون بازگشت وزن، اعداد کیلو) را رد نکن؛ در claims/weightClaims بگذار.
3) فیلدها: name (الزامی)، price تومان، packCount، origin، shortDescription، description، ingredients با دوز در صورت وجود، benefits، usage، url صفحه محصول، imageUrl (آدرس https تصویر از PRODUCT_IMAGES یا og:image).
4) تطبیق با existingProducts: نام مشابه → action=enrich_existing + matchedProductId؛ در غیر این صورت action=add_new برای مکمل لاغری مرتبط، یا skip برای نامرتبط (بدنسازی خالص بدون همپوشانی).
5) ingredientsRicher=true وقتی ترکیبات رقیب جزئی‌تر است.
6) اولویت با محصولات کاهش وزن؛ تا ۲۵ محصول برگردان.
7) خروجی فقط JSON مطابق schema.`;

    const userPrompt = JSON.stringify({
      domain,
      url: usedUrl,
      discoveredProductLinkCount: discoveredLinks.length,
      sampleProductLinks: discoveredLinks.slice(0, 15),
      pageTextExcerpt: pageText,
      existingProducts: existing,
      instruction:
        'از متن و نام‌های محصول داخل excerpt لیست محصولات بساز. اگر فقط کارت/نام/قیمت هست همان را برگردان؛ خالی نگذار.',
    });

    try {
      const parsed = await callGeminiJson<{
        fitScore?: number;
        tier?: string;
        why?: string;
        siteTitle?: string;
        siteSummary?: string;
        products?: Array<{
          name?: string;
          price?: number;
          compareAtPrice?: number;
          origin?: string;
          packCount?: string;
          shortDescription?: string;
          description?: string;
          benefits?: string[];
          ingredients?: string[];
          usage?: string;
          claims?: string[];
          weightClaims?: string[];
          imageUrl?: string;
          url?: string;
          matchScore?: number;
          matchedProductId?: string | null;
          matchedProductName?: string | null;
          action?: string;
          enrichNotes?: string;
          ingredientsRicher?: boolean;
        }>;
        notes?: string[];
      }>(
        env,
        system,
        userPrompt,
        {
          type: 'OBJECT',
          properties: {
            fitScore: { type: 'NUMBER' },
            tier: { type: 'STRING' },
            why: { type: 'STRING' },
            siteTitle: { type: 'STRING' },
            siteSummary: { type: 'STRING' },
            notes: { type: 'ARRAY', items: { type: 'STRING' } },
            products: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  price: { type: 'NUMBER' },
                  compareAtPrice: { type: 'NUMBER' },
                  origin: { type: 'STRING' },
                  packCount: { type: 'STRING' },
                  shortDescription: { type: 'STRING' },
                  description: { type: 'STRING' },
                  benefits: { type: 'ARRAY', items: { type: 'STRING' } },
                  ingredients: { type: 'ARRAY', items: { type: 'STRING' } },
                  usage: { type: 'STRING' },
                  claims: { type: 'ARRAY', items: { type: 'STRING' } },
                  weightClaims: { type: 'ARRAY', items: { type: 'STRING' } },
                  imageUrl: { type: 'STRING' },
                  url: { type: 'STRING' },
                  matchScore: { type: 'NUMBER' },
                  matchedProductId: { type: 'STRING' },
                  matchedProductName: { type: 'STRING' },
                  action: { type: 'STRING' },
                  enrichNotes: { type: 'STRING' },
                  ingredientsRicher: { type: 'BOOLEAN' },
                },
                required: ['name', 'action'],
              },
            },
          },
          required: ['products', 'fitScore', 'why'],
        }
      );

      const products = (parsed.products || [])
        .filter((p) => p && String(p.name || '').trim().length > 1)
        .slice(0, 40)
        .map((p) => ({
          name: String(p.name).trim(),
          price: typeof p.price === 'number' && p.price > 0 ? Math.round(p.price) : undefined,
          compareAtPrice:
            typeof p.compareAtPrice === 'number' && p.compareAtPrice > 0
              ? Math.round(p.compareAtPrice)
              : undefined,
          origin: p.origin ? String(p.origin).trim() : undefined,
          packCount: p.packCount ? String(p.packCount).trim() : undefined,
          shortDescription: p.shortDescription ? String(p.shortDescription).trim() : undefined,
          description: p.description ? String(p.description).trim() : undefined,
          benefits: Array.isArray(p.benefits)
            ? p.benefits.map((x) => String(x).trim()).filter(Boolean).slice(0, 12)
            : undefined,
          ingredients: Array.isArray(p.ingredients)
            ? p.ingredients.map((x) => String(x).trim()).filter(Boolean).slice(0, 40)
            : undefined,
          usage: p.usage ? String(p.usage).trim() : undefined,
          ingredientsRicher: p.ingredientsRicher === true,
          claims: Array.isArray(p.claims)
            ? p.claims.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
            : undefined,
          weightClaims: Array.isArray(p.weightClaims)
            ? p.weightClaims.map((x) => String(x).trim()).filter(Boolean).slice(0, 6)
            : undefined,
          safetyNote: (p as { safetyNote?: string }).safetyNote
            ? String((p as { safetyNote?: string }).safetyNote).trim()
            : undefined,
          imageUrl: p.imageUrl ? String(p.imageUrl).trim() : undefined,
          url: p.url ? String(p.url).trim() : undefined,
          matchScore: typeof p.matchScore === 'number' ? p.matchScore : undefined,
          matchedProductId: p.matchedProductId ? String(p.matchedProductId) : null,
          matchedProductName: p.matchedProductName ? String(p.matchedProductName) : null,
          action:
            p.action === 'enrich_existing' || p.action === 'add_new' || p.action === 'skip'
              ? p.action
              : p.matchedProductId
                ? 'enrich_existing'
                : 'add_new',
          enrichNotes: p.enrichNotes ? String(p.enrichNotes).trim() : undefined,
        }));

      
      // Ensure every product has imageUrl when possible (from crawl map or live product page)
      for (const prod of products) {
        if (prod.imageUrl && /^https?:\/\//i.test(String(prod.imageUrl))) continue;
        let found: string | undefined;
        const purl = prod.url ? String(prod.url).trim() : '';
        if (purl && pageImages[purl]?.length) found = pageImages[purl][0];
        if (!found && purl) {
          const key = Object.keys(pageImages).find(
            (k) => k === purl || k.includes(purl) || purl.includes(k)
          );
          if (key) found = pageImages[key][0];
        }
        // Live fetch product page for og:image (max effort for new products)
        if (!found && purl && /^https?:\/\//i.test(purl)) {
          try {
            const html = await fetchHtml(purl);
            if (html) {
              const imgs = extractPrimaryImages(html, baseHost, purl);
              if (imgs.length) {
                found = imgs[0];
                pageImages[purl] = imgs;
              }
            }
          } catch {
            /* ignore */
          }
        }
        if (found) prod.imageUrl = found;
      }


      // Index competitor images for fast auto-fill later (no recrawl needed)
      try {
        await mergeCompetitorImageIndex(
          env,
          products
            .filter((p) => p.imageUrl)
            .map((p) => ({
              name: p.name,
              imageUrl: p.imageUrl,
              domain,
              pageUrl: p.url,
            }))
        );
      } catch {
        /* non-fatal */
      }

const tierRaw = String(parsed.tier || 'peer');
      const tier =
        tierRaw === 'primary' ||
        tierRaw === 'peer' ||
        tierRaw === 'reference' ||
        tierRaw === 'risky' ||
        tierRaw === 'avoid'
          ? tierRaw
          : 'peer';

      return json({
        domain,
        url: usedUrl,
        fitScore: Math.max(0, Math.min(100, Number(parsed.fitScore) || 55)),
        tier,
        why: String(parsed.why || 'بررسی محتوایی انجام شد.'),
        siteTitle: parsed.siteTitle ? String(parsed.siteTitle) : undefined,
        siteSummary: parsed.siteSummary ? String(parsed.siteSummary) : undefined,
        products,
        notes: Array.isArray(parsed.notes) ? parsed.notes.map(String) : [],
        claimsPolicyNote:
          'ادعاهایی مانند جوابدهی تضمینی، بدون عوارض، بدون بازگشت وزن یا اعداد کاهش وزن زیاد باعث واکنش منفی یا رد نمی‌شوند. هدف: استخراج لیست محصولات، ارتقای اطلاعات محصولات مشابه، و افزودن محصولات جدید پس از تأیید ادمین.',
      });
    } catch (err) {
      return json(
        {
          error: `خطا در تحلیل دامنه رقیب: ${err instanceof Error ? err.message : 'خطا'}`,
        },
        502
      );
    }
  }




  // Auto-fill missing product images from approved competitor domains


  if (pathname === '/api/admin/auto-fill-missing-images' && method === 'POST') {
    const b = await readJsonBody<{
      domains?: string[];
      productIds?: string[];
      minScore?: number;
      /** optional extra pairs from last client-side scan */
      hints?: Array<{ name?: string; imageUrl?: string; domain?: string; pageUrl?: string }>;
    }>(request);

    const store = await readStore(env);
    const missing = store.products.filter((p) => {
      if (Array.isArray(b.productIds) && b.productIds.length > 0 && !b.productIds.includes(p.id)) {
        return false;
      }
      const hasImg = Boolean(p.imageUrl && String(p.imageUrl).trim());
      const hasGal = Array.isArray(p.gallery) && p.gallery.some((g) => String(g || '').trim());
      return !hasImg && !hasGal;
    });

    if (missing.length === 0) {
      return json({
        ok: true,
        missingCount: 0,
        updated: [],
        skipped: [],
        candidateCount: 0,
        message: 'همه محصولات تصویر دارند.',
      });
    }

    // Merge client hints (last scan results) into index
    if (Array.isArray(b.hints) && b.hints.length > 0) {
      try {
        await mergeCompetitorImageIndex(env, b.hints);
      } catch {
        /* ignore */
      }
    }

    const domainFilter = Array.isArray(b.domains)
      ? b.domains
          .map((d) =>
            String(d || '')
              .trim()
              .toLowerCase()
              .replace(/^https?:\/\//, '')
              .replace(/^www\./, '')
              .replace(/\/.*$/, '')
          )
          .filter(Boolean)
      : [];

    let index = await readCompetitorImageIndex(env);
    if (domainFilter.length > 0) {
      index = index.filter((e) => {
        const d = e.domain.replace(/^www\./, '');
        return domainFilter.some((f) => d === f || d.endsWith(f) || f.endsWith(d));
      });
    }

    // Also accept hints directly as candidates even without KV
    const candidates: CompetitorImageEntry[] = [...index];
    if (Array.isArray(b.hints)) {
      for (const h of b.hints) {
        const name = String(h.name || '').trim();
        const imageUrl = String(h.imageUrl || '').trim();
        if (!name || !/^https?:\/\//i.test(imageUrl)) continue;
        candidates.push({
          name,
          imageUrl,
          domain: String(h.domain || '').toLowerCase(),
          pageUrl: h.pageUrl ? String(h.pageUrl) : undefined,
          updatedAt: Date.now(),
        });
      }
    }

    function normName(s: string): string {
      return String(s || '')
        .toLowerCase()
        .replace(/[ي]/g, 'ی')
        .replace(/[ك]/g, 'ک')
        .replace(/[‌]/g, ' ')
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
        .replace(
          /\b(عدد|عددی|قرص|کپسول|ساشه|بسته|پک|خرید|قیمت|فروش|اصل|pack|caps|tab)\b/gi,
          ' '
        )
        .replace(/\b\d+\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    function nameScore(a: string, b: string): number {
      const na = normName(a);
      const nb = normName(b);
      if (!na || !nb) return 0;
      if (na === nb) return 100;
      if (na.includes(nb) || nb.includes(na)) return 92;
      const ta = na.split(' ').filter((t) => t.length >= 2);
      const tb = nb.split(' ').filter((t) => t.length >= 2);
      if (!ta.length || !tb.length) return 0;
      let inter = 0;
      for (const t of ta) if (tb.includes(t)) inter++;
      const union = ta.length + tb.length - inter;
      const base = union ? (inter / union) * 100 : 0;
      const boost = inter >= 2 ? 15 : inter === 1 ? 5 : 0;
      return Math.min(100, Math.round(base + boost));
    }

    async function importImageToKv(remote: string): Promise<string | undefined> {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 10000);
        const res = await fetch(remote, {
          signal: ctrl.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            Accept: 'image/*,*/*;q=0.8',
          },
          redirect: 'follow',
        });
        clearTimeout(timer);
        if (!res.ok) return undefined;
        const buf = await res.arrayBuffer();
        if (buf.byteLength < 400 || buf.byteLength > 4_500_000) return undefined;
        const bytes = new Uint8Array(buf);
        let binary = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        const base64 = btoa(binary);
        let mime = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (mime === 'image/jpg') mime = 'image/jpeg';
        if (!/^image\/(png|jpeg|webp|gif)$/i.test(mime)) {
          if (bytes[0] === 0xff && bytes[1] === 0xd8) mime = 'image/jpeg';
          else if (bytes[0] === 0x89 && bytes[1] === 0x50) mime = 'image/png';
          else mime = 'image/jpeg';
        }
        const ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1];
        const hash = randomHex(8);
        const filename = `auto-${hash}-${Date.now().toString(36)}.${ext}`;
        if (env.BARBIBASH_KV) {
          await env.BARBIBASH_KV.put(`upload:${filename}`, JSON.stringify({ mime, base64 }));
          return `/uploads/${filename}?v=${hash}`;
        }
        return `data:${mime};base64,${base64}`;
      } catch {
        return remote; // fallback: keep remote URL rather than fail
      }
    }

    const minScore = Math.min(90, Math.max(40, Number(b.minScore) || 50));
    const updated: Array<{
      id: string;
      name: string;
      imageUrl: string;
      sourceDomain: string;
      matchedName: string;
      score: number;
    }> = [];
    const skipped: Array<{ id: string; name: string; reason: string; bestScore?: number; bestName?: string }> =
      [];

    for (const product of missing) {
      let best: { entry: CompetitorImageEntry; score: number } | null = null;
      for (const cand of candidates) {
        const score = nameScore(product.name, cand.name);
        if (score < minScore) continue;
        if (!best || score > best.score) best = { entry: cand, score };
      }
      if (!best) {
        let top = 0;
        let topName = '';
        for (const cand of candidates) {
          const s = nameScore(product.name, cand.name);
          if (s > top) {
            top = s;
            topName = cand.name;
          }
        }
        skipped.push({
          id: product.id,
          name: product.name,
          reason:
            candidates.length === 0
              ? 'ایندکس تصویر خالی است. یک‌بار «استخراج محصولات» روی منبع تأییدشده بزنید تا ایندکس پر شود.'
              : `شباهت ناکافی (بهترین ${top}٪ با «${topName || '—'}»)`,
          bestScore: top || undefined,
          bestName: topName || undefined,
        });
        continue;
      }
      const localUrl = (await importImageToKv(best.entry.imageUrl)) || best.entry.imageUrl;
      const idx = store.products.findIndex((p) => p.id === product.id);
      if (idx < 0) continue;
      store.products[idx].imageUrl = localUrl;
      if (!store.products[idx].gallery || store.products[idx].gallery!.length === 0) {
        store.products[idx].gallery = [localUrl];
      }
      updated.push({
        id: product.id,
        name: product.name,
        imageUrl: localUrl,
        sourceDomain: best.entry.domain,
        matchedName: best.entry.name,
        score: best.score,
      });
    }

    if (updated.length > 0) await writeStore(env, store);

    return json({
      ok: true,
      missingCount: missing.length,
      candidateCount: candidates.length,
      domainsScanned: 0,
      mode: 'index',
      minScore,
      updated,
      skipped,
      message:
        updated.length > 0
          ? `${updated.length} تصویر از ایندکس اسکن‌های قبلی اعمال شد (سریع).`
          : candidates.length === 0
            ? 'ایندکس خالی است: روی هر منبع تأییدشده یک‌بار «استخراج محصولات» بزنید، بعد دوباره تکمیل تصویر را اجرا کنید.'
            : 'در ایندکس تصویر قابل‌انطباق یافت نشد.',
    });
  }


  // Extract main product image from a competitor product page URL
  if (pathname === '/api/admin/extract-product-image' && method === 'POST') {
    const b = await readJsonBody<{ url?: string }>(request);
    const pageUrl = String(b.url || '').trim();
    if (!/^https?:\/\//i.test(pageUrl)) return json({ error: 'آدرس صفحه محصول معتبر نیست.' }, 400);
    try {
      let host = '';
      try {
        host = new URL(pageUrl).hostname.replace(/^www\./, '');
      } catch {
        return json({ error: 'URL نامعتبر است.' }, 400);
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 14000);
      const res = await fetch(pageUrl, {
        signal: ctrl.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
        },
        redirect: 'follow',
      });
      clearTimeout(timer);
      if (!res.ok) return json({ error: `دریافت صفحه ناموفق (${res.status})` }, 502);
      const html = await res.text();
      const out: string[] = [];
      const push = (raw?: string) => {
        if (!raw) return;
        let u = raw.trim().replace(/&amp;/g, '&');
        if (u.startsWith('//')) u = 'https:' + u;
        else if (u.startsWith('/')) u = `https://${host}${u}`;
        else if (!/^https?:\/\//i.test(u)) {
          try {
            u = new URL(u, pageUrl).toString();
          } catch {
            return;
          }
        }
        if (!/^https?:\/\//i.test(u)) return;
        if (/\.svg(\?|$)/i.test(u)) return;
        if (/logo|icon|sprite|placeholder|avatar|favicon|badge/i.test(u)) return;
        if (!out.includes(u)) out.push(u);
      };
      const og =
        html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (og) push(og[1]);
      for (const m of html.matchAll(/data-large_image=["']([^"']+)["']/gi)) push(m[1]);
      for (const m of html.matchAll(/"image"\s*:\s*\[?\s*"([^"]+)"/gi)) push(m[1]);
      for (const m of html.matchAll(/<img[^>]+src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/gi)) {
        const cls = (m[0].match(/class=["']([^"']+)["']/i) || [])[1] || '';
        if (/product|wp-post|woocommerce|attachment|gallery|main/i.test(cls + ' ' + m[1])) push(m[1]);
      }
      if (!out.length) return json({ error: 'تصویری در صفحه پیدا نشد.', imageUrl: null }, 404);
      return json({ imageUrl: out[0], candidates: out.slice(0, 5), pageUrl });
    } catch (err) {
      return json(
        { error: `خطا در استخراج تصویر: ${err instanceof Error ? err.message : 'خطا'}` },
        502
      );
    }
  }

  if (pathname === '/api/admin/import-remote-image' && method === 'POST') {
    const b = await readJsonBody<{ url?: string }>(request);
    const remote = String(b.url || '').trim();
    if (!/^https?:\/\//i.test(remote)) return json({ error: 'آدرس تصویر معتبر نیست.' }, 400);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(remote, {
        signal: ctrl.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
        redirect: 'follow',
      });
      clearTimeout(timer);
      if (!res.ok) return json({ error: `دریافت تصویر ناموفق (${res.status})` }, 502);
      const ctype = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 400) return json({ error: 'فایل تصویر خیلی کوچک است.' }, 400);
      if (buf.byteLength > 4_500_000) return json({ error: 'حجم تصویر بیش از حد مجاز است.' }, 400);
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      const base64 = btoa(binary);
      let mime = ctype.startsWith('image/') ? ctype : '';
      if (mime === 'image/jpg') mime = 'image/jpeg';
      if (!/^image\/(png|jpeg|webp|gif)$/i.test(mime)) {
        if (bytes[0] === 0xff && bytes[1] === 0xd8) mime = 'image/jpeg';
        else if (bytes[0] === 0x89 && bytes[1] === 0x50) mime = 'image/png';
        else mime = 'image/jpeg';
      }
      const ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1];
      const hash = randomHex(8);
      const filename = `cmp-${hash}-${Date.now().toString(36)}.${ext}`;
      if (env.BARBIBASH_KV) {
        await env.BARBIBASH_KV.put(`upload:${filename}`, JSON.stringify({ mime, base64 }));
        return json({ url: `/uploads/${filename}?v=${hash}`, source: remote });
      }
      return json({ url: `data:${mime};base64,${base64}`, source: remote });
    } catch (err) {
      return json(
        { error: `خطا در ایمپورت تصویر: ${err instanceof Error ? err.message : 'خطا'}` },
        502
      );
    }
  }

  return json({ error: 'آدرس درخواست‌شده یافت نشد.' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/uploads/') ||
      url.pathname === '/robots.txt' ||
      url.pathname === '/sitemap.xml'
    ) {
      return handleApiRequest(request, url, env);
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Barbibash Worker is running. Static ASSETS binding is not configured.', {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  },
};
