/**
 * ماژول رفرال برای Cloudflare Worker
 * این فایل را در worker/ قرار دهید و از index.ts فراخوانی کنید.
 */

import type { Env } from './index'; // فرض بر وجود Env

// اگر تایپ‌ها را جدا نگه می‌دارید، از types-referral کپی کنید
interface ReferralUser {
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

interface ReferralSettings {
  percentPerReferral: number;
  maxDiscountPercent: number;
  promoPostTemplate: string;
  minOrderForDiscount?: number;
  enabled: boolean;
  requirePhoneVerification?: boolean;
}

interface ReferralLog {
  id: string;
  userId: string;
  referredUserId: string;
  amount: number;
  createdAt: string;
  note?: string;
}

const DEFAULT_SETTINGS: ReferralSettings = {
  percentPerReferral: 1,
  maxDiscountPercent: 30,
  promoPostTemplate: `🔥 مکمل‌های لاغری اصل با ضمانت باربی‌باش

من خودم استفاده کردم و راضی بودم.
از این لینک سفارش بده تا تخفیف بگیری:

{{link}}

کد معرف من: {{code}}

#باربی_باش #لاغری #مکمل`,
  enabled: true,
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCode(prefix = 'BB'): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return `${prefix}-${code}`;
}

function renderPromo(template: string, code: string, baseUrl: string): string {
  const link = `${baseUrl.replace(/\/$/, '')}/?ref=${code}`;
  return template
    .replace(/\{\{link\}\}/g, link)
    .replace(/\{\{code\}\}/g, code)
    .replace(/\{\{url\}\}/g, link);
}

async function getUsers(kv: KVNamespace): Promise<Record<string, ReferralUser>> {
  const raw = await kv.get('referral:users', 'json');
  return (raw as Record<string, ReferralUser>) || {};
}

async function getCodes(kv: KVNamespace): Promise<Record<string, string>> {
  const raw = await kv.get('referral:codes', 'json');
  return (raw as Record<string, string>) || {};
}

async function getSettings(kv: KVNamespace): Promise<ReferralSettings> {
  const raw = await kv.get('referral:settings', 'json');
  return { ...DEFAULT_SETTINGS, ...(raw as Partial<ReferralSettings> || {}) };
}

async function saveUsers(kv: KVNamespace, users: Record<string, ReferralUser>) {
  await kv.put('referral:users', JSON.stringify(users));
}

async function saveCodes(kv: KVNamespace, codes: Record<string, string>) {
  await kv.put('referral:codes', JSON.stringify(codes));
}

async function appendLog(kv: KVNamespace, log: ReferralLog) {
  const raw = await kv.get('referral:logs', 'json');
  const logs = (raw as ReferralLog[]) || [];
  logs.unshift(log);
  // نگه داشتن فقط ۵۰۰ لاگ آخر
  await kv.put('referral:logs', JSON.stringify(logs.slice(0, 500)));
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

/** هندلر اصلی رفرال - در index.ts صدا زده شود */
export async function handleReferralRequest(
  request: Request,
  env: Env,
  pathname: string
): Promise<Response | null> {
  if (!env.BARBIBASH_KV) {
    return jsonResponse({ error: 'KV not configured' }, 500);
  }

  const kv = env.BARBIBASH_KV;
  const url = new URL(request.url);
  const method = request.method;

  // CORS preflight
  if (method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  // ---------- GET /api/referral/settings ----------
  if (pathname === '/api/referral/settings' && method === 'GET') {
    const settings = await getSettings(kv);
    return jsonResponse({ success: true, settings });
  }

  // ---------- POST /api/referral/settings (ادمین) ----------
  if (pathname === '/api/referral/settings' && method === 'POST') {
    // اینجا باید احراز هویت ادمین را چک کنید (مثل بقیه APIهای ادمین)
    try {
      const body = await request.json() as Partial<ReferralSettings>;
      const current = await getSettings(kv);
      const updated = { ...current, ...body };
      await kv.put('referral:settings', JSON.stringify(updated));
      return jsonResponse({ success: true, settings: updated });
    } catch (e) {
      return jsonResponse({ error: 'Invalid body' }, 400);
    }
  }

  // ---------- POST /api/referral/register ----------
  if (pathname === '/api/referral/register' && method === 'POST') {
    try {
      const body = await request.json() as {
        name: string;
        phone: string;
        telegramId?: string;
        referralCode?: string;
      };

      const name = (body.name || '').trim();
      const phone = (body.phone || '').replace(/\D/g, '');
      const incomingCode = (body.referralCode || '').trim().toUpperCase();

      if (!name || phone.length < 10) {
        return jsonResponse({ success: false, error: 'نام و شماره موبایل معتبر الزامی است' }, 400);
      }

      const settings = await getSettings(kv);
      if (!settings.enabled) {
        return jsonResponse({ success: false, error: 'سیستم رفرال فعلاً غیرفعال است' }, 403);
      }

      const users = await getUsers(kv);
      const codes = await getCodes(kv);

      // جلوگیری از ثبت‌نام تکراری بر اساس شماره
      const existing = Object.values(users).find(u => u.phone === phone);
      if (existing) {
        const promo = renderPromo(settings.promoPostTemplate, existing.referralCode, url.origin);
        return jsonResponse({
          success: true,
          user: existing,
          promoPost: promo,
          message: 'شما قبلاً ثبت‌نام کرده‌اید',
        });
      }

      // ساخت کاربر جدید
      const userId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let newCode = generateCode();
      // اطمینان از یکتایی کد
      while (codes[newCode]) {
        newCode = generateCode();
      }

      let referredByUserId: string | undefined;
      let referredBy: string | undefined;

      if (incomingCode && codes[incomingCode]) {
        const referrerId = codes[incomingCode];
        const referrer = users[referrerId];
        if (referrer && referrer.status === 'active' && referrer.phone !== phone) {
          referredBy = incomingCode;
          referredByUserId = referrerId;

          // افزایش امتیاز معرف
          referrer.points += 1;
          referrer.discountPercent = Math.min(
            settings.maxDiscountPercent,
            referrer.points * settings.percentPerReferral
          );
          referrer.lastActivityAt = new Date().toISOString();
          users[referrerId] = referrer;

          // لاگ
          await appendLog(kv, {
            id: `log_${Date.now()}`,
            userId: referrerId,
            referredUserId: userId,
            amount: 1,
            createdAt: new Date().toISOString(),
            note: `ثبت‌نام ${name} با کد ${incomingCode}`,
          });
        }
      }

      const newUser: ReferralUser = {
        id: userId,
        name,
        phone,
        telegramId: body.telegramId,
        referralCode: newCode,
        referredBy,
        referredByUserId,
        points: 0,
        discountPercent: 0,
        createdAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
        status: 'active',
      };

      users[userId] = newUser;
      codes[newCode] = userId;

      await saveUsers(kv, users);
      await saveCodes(kv, codes);

      const promoPost = renderPromo(settings.promoPostTemplate, newCode, url.origin);

      return jsonResponse({
        success: true,
        user: newUser,
        promoPost,
        message: referredBy
          ? `ثبت‌نام موفق! شما با کد ${referredBy} معرفی شده‌اید.`
          : 'ثبت‌نام موفق!',
      });
    } catch (e: any) {
      return jsonResponse({ success: false, error: e.message || 'خطای سرور' }, 500);
    }
  }

  // ---------- GET /api/referral/me?phone=... یا ?code=... ----------
  if (pathname === '/api/referral/me' && method === 'GET') {
    const phone = url.searchParams.get('phone')?.replace(/\D/g, '');
    const code = url.searchParams.get('code')?.toUpperCase();

    const users = await getUsers(kv);
    const codes = await getCodes(kv);

    let user: ReferralUser | undefined;
    if (phone) {
      user = Object.values(users).find(u => u.phone === phone);
    } else if (code && codes[code]) {
      user = users[codes[code]];
    }

    if (!user) {
      return jsonResponse({ success: false, error: 'کاربر یافت نشد' }, 404);
    }

    const settings = await getSettings(kv);
    const promoPost = renderPromo(settings.promoPostTemplate, user.referralCode, url.origin);

    return jsonResponse({ success: true, user, promoPost });
  }

  // ---------- GET /api/referral/leaderboard ----------
  if (pathname === '/api/referral/leaderboard' && method === 'GET') {
    const users = await getUsers(kv);
    const list = Object.values(users)
      .filter(u => u.status === 'active' && u.points > 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, 20)
      .map(u => ({
        name: u.name.split(' ')[0] + ' ***',
        points: u.points,
        discountPercent: u.discountPercent,
      }));
    return jsonResponse({ success: true, leaderboard: list });
  }

  // ---------- GET /api/referral/admin/users (ادمین) ----------
  if (pathname === '/api/referral/admin/users' && method === 'GET') {
    // TODO: چک کردن دسترسی ادمین
    const users = await getUsers(kv);
    return jsonResponse({ success: true, users: Object.values(users) });
  }

  return null; // این مسیر مربوط به رفرال نیست
}
