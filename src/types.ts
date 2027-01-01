export type CategoryId = 'slim' | 'fatburn' | 'detox' | 'beauty' | 'body' | 'metabolism';

export type VesselTheme =
  | 'emerald-bottle'
  | 'sage-tin'
  | 'ivory-jar'
  | 'blush-jar'
  | 'amber-dropper'
  | 'charcoal-bottle';

export interface ProductVariant {
  id: string;
  label: string;
  price: number;
  compareAtPrice?: number;
}

export interface ProductFaq {
  question: string;
  answer: string;
}

export interface Product {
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

export interface CategoryInfo {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export type OrderActor = 'customer' | 'admin' | 'system';

export interface OrderEvent {
  id: string;
  at: string;
  by: OrderActor;
  type: string;
  message: string;
  internal?: boolean;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'awaiting_payment'
  | 'payment_review'
  | 'ready_to_ship'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface InboxReply {
  id: string;
  text: string;
  createdAt: string;
  fromPhone: string;
  fromName?: string;
}

export interface InboxMessage {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  /** all | buyers | phones — مخاطب پخش */
  audience?: 'all' | 'buyers' | 'phones';
  /** وقتی audience=phones: آخرین ارقام موبایل مخاطبان */
  targetPhones?: string[];
  read?: boolean;
  /** اختیاری: لینک به سفارش */
  orderId?: string;
  /** پاسخ‌های مشتری به این پیام */
  replies?: InboxReply[];
  hasCustomerReply?: boolean;
  lastReplyAt?: string;
}

export interface OrderMessage {
  id: string;
  sender: 'customer' | 'admin';
  text: string;
  createdAt: string;
  editedAt?: string;
  readByCustomer?: boolean;
  readByAdmin?: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  variantLabel?: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  trackingCode: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  postalCode?: string;
  postalTrackingNumber?: string;
  /** post | tipax | courier */
  shippingMethod?: 'post' | 'tipax' | 'courier';
  shippingNote?: string;
  referralSource?: string;
  paymentMethod: 'cod' | 'card' | 'consult';
  notes?: string;
  internalNote?: string;
  /**
   * پیام قابل‌نمایش برای مشتری در کارتابل (مثلاً علت رد به‌دلیل عدم موجودی)
   */
  customerMessage?: string;
  /** علت لغو/رد برای نمایش در حساب مشتری */
  cancelReason?: string;
  /** تاریخچه شفاف وضعیت برای مشتری و ادمین */
  timeline?: OrderEvent[];
  couponCode?: string;
  discountAmount?: number;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
  /** فیش واریزی اصلی (سازگاری با قبل) */
  paymentReceiptUrl?: string;
  /** تا ۳ تصویر فیش واریزی */
  paymentReceiptUrls?: string[];
  paymentReceiptAt?: string;
  paymentConfirmedAt?: string;
  /** زمان تأیید سفارش توسط ادمین (شروع مهلت ۷روزه فیش) */
  confirmedAt?: string;
  /**
   * موجودی اقلام در لحظه ثبت سفارش رزرو شده (کاهش از stock قابل‌فروش).
   * تا قبل از ready_to_ship در صورت لغو/انقضا قابل‌بازگشت است.
   */
  stockReserved?: boolean;
  /** آزادسازی رزرو انجام شده — جلوگیری از double-release */
  stockReleased?: boolean;
  /** آخرین یادآوری خودکار/دستی پرداخت (صندوق پیام) */
  lastPaymentReminderAt?: string;
  /** گفت‌وگوی درون‌سفارشی مشتری ↔ ادمین */
  messages?: OrderMessage[];
}

export interface Review {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  percent: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt?: string;
  createdAt: string;
}

export interface RestockAlert {
  id: string;
  productId: string;
  productName: string;
  phone: string;
  notified: boolean;
  createdAt: string;
}

export interface PriceLogEntry {
  id: string;
  productId: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  reason: string;
  createdAt: string;
}

export interface AnalyticsData {
  productViews: Record<string, number>;
  whatsappClicks: Record<string, number>;
  telegramClicks: Record<string, number>;
  addToCartCount: Record<string, number>;
  searchQueries: Record<string, number>;
}

export interface Article {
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

export interface StoreSettings {
  brandName: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  globalDiscount: number;
  freeShippingThreshold: number;
  shippingFee: number;
  supportPhone: string;
  whatsappNumber: string;
  /** شماره کارت برای اعلام به مشتری پس از تأیید سفارش */
  paymentCardNumber?: string;
  paymentCardHolder?: string;
  paymentBankName?: string;
  instagramHandle: string;
  telegramHandle: string;
  workingHours: string;
  gaMeasurementId?: string;
  gscVerification?: string;
  telegramNotifyConfigured?: boolean;
  /**
   * مشتریان دارای سابقه خرید موفق: سفارش جدید مستقیم به awaiting_payment (منتظر پرداخت)
   * بدون صف تأیید اولیه ادمین.
   */
  autoConfirmReturningCustomers?: boolean;
  /**
   * یادآوری خودکار پرداخت برای سفارش‌های منتظر پرداخت
   * اگر از آخرین یادآوری بیش از ۲۴ ساعت گذشته باشد.
   */
  autoPaymentReminder24h?: boolean;
  /** ارسال با تیپاکس — پیش‌فرض خاموش */
  tipaxEnabled?: boolean;
  /**
   * شهرهای مجاز برای پیک.
   * آرایه خالی = پیک برای همه شهرها فعال است.
   * پیش‌فرض: ["تهران"]
   */
  courierAllowedCities?: string[];
}

export interface BootstrapPayload {
  products: Product[];
  categories: CategoryInfo[];
  articles: Article[];
  reviews: Review[];
  settings: StoreSettings;
  storageMode?: 'file' | 'kv' | 'memory' | 'static';
}

export interface CartItem {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  quantity: number;
}

export interface AdvisorRecommendation {
  productId: string;
  reason: string;
}

export interface AdvisorResponse {
  summary: string;
  dailyHabits: string[];
  recommendations: AdvisorRecommendation[];
  safetyDisclaimer: string;
}

export interface ProductCopyDraft {
  shortDescription: string;
  description: string;
  benefits: string[];
  usage: string;
  seoMeta: string;
  keywords?: string[];
}

export interface ArticleDraft {
  title: string;
  category: string;
  readTime: string;
  excerpt: string;
  content: string[];
  seoMeta: string;
}

export interface AdminHealthSummary {
  productsCount: number;
  publishedProductsCount: number;
  ordersCount: number;
  articlesCount: number;
  reviewsCount: number;
  pendingReviewsCount: number;
  restockAlertsCount: number;
  storeSizeBytes: number;
  uploadsCount: number;
  uptimeSeconds: number;
  storageMode?: 'file' | 'kv' | 'memory' | 'static';
}
