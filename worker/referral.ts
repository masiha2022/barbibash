/**
 * باشگاه مشتریان + رفرال — Worker
 * - تأیید خودکار کد معرف
 * - تخفیف ۱٪ برای معرف و عضو جدید (مادام‌العمر پس از تأیید ادمین)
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
  pendingDiscountPercent?: number;
  pendingPoints?: number;
  createdAt: string;
  lastActivityAt: string;
  status: 'pending' | 'active' | 'blocked';
  approvedAt?: string;
}

interface ReferralSettings {
  percentPerReferral: number;
  percentForReferee: number;
  maxDiscountPercent: number;
  promoPostTemplate: string;
  minOrderForDiscount?: number;
  enabled: boolean;
  requireAdminApproval: boolean;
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


/** یکسان‌سازی موبایل ایران: 09xxxxxxxxx */
function normalizePhone(raw: string): string {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('0098')) d = d.slice(4);
  if (d.startsWith('98') && d.length >= 12) d = d.slice(2);
  if (d.startsWith('9') && d.length === 10) d = '0' + d;
  if (d.length === 12 && d.startsWith('98')) d = '0' + d.slice(2);
  return d;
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
  await kv.put('referral:logs', JSON.stringify(logs.slice(0, 800)));
}

function capDiscount(settings: ReferralSettings, value: number) {
  return Math.min(settings.maxDiscountPercent, Math.max(0, value));
}

/** پس از تأیید ادمین: امتیاز/تخفیف معلق را قطعی کن */
function activateUser(user: ReferralUser, settings: ReferralSettings): ReferralUser {
  const pendingPts = user.pendingPoints || 0;
  const pendingDisc = user.pendingDiscountPercent || 0;
  const points = (user.points || 0) + pendingPts;
  let discount = (user.discountPercent || 0) + pendingDisc;
  discount = capDiscount(settings, discount);
  return {
    ...user,
    points,
    discountPercent: discount,
    pendingPoints: 0,
    pendingDiscountPercent: 0,
    status: 'active',
    approvedAt: new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
  };
}

