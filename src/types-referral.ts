export interface ReferralUser {
  id: string;
  name: string;
  phone: string;
  telegramId?: string;
  referralCode: string;
  referredBy?: string;
  referredByUserId?: string;
  points: number;
  /** تخفیف مادام‌العمر تأییدشده (٪) */
  discountPercent: number;
  /** تخفیف در انتظار تأیید ادمین */
  pendingDiscountPercent?: number;
  createdAt: string;
  lastActivityAt: string;
  status: 'pending' | 'active' | 'blocked';
  approvedAt?: string;
}

export interface ReferralSettings {
  percentPerReferral: number;
  /** تخفیف تشویقی برای کسی که کد معرف وارد می‌کند */
  percentForReferee: number;
  maxDiscountPercent: number;
  promoPostTemplate: string;
  minOrderForDiscount?: number;
  enabled: boolean;
  /** عضویت جدید تا تأیید ادمین در وضعیت pending */
  requireAdminApproval: boolean;
}

export interface ReferralLog {
  id: string;
  userId: string;
  referredUserId: string;
  amount: number;
  createdAt: string;
  note?: string;
}

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  percentPerReferral: 1,
  percentForReferee: 1,
  maxDiscountPercent: 30,
  promoPostTemplate: `🔥 مکمل‌های لاغری اصل با ضمانت باربی‌باش

من خودم استفاده کردم و راضی بودم.
از این لینک سفارش بده:

{{link}}

کد معرف من: {{code}}

#باربی_باش #لاغری #مکمل`,
  enabled: true,
  requireAdminApproval: true,
};
