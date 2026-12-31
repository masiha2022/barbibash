/**
 * ماژول رفرال Cloudflare Worker
 * از worker/index.ts با handleReferralRequest فراخوانی شود.
 */

interface KVNamespace {
  get(key: string, type?: 'text'): Promise<string | null>;
  get(key: string, type: 'json'): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface ReferralEnv {
  BARBIBASH_KV?: KVNamespace;
}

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

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

function generateCode(prefix = 'BB'): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return `${prefix}-${code}`;
}

function renderPromo(template: string, code: string, baseUrl: string): string {
  const link = `${baseUrl.replace(/\/$/, '')}/?ref=${encodeURIComponent(code)}`;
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
  return { ...DEFAULT_SETTINGS, ...((raw as Partial<ReferralSettings>) || {}) };
}

async function saveUsers(kv: KVNamespace, users: Record<string, ReferralUser>) {
  await kv.put('referral:users', JSON.stringify(users));
}

async function saveCodes(kv: KVNamespace, codes: Record<string, string>) {
  await kv.put('referral:codes', JSON.stringify(codes));
}

async function appendLog(kv: KVNamespace, log: ReferralLog) {
  const raw = await kv.get('referral:logs', 'json');
  const logs = Array.isArray(raw) ? (raw as ReferralLog[]) : [];
  logs.unshift(log);
  await kv.put('referral:logs', JSON.stringify(logs.slice(0, 500)));
}

/**
 * اگر مسیر مربوط به رفرال بود Response برمی‌گرداند، وگرنه null
 */
export async function handleReferralRequest(
  request: Request,
  url: URL,
  env: ReferralEnv
): Promise<Response | null> {
  const kv = env.BARBIBASH_KV;
  if (!kv) return null;

  const { pathname } = url;
  const method = request.method;

  if (!pathname.startsWith('/api/referral')) return null;

  if (method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  // GET /api/referral/settings
  if (pathname === '/api/referral/settings' && method === 'GET') {
    const settings = await getSettings(kv);
    return jsonResponse({ success: true, settings });
  }

  // POST /api/referral/settings (ادمین ساده — بعداً با auth سفت شود)
  if (pathname === '/api/referral/settings' && method === 'POST') {
    try {
      const body = (await request.json()) as Partial<ReferralSettings>;
      const current = await getSettings(kv);
      const updated = { ...current, ...body };
      await kv.put('referral:settings', JSON.stringify(updated));
      return jsonResponse({ success: true, settings: updated });
    } catch {
      return jsonResponse({ success: false, error: 'Invalid body' }, 400);
    }
  }

  // POST /api/referral/register
  if (pathname === '/api/referral/register' && method === 'POST') {
    try {
      const body = (await request.json()) as {
        name?: string;
        phone?: string;
        telegramId?: string;
        referralCode?: string;
      };

      const name = String(body.name || '').trim();
      const phone = String(body.phone || '').replace(/\D/g, '');
      const incomingCode = String(body.referralCode || '')
        .trim()
        .toUpperCase();

      if (!name || phone.length < 10) {
        return jsonResponse({ success: false, error: 'نام و شماره موبایل معتبر الزامی است' }, 400);
      }

      const settings = await getSettings(kv);
      if (!settings.enabled) {
        return jsonResponse({ success: false, error: 'سیستم رفرال فعلاً غیرفعال است' }, 403);
      }

      const users = await getUsers(kv);
      const codes = await getCodes(kv);

      const existing = Object.values(users).find((u) => u.phone === phone);
      if (existing) {
        const promo = renderPromo(settings.promoPostTemplate, existing.referralCode, url.origin);
        return jsonResponse({
          success: true,
          user: existing,
          promoPost: promo,
          message: 'شما قبلاً ثبت‌نام کرده‌اید',
        });
      }

      let referredBy: string | undefined;
      let referredByUserId: string | undefined;

      if (incomingCode && codes[incomingCode]) {
        const referrer = users[codes[incomingCode]];
        if (referrer && referrer.phone !== phone) {
          referredBy = incomingCode;
          referredByUserId = referrer.id;

          referrer.points = (referrer.points || 0) + 1;
          referrer.discountPercent = Math.min(
            settings.maxDiscountPercent,
            referrer.points * settings.percentPerReferral
          );
          referrer.lastActivityAt = new Date().toISOString();
          users[referrer.id] = referrer;

          await appendLog(kv, {
            id: `log_${Date.now()}`,
            userId: referrer.id,
            referredUserId: `pending_${phone}`,
            amount: 1,
            createdAt: new Date().toISOString(),
            note: `معرفی ${name}`,
          });
        }
      }

      let newCode = generateCode('BB');
      while (codes[newCode]) newCode = generateCode('BB');

      const userId = `u_${phone}`;
      const now = new Date().toISOString();
      const newUser: ReferralUser = {
        id: userId,
        name,
        phone,
        telegramId: body.telegramId ? String(body.telegramId) : undefined,
        referralCode: newCode,
        referredBy,
        referredByUserId,
        points: 0,
        discountPercent: 0,
        createdAt: now,
        lastActivityAt: now,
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
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'خطای سرور';
      return jsonResponse({ success: false, error: msg }, 500);
    }
  }

  // GET /api/referral/me?phone= یا ?code=
  if (pathname === '/api/referral/me' && method === 'GET') {
    const phone = url.searchParams.get('phone')?.replace(/\D/g, '');
    const code = url.searchParams.get('code')?.toUpperCase();
    const users = await getUsers(kv);
    const codes = await getCodes(kv);

    let user: ReferralUser | undefined;
    if (phone) user = Object.values(users).find((u) => u.phone === phone);
    else if (code && codes[code]) user = users[codes[code]];

    if (!user) return jsonResponse({ success: false, error: 'کاربر یافت نشد' }, 404);

    const settings = await getSettings(kv);
    const promoPost = renderPromo(settings.promoPostTemplate, user.referralCode, url.origin);
    return jsonResponse({ success: true, user, promoPost });
  }

  // GET /api/referral/leaderboard
  if (pathname === '/api/referral/leaderboard' && method === 'GET') {
    const users = await getUsers(kv);
    const list = Object.values(users)
      .filter((u) => u.status === 'active' && u.points > 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, 20)
      .map((u) => ({
        name: u.name.split(' ')[0] + ' ***',
        points: u.points,
        discountPercent: u.discountPercent,
      }));
    return jsonResponse({ success: true, leaderboard: list });
  }

  // GET /api/referral/admin/users
  if (pathname === '/api/referral/admin/users' && method === 'GET') {
    const users = await getUsers(kv);
    return jsonResponse({ success: true, users: Object.values(users) });
  }

  return jsonResponse({ success: false, error: 'Not found' }, 404);
}
