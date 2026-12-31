/** تایپ‌های سیستم رفرال */

export interface ReferralUser {
  id: string;
  name: string;
  phone: string;
  telegramId?: string;
  referralCode: string;
  referredBy?: string;
  referredByUserId?: string;
  points: number;
  discountPercent: number;
  createdAt: string;
  lastActivityAt: string;
  status: 'active' | 'blocked';
}

export interface ReferralSettings {
  percentPerReferral: number;
  maxDiscountPercent: number;
  promoPostTemplate: string;
  minOrderForDiscount?: number;
  enabled: boolean;
  requirePhoneVerification?: boolean;
}

export interface ReferralLog {
  id: string;
  userId: string;
  referredUserId: string;
  amount: number;
  createdAt: string;
  note?: string;
}

export interface ReferralRegisterPayload {
  name: string;
  phone: string;
  telegramId?: string;
  referralCode?: string;
}

export interface ReferralRegisterResponse {
  success: boolean;
  user?: ReferralUser;
  promoPost?: string;
  message?: string;
  error?: string;
}

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  percentPerReferral: 1,
  maxDiscountPercent: 30,
  promoPostTemplate: `🔥 مکمل‌های لاغری اصل با ضمانت باربی‌باش

من خودم استفاده کردم و راضی بودم.
از این لینک سفارش بده تا تخفیف بگیری:

{{link}}

کد معرف من: {{code}}

#باربی_باش #لاغری #مکمل`,
  enabled: true,
  requirePhoneVerification: false,
};