/** پس از فعال شدن عضو: اگر کد معرف در بانک باشد، ۱٪ مادام‌العمر برای عضو و معرف */
function grantReferralDiscountsOnActivation(
  activated: ReferralUser,
  users: Record<string, ReferralUser>,
  codes: Record<string, string>,
  settings: ReferralSettings
): { user: ReferralUser; referrer?: ReferralUser; granted: boolean } {
  const bonusRef = settings.percentPerReferral || 1;
  const bonusNew = settings.percentForReferee || 1;

  let referrer: ReferralUser | undefined;
  if (activated.referredByUserId && users[activated.referredByUserId]) {
    referrer = users[activated.referredByUserId];
  } else if (activated.referredBy && codes[activated.referredBy]) {
    referrer = users[codes[activated.referredBy]];
  } else if (activated.referredBy) {
    // جستجو با normalize کد
    const codeKey = activated.referredBy.trim().toUpperCase();
    if (codes[codeKey]) referrer = users[codes[codeKey]];
  }

  if (!referrer || referrer.status === 'blocked' || referrer.id === activated.id) {
    return { user: activated, granted: false };
  }

  // عضو جدید: حداقل bonusNew اگر هنوز از این معرف بهره‌ای نبرده (تخفیف 0 یا فقط pending مصرف‌شده بدون افزایش)
  let user = { ...activated };
  // اگر تخفیف قطعی کمتر از bonusNew است و کد معرف دارد، به اندازه لازم برسان / اضافه کن یک‌بار
  // جلوگیری از دوباره‌کاری: فقط وقتی هنوز 0 است یا صریحاً pending داشته
  const needsRefereeBonus = (user.discountPercent || 0) < bonusNew;
  if (needsRefereeBonus) {
    user.discountPercent = capDiscount(settings, Math.max(user.discountPercent || 0, bonusNew));
  }

  // معرف: +1 امتیاز و +bonusRef٪ (اگر این معرفی هنوز در points لحاظ نشده باشد سخت است؛ حداقل تخفیف را اضافه کن)
  // برای جلوگیری از دوباره‌کاری روی همان referredUser، فقط اگر referrer هنوز از این رابطه بهره نبرده:
  // ساده: اگر امتیاز معرف 0 و عضو referredBy دارد، یا همیشه هنگام approve اول‌بار
  referrer = { ...referrer };
  referrer.points = Math.max(referrer.points || 0, 1); // حداقل یک معرفی موفق
  // افزایش تخفیف معرف: اگر 0 است، bonusRef بده
  if ((referrer.discountPercent || 0) < bonusRef) {
    referrer.discountPercent = capDiscount(settings, Math.max(referrer.discountPercent || 0, bonusRef));
  } else {
    // اگر قبلاً تخفیف داشته، فقط وقتی pending داشتیم اضافه می‌کنیم — برای تعمیر دستی از endpoint جدا
  }
  if ((referrer.pendingPoints || 0) > 0) {
    referrer.pendingPoints = Math.max(0, (referrer.pendingPoints || 0) - 1);
  }
  if ((referrer.pendingDiscountPercent || 0) >= bonusRef) {
    referrer.pendingDiscountPercent = Math.max(0, (referrer.pendingDiscountPercent || 0) - bonusRef);
  }
  // اگر معرف هنوز 0٪ است (داده خراب مثل الان)، حتماً بده
  if ((referrer.discountPercent || 0) === 0) {
    referrer.discountPercent = capDiscount(settings, bonusRef);
  }
  if ((user.discountPercent || 0) === 0 && (user.referredBy || user.referredByUserId)) {
    user.discountPercent = capDiscount(settings, bonusNew);
  }

  referrer.lastActivityAt = new Date().toISOString();
  return { user, referrer, granted: true };
}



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

  if (pathname === '/api/referral/settings' && method === 'GET') {
    const settings = await getSettings(kv);
    return jsonResponse({ success: true, settings });
  }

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

  if (pathname === '/api/referral/register' && method === 'POST') {
    try {
      const body = (await request.json()) as {
        name?: string;
        phone?: string;
        telegramId?: string;
        referralCode?: string;
      };

      const name = String(body.name || '').trim();
      const phone = normalizePhone(String(body.phone || ''));
      const incomingCode = String(body.referralCode || '')
        .trim()
        .toUpperCase();

      if (phone.length < 10) {
        return jsonResponse({ success: false, error: 'شماره موبایل معتبر نیست' }, 400);
      }

      const settings = await getSettings(kv);
      if (!settings.enabled) {
        return jsonResponse({ success: false, error: 'باشگاه مشتریان فعلاً غیرفعال است' }, 403);
      }

      const users = await getUsers(kv);
      const codes = await getCodes(kv);

      const existing = Object.values(users).find((u) => normalizePhone(u.phone) === phone);
      if (existing) {
        if (existing.status === 'blocked') {
          return jsonResponse({ success: false, error: 'این شماره مسدود است و امکان ورود ندارد' }, 403);
        }
        const promo = renderPromo(settings.promoPostTemplate, existing.referralCode, url.origin);
        return jsonResponse({
          success: true,
          user: existing,
          promoPost: promo,
          message: existing.status === 'pending' ? 'حساب شما در انتظار تأیید ادمین است' : 'ورود موفق',
        });
      }

      if (!name) {
        return jsonResponse({ success: false, error: 'برای عضویت جدید نام الزامی است' }, 400);
      }

      let referredBy: string | undefined;
      let referredByUserId: string | undefined;
      let referrer: ReferralUser | undefined;
      let codeValid = false;

      if (incomingCode && codes[incomingCode]) {
        referrer = users[codes[incomingCode]];
        if (referrer && referrer.phone !== phone && referrer.status !== 'blocked') {
          codeValid = true;
          referredBy = incomingCode;
          referredByUserId = referrer.id;
        }
      } else if (incomingCode) {
        return jsonResponse({ success: false, error: 'کد معرف نامعتبر است' }, 400);
      }

      let newCode = generateCode('BB');
      while (codes[newCode]) newCode = generateCode('BB');

      const userId = `u_${phone}`;
      const now = new Date().toISOString();
      const needApproval = settings.requireAdminApproval !== false;

      // تخفیف تشویقی عضو جدید در صورت کد معتبر
      const refereeBonus = codeValid ? settings.percentForReferee || 1 : 0;
      // امتیاز/تخفیف معرف
      const referrerBonus = codeValid ? settings.percentPerReferral || 1 : 0;

      const newUser: ReferralUser = {
        id: userId,
        name,
        phone,
        telegramId: body.telegramId ? String(body.telegramId) : undefined,
        referralCode: newCode,
        referredBy,
        referredByUserId,
        points: 0,
        discountPercent: needApproval ? 0 : capDiscount(settings, refereeBonus),
        pendingDiscountPercent: needApproval ? refereeBonus : 0,
        pendingPoints: 0,
        createdAt: now,
        lastActivityAt: now,
        status: needApproval ? 'pending' : 'active',
        approvedAt: needApproval ? undefined : now,
      };

      if (codeValid && referrer) {
        if (needApproval) {
          referrer.pendingPoints = (referrer.pendingPoints || 0) + 1;
          referrer.pendingDiscountPercent = (referrer.pendingDiscountPercent || 0) + referrerBonus;
        } else {
          referrer.points = (referrer.points || 0) + 1;
          referrer.discountPercent = capDiscount(
            settings,
            (referrer.discountPercent || 0) + referrerBonus
          );
        }
        referrer.lastActivityAt = now;
        users[referrer.id] = referrer;

        await appendLog(kv, {
          id: `log_${Date.now()}`,
          userId: referrer.id,
          referredUserId: userId,
          amount: 1,
          createdAt: now,
          note: needApproval ? 'در انتظار تأیید ادمین' : 'قطعی',
        });
      }

      users[userId] = newUser;
      codes[newCode] = userId;
      await saveUsers(kv, users);
      await saveCodes(kv, codes);

      const promoPost = renderPromo(settings.promoPostTemplate, newCode, url.origin);

      return jsonResponse({
        success: true,
        user: newUser,
        promoPost,
        message: needApproval
          ? codeValid
            ? 'عضویت به صورت در انتظار ثبت شد. پس از تایید ادمین، 1 درصد تخفیف مادام العمر برای شما و معرف ثبت می شود.'
            : 'عضویت به صورت در انتظار ثبت شد و پس از تایید ادمین فعال می شود.'
          : codeValid
            ? 'عضویت موفق — 1 درصد تخفیف برای شما و معرف ثبت شد.'
            : 'عضویت موفق',
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'خطای سرور';
      return jsonResponse({ success: false, error: msg }, 500);
    }
  }

  // تأیید عضو توسط ادمین → فعال + ۱٪ برای دو طرف در صورت کد معرف معتبر
  if (pathname === '/api/referral/admin/approve' && method === 'POST') {
    try {
      const body = (await request.json()) as { userId?: string; phone?: string };
      const users = await getUsers(kv);
      const codes = await getCodes(kv);
      const settings = await getSettings(kv);
      let user: ReferralUser | undefined;
      if (body.userId) user = users[body.userId];
      else if (body.phone) {
        const p = normalizePhone(body.phone);
        user = Object.values(users).find((u) => normalizePhone(u.phone) === p);
      }
      if (!user) return jsonResponse({ success: false, error: 'کاربر یافت نشد' }, 404);
      if (user.status === 'blocked') {
        return jsonResponse({ success: false, error: 'عضو مسدود است' }, 400);
      }

      let activated = activateUser(user, settings);
      const result = grantReferralDiscountsOnActivation(activated, users, codes, settings);
      activated = result.user;
      users[activated.id] = activated;
      if (result.referrer) {
        users[result.referrer.id] = result.referrer;
        await appendLog(kv, {
          id: `log_${Date.now()}`,
          userId: result.referrer.id,
          referredUserId: activated.id,
          amount: 1,
          createdAt: new Date().toISOString(),
          note: 'تایید ادمین — 1 درصد برای معرف و عضو',
        });
      }
      await saveUsers(kv, users);
      return jsonResponse({
        success: true,
        user: activated,
        referrerCredited: result.granted,
        message: result.granted
          ? 'عضو فعال شد؛ 1 درصد تخفیف برای عضو و معرف ثبت شد.'
          : 'عضو فعال شد.',
      });
    } catch {
      return jsonResponse({ success: false, error: 'خطا' }, 500);
    }
  }


  // تعمیر: اعمال تخفیف معرف برای اعضای فعال که هنوز 0٪ هستند
  if (pathname === '/api/referral/admin/repair-discounts' && method === 'POST') {
    try {
      const users = await getUsers(kv);
      const codes = await getCodes(kv);
      const settings = await getSettings(kv);
      let fixed = 0;
      for (const u of Object.values(users)) {
        if (u.status !== 'active') continue;
        if (!u.referredBy && !u.referredByUserId) continue;
        const result = grantReferralDiscountsOnActivation(u, users, codes, settings);
        if (result.granted) {
          users[result.user.id] = result.user;
          if (result.referrer) users[result.referrer.id] = result.referrer;
          fixed += 1;
        }
      }
      await saveUsers(kv, users);
      return jsonResponse({ success: true, fixed, message: `${fixed} مورد به‌روز شد` });
    } catch {
      return jsonResponse({ success: false, error: 'خطا' }, 500);
    }
  }

  if (pathname === '/api/referral/admin/reject' && method === 'POST') {
    try {
      const body = (await request.json()) as { userId?: string };
      const users = await getUsers(kv);
      const user = body.userId ? users[body.userId] : undefined;
      if (!user) return jsonResponse({ success: false, error: 'یافت نشد' }, 404);
      user.status = 'blocked';
      user.pendingDiscountPercent = 0;
      user.pendingPoints = 0;
      users[user.id] = user;
      await saveUsers(kv, users);
      return jsonResponse({ success: true, user });
    } catch {
      return jsonResponse({ success: false, error: 'خطا' }, 500);
    }
  }

  if (pathname === '/api/referral/me' && method === 'GET') {
    const phone = normalizePhone(url.searchParams.get('phone') || '');
    const code = url.searchParams.get('code')?.toUpperCase();
    const users = await getUsers(kv);
    const codes = await getCodes(kv);

    let user: ReferralUser | undefined;
    if (phone) user = Object.values(users).find((u) => normalizePhone(u.phone) === phone);
    else if (code && codes[code]) user = users[codes[code]];

    if (!user) return jsonResponse({ success: false, error: 'کاربر یافت نشد' }, 404);
    if (user.status === 'blocked') {
      return jsonResponse({ success: false, error: 'این شماره مسدود است' }, 403);
    }

    const settings = await getSettings(kv);
    const promoPost = renderPromo(settings.promoPostTemplate, user.referralCode, url.origin);

    // زیرمجموعه‌ها
    const downline = Object.values(users)
      .filter((u) => u.referredByUserId === user!.id || u.referredBy === user!.referralCode)
      .map((u) => ({
        name: u.name,
        phone: u.phone.replace(/(\d{4})\d+(\d{2})/, '$1****$2'),
        status: u.status,
        createdAt: u.createdAt,
      }));

    return jsonResponse({ success: true, user, promoPost, downline });
  }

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

  if (pathname === '/api/referral/admin/users' && method === 'GET') {
    const users = await getUsers(kv);
    return jsonResponse({ success: true, users: Object.values(users) });
  }


  // ایجاد / ویرایش عضو توسط ادمین
  if (pathname === '/api/referral/admin/user' && method === 'POST') {
    try {
      const body = (await request.json()) as Partial<{
        id: string;
        name: string;
        phone: string;
        referralCode: string;
        referredBy: string;
        points: number;
        discountPercent: number;
        pendingDiscountPercent: number;
        status: 'pending' | 'active' | 'blocked';
      }>;
      const users = await getUsers(kv);
      const codes = await getCodes(kv);
      const settings = await getSettings(kv);
      const now = new Date().toISOString();

      const phone = normalizePhone(String(body.phone || ''));
      const name = String(body.name || '').trim();
      if (!name || phone.length < 10) {
        return jsonResponse({ success: false, error: 'نام و موبایل معتبر الزامی است' }, 400);
      }

      let userId = body.id || ('u_' + phone);
      let existing = users[userId];
      if (!existing) {
        existing = Object.values(users).find((u) => normalizePhone(u.phone) === phone);
        if (existing) userId = existing.id;
      }

      let newCode = String(body.referralCode || (existing && existing.referralCode) || '').trim().toUpperCase();
      if (!newCode) {
        newCode = generateCode('BB');
        while (codes[newCode]) newCode = generateCode('BB');
      } else if (codes[newCode] && codes[newCode] !== userId) {
        return jsonResponse({ success: false, error: 'این کد معرف قبلاً استفاده شده' }, 400);
      }

      if (existing && existing.referralCode && existing.referralCode !== newCode) {
        delete codes[existing.referralCode];
      }

      const referredBy = body.referredBy
        ? String(body.referredBy).trim().toUpperCase()
        : existing && existing.referredBy;
      let referredByUserId = existing && existing.referredByUserId;
      if (referredBy && codes[referredBy]) {
        referredByUserId = codes[referredBy];
      }

      const status = (body.status || (existing && existing.status) || 'active') as 'pending' | 'active' | 'blocked';
      const discountPercent = capDiscount(
        settings,
        body.discountPercent != null ? Number(body.discountPercent) : (existing && existing.discountPercent) || 0
      );

      const user: ReferralUser = {
        id: userId,
        name,
        phone,
        referralCode: newCode,
        referredBy: referredBy || undefined,
        referredByUserId: referredByUserId || undefined,
        points: body.points != null ? Number(body.points) : (existing && existing.points) || 0,
        discountPercent,
        pendingDiscountPercent:
          body.pendingDiscountPercent != null
            ? Number(body.pendingDiscountPercent)
            : (existing && existing.pendingDiscountPercent) || 0,
        pendingPoints: (existing && existing.pendingPoints) || 0,
        createdAt: (existing && existing.createdAt) || now,
        lastActivityAt: now,
        status,
        approvedAt: status === 'active' ? (existing && existing.approvedAt) || now : existing && existing.approvedAt,
      };

      users[userId] = user;
      codes[newCode] = userId;
      if (user.status === 'active' && (user.referredBy || user.referredByUserId)) {
        const result = grantReferralDiscountsOnActivation(user, users, codes, settings);
        users[result.user.id] = result.user;
        user = result.user;
        if (result.referrer) users[result.referrer.id] = result.referrer;
      }
      await saveUsers(kv, users);
      await saveCodes(kv, codes);
      return jsonResponse({ success: true, user });
    } catch {
      return jsonResponse({ success: false, error: 'خطا در ذخیره عضو' }, 500);
    }
  }

  if (pathname === '/api/referral/admin/user' && method === 'DELETE') {
    try {
      const body = (await request.json()) as { userId?: string };
      if (!body.userId) return jsonResponse({ success: false, error: 'userId لازم است' }, 400);
      const users = await getUsers(kv);
      const codes = await getCodes(kv);
      const user = users[body.userId];
      if (!user) return jsonResponse({ success: false, error: 'یافت نشد' }, 404);
      delete codes[user.referralCode];
      delete users[body.userId];
      await saveUsers(kv, users);
      await saveCodes(kv, codes);
      return jsonResponse({ success: true });
    } catch {
      return jsonResponse({ success: false, error: 'خطا' }, 500);
    }
  }


  return jsonResponse({ success: false, error: 'Not found' }, 404);
}
