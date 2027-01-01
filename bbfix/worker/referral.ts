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
  const merged = { ...DEFAULT_SETTINGS, ...((raw as Partial<ReferralSettings>) || {}) };
  if (!merged.percentPerReferral) merged.percentPerReferral = 1;
  if (!merged.percentForReferee) merged.percentForReferee = 1;
  if (!merged.maxDiscountPercent) merged.maxDiscountPercent = 30;
  return merged;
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


/**
 * بازمحاسبه هوشمند امتیاز و تخفیف مادام‌العمر یک عضو:
 * - ۱٪ برای خودش اگر با کد معتبر عضو شده و active است
 * - +۱٪ به ازای هر زیرمجموعه active (جمع‌شونده تا سقف)
 */
function findByReferralCode(
  users: Record<string, ReferralUser>,
  code: string | undefined
): ReferralUser | undefined {
  if (!code) return undefined;
  const c = code.trim().toUpperCase();
  return Object.values(users).find((x) => (x.referralCode || '').trim().toUpperCase() === c);
}

function recalculateUserStats(
  user: ReferralUser,
  users: Record<string, ReferralUser>,
  codes: Record<string, string>,
  settings: ReferralSettings
): ReferralUser {
  const bonusRef = Number(settings.percentPerReferral) > 0 ? Number(settings.percentPerReferral) : 1;
  const bonusNew = Number(settings.percentForReferee) > 0 ? Number(settings.percentForReferee) : 1;
  const myCode = (user.referralCode || '').trim().toUpperCase();

  const isDownline = (u: ReferralUser) => {
    if (u.id === user.id) return false;
    if (u.status === 'blocked') return false;
    if (u.referredByUserId && u.referredByUserId === user.id) return true;
    const refCode = (u.referredBy || '').trim().toUpperCase();
    if (refCode && myCode && refCode === myCode) return true;
    // codes map fallback
    if (refCode && codes[refCode] === user.id) return true;
    return false;
  };

  const downlineAll = Object.values(users).filter(isDownline);
  const downlineActive = downlineAll.filter((u) => u.status === 'active');

  // امتیاز = تعداد ثبت‌نام با کد این عضو
  const points = downlineAll.length;
  // تخفیف معرف = فقط فعال‌ها
  let discount = downlineActive.length * bonusRef;

  // +۱٪ عضویت با کد معرف معتبر (خودش active باشد)
  if (user.status === 'active') {
    let referrer: ReferralUser | undefined;
    if (user.referredByUserId && users[user.referredByUserId]) {
      referrer = users[user.referredByUserId];
    }
    if (!referrer && user.referredBy) {
      const key = user.referredBy.trim().toUpperCase();
      if (codes[key] && users[codes[key]]) referrer = users[codes[key]];
      if (!referrer) referrer = findByReferralCode(users, user.referredBy);
    }
    if (referrer && referrer.status !== 'blocked' && referrer.id !== user.id) {
      discount += bonusNew;
    }
  }

  discount = capDiscount(settings, discount);

  return {
    ...user,
    points,
    discountPercent: discount,
    pendingPoints: 0,
    pendingDiscountPercent: user.status === 'pending' ? user.pendingDiscountPercent || 0 : 0,
    lastActivityAt: new Date().toISOString(),
  };
}

/** بازمحاسبه همه اعضا (پس از تأیید/مسدود/تعمیر) */
function recalculateAllUsers(
  users: Record<string, ReferralUser>,
  codes: Record<string, string>,
  settings: ReferralSettings
): Record<string, ReferralUser> {
  const next: Record<string, ReferralUser> = { ...users };
  for (const id of Object.keys(next)) {
    next[id] = recalculateUserStats(next[id], next, codes, settings);
  }
  // دومین پاس: چون امتیاز معرف به وضعیت active زیرمجموعه وابسته است، یک پاس کافی است
  // اگر لازم باشد پاس دوم:
  for (const id of Object.keys(next)) {
    next[id] = recalculateUserStats(next[id], next, codes, settings);
  }
  return next;
}

