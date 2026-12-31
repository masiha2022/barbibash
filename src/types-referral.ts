/** تایپ‌های سیستم رفرال - به src/types.ts اضافه یا import شود */

export interface ReferralUser {
  id: string;                    // شناسه یکتا (معمولاً بر اساس phone یا telegramId)
  name: string;
  phone: string;
  telegramId?: string;
  referralCode: string;          // کد اختصاصی این کاربر (مثلاً BB-A1B2C3)
  referredBy?: string;           // کد معرف
  referredByUserId?: string;
  points: number;                // تعداد معرف‌های موفق
  discountPercent: number;       // درصد تخفیف فعلی (points * percentPerReferral)
  createdAt: string;
  lastActivityAt: string;
  status: 'active' | 'blocked';
}

export interface ReferralSettings {
  percentPerReferral: number;    // پیش‌فرض: ۱
  maxDiscountPercent: number;    // سقف تخفیف (مثلاً ۳۰)
  promoPostTemplate: string;     // متن پست با placeholderهای {{link}} و {{code}}
  minOrderForDiscount?: number;  // حداقل مبلغ سفارش برای اعمال تخفیف
  enabled: boolean;
  requirePhoneVerification?: boolean;
}

export interface ReferralLog {
  id: string;
  userId: string;                // کسی که امتیاز گرفت
  referredUserId: string;        // کسی که ثبت‌نام کرد
  amount: number;                // مقدار امتیاز اضافه شده (معمولاً ۱)
  createdAt: string;
  note?: string;
}

export interface ReferralRegisterPayload {
  name: string;
  phone: string;
  telegramId?: string;
  referralCode?: string;         // کد معرف (از URL)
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