/** سازگاری با نام قبلی — فقط فعال‌سازی + بازمحاسبه */
function grantReferralDiscountsOnActivation(
  activated: ReferralUser,
  users: Record<string, ReferralUser>,
  codes: Record<string, string>,
  settings: ReferralSettings
): { user: ReferralUser; referrer?: ReferralUser; granted: boolean } {
  users[activated.id] = activated;
  const all = recalculateAllUsers(users, codes, settings);
  const user = all[activated.id];
  let referrer: ReferralUser | undefined;
  if (user.referredByUserId && all[user.referredByUserId]) referrer = all[user.referredByUserId];
  else if (user.referredBy && codes[user.referredBy]) referrer = all[codes[user.referredBy]];
  // کپی نتایج به users ورودی
  for (const id of Object.keys(all)) users[id] = all[id];
  return {
    user,
    referrer,
    granted: Boolean(referrer && referrer.status !== 'blocked'),
  };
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

      let users = await getUsers(kv);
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

      if (incomingCode) {
        // فقط کد موجود در بانک + معرف فعال (غیرمسدود، غیرخود شخص)
        const codeKey = incomingCode.trim().toUpperCase();
        let refUser: ReferralUser | undefined;
        if (codes[codeKey] && users[codes[codeKey]]) {
          refUser = users[codes[codeKey]];
        }
        if (!refUser) {
          refUser = Object.values(users).find(
            (u) => (u.referralCode || '').trim().toUpperCase() === codeKey
          );
        }
        if (!refUser) {
          return jsonResponse({ success: false, error: 'کد معرف نامعتبر است' }, 400);
        }
        if (refUser.status === 'blocked') {
          return jsonResponse({ success: false, error: 'کد معرف مربوط به عضو مسدود است' }, 400);
        }
        if (refUser.status === 'pending') {
          return jsonResponse({ success: false, error: 'کد معرف هنوز تأیید نشده و قابل استفاده نیست' }, 400);
        }
        if (normalizePhone(refUser.phone) === phone || refUser.id === `u_${phone}`) {
          return jsonResponse({ success: false, error: 'نمی‌توانید از کد معرف خودتان استفاده کنید' }, 400);
        }
        codeValid = true;
        referrer = refUser;
        referredBy = (refUser.referralCode || codeKey).trim().toUpperCase();
        referredByUserId = refUser.id;
        // همگام‌سازی نقشه کدها
        codes[referredBy] = refUser.id;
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
      // همیشه بازمحاسبه تا امتیاز معرف بلافاصله به‌روز شود
      users = recalculateAllUsers(users, codes, settings);
      await saveUsers(kv, users);
      await saveCodes(kv, codes);
      const savedUser = users[userId];

      const promoPost = renderPromo(settings.promoPostTemplate, savedUser.referralCode, url.origin);

      return jsonResponse({
        success: true,
        user: users[userId],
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

  // تأیید عضو → active + بازمحاسبه جمع‌شونده امتیاز/تخفیف همه
  if (pathname === '/api/referral/admin/approve' && method === 'POST') {
    try {
      const body = (await request.json()) as { userId?: string; phone?: string };
      let users = await getUsers(kv);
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

      users[user.id] = activateUser(user, settings);
      users = recalculateAllUsers(users, codes, settings);
      await saveUsers(kv, users);
      const activated = users[user.id];
      return jsonResponse({
        success: true,
        user: activated,
        message: `عضو فعال شد. تخفیف: ${activated.discountPercent}٪ — امتیاز: ${activated.points}`,
      });
    } catch {
      return jsonResponse({ success: false, error: 'خطا' }, 500);
    }
  }

  // بازمحاسبه کامل امتیاز و تخفیف همه اعضا
  if (pathname === '/api/referral/admin/repair-discounts' && method === 'POST') {
    try {
      let users = await getUsers(kv);
      const codes = await getCodes(kv);
      const settings = await getSettings(kv);
      users = recalculateAllUsers(users, codes, settings);
      await saveUsers(kv, users);
      const summary = Object.values(users).map((u) => ({
        name: u.name,
        points: u.points,
        discountPercent: u.discountPercent,
        status: u.status,
      }));
      return jsonResponse({
        success: true,
        fixed: summary.length,
        summary,
        message: `بازمحاسبه برای ${summary.length} عضو انجام شد`,
      });
    } catch {
      return jsonResponse({ success: false, error: 'خطا' }, 500);
    }
  }

  if (pathname === '/api/referral/admin/reject' && method === 'POST') {
    try {
      const body = (await request.json()) as { userId?: string };
      let users = await getUsers(kv);
      const user = body.userId ? users[body.userId] : undefined;
      if (!user) return jsonResponse({ success: false, error: 'یافت نشد' }, 404);
      user.status = 'blocked';
      user.pendingDiscountPercent = 0;
      user.pendingPoints = 0;
      users[user.id] = user;
      const codes = await getCodes(kv);
      const settings = await getSettings(kv);
      users = recalculateAllUsers(users, codes, settings);
      await saveUsers(kv, users);
      return jsonResponse({ success: true, user: users[user.id] });
    } catch {
      return jsonResponse({ success: false, error: 'خطا' }, 500);
    }
  }

  if (pathname === '/api/referral/me' && method === 'GET') {
    const phone = normalizePhone(url.searchParams.get('phone') || '');
    const code = url.searchParams.get('code')?.toUpperCase();
    let users = await getUsers(kv);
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
    let users = await getUsers(kv);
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
    let users = await getUsers(kv);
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
      let users = await getUsers(kv);
      const codes = await getCodes(kv);
      const settings = await getSettings(kv);
      const now = new Date().toISOString();

      const phone = normalizePhone(String(body.phone || ''));
      const name = String(body.name || '').trim();
      if (!name || phone.length < 10) {
        return jsonResponse({ success: false, error: 'نام و موبایل معتبر الزامی است' }, 400);
      }

      let userId = body.id || ('u_' + phone);
      let existing: ReferralUser | undefined = users[userId];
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

      let user: ReferralUser = {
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
      users = recalculateAllUsers(users, codes, settings);
      user = users[userId] ?? user;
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
      let users = await getUsers(kv);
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
