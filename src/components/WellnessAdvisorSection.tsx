import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Loader2, Printer, RotateCcw, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { AdvisorResponse, Product, StoreSettings } from '../types';
import { formatNumberFa, formatToman, toPersianDigits } from '../utils/format';
import { StudioVessel } from './StudioVessel';

interface WellnessAdvisorSectionProps {
  products: Product[];
  settings: StoreSettings;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (productId: string, variantId: string | undefined, quantity: number) => void;
}

const GOALS = [
  'کاهش وزن اصولی و کنترل اشتها',
  'کاهش نفخ و سبک‌شدن گوارش',
  'حفظ انرژی و افزایش بازده تمرین',
  'حفظ شادابی پوست و مو در دوره رژیم',
  'بهبود خواب و کاهش ریزه‌خواری عصبی',
];

const ACTIVITIES = [
  { id: 'کم‌تحرک (بدون ورزش منظم)', factor: 1.2, short: 'کم‌تحرک' },
  { id: 'متوسط (پیاده‌روی یا ۲ تا ۳ روز ورزش)', factor: 1.42, short: 'متوسط' },
  { id: 'پرتحرک (۴ تا ۵ روز تمرین در هفته)', factor: 1.65, short: 'پرتحرک' },
];

const DEFAULT_HABITS = [
  { id: 'h-water', label: 'نوشیدن حداقل ۸ لیوان آب در طول روز', done: false },
  { id: 'h-walk', label: '۳۰ دقیقه پیاده‌روی سبک یا تحرک روزانه', done: false },
  { id: 'h-protein', label: 'مصرف پروتئین کافی در وعده صبحانه و ناهار', done: false },
  { id: 'h-sleep', label: '۷ تا ۸ ساعت خواب منظم شبانه', done: false },
];

const HABIT_STORAGE_KEY = 'barbibash_daily_habits_v1';

export function WellnessAdvisorSection({
  products,
  settings,
  onOpenProduct,
  onAddToCart,
}: WellnessAdvisorSectionProps) {
  const [heightCm, setHeightCm] = useState(165);
  const [weightKg, setWeightKg] = useState(72);
  const [targetWeightKg, setTargetWeightKg] = useState(64);
  const [age, setAge] = useState(29);
  const [gender, setGender] = useState<'female' | 'male'>('female');
  const [activityIdx, setActivityIdx] = useState(1);

  const [goal, setGoal] = useState(GOALS[0]);
  const [caffeineSensitive, setCaffeineSensitive] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [advice, setAdvice] = useState<AdvisorResponse | null>(null);

  const [habits, setHabits] = useState<typeof DEFAULT_HABITS>(() => {
    try {
      const saved = localStorage.getItem(HABIT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as typeof DEFAULT_HABITS) : DEFAULT_HABITS;
    } catch {
      return DEFAULT_HABITS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HABIT_STORAGE_KEY, JSON.stringify(habits));
    } catch {
      // ignore
    }
  }, [habits]);

  const metrics = useMemo(() => {
    const hM = Math.max(1.2, Math.min(2.3, heightCm / 100));
    const w = Math.max(30, Math.min(250, weightKg));
    const target = Math.max(35, Math.min(200, targetWeightKg));
    const a = Math.max(15, Math.min(95, age));
    const bmi = w / (hM * hM);

    let category = 'وزن متعادل';
    let tone = 'text-[var(--color-berry)]';
    if (bmi < 18.5) {
      category = 'کمبود وزن';
      tone = 'text-[var(--color-warning)]';
    } else if (bmi < 25) {
      category = 'وزن متعادل';
      tone = 'text-[var(--color-berry)]';
    } else if (bmi < 30) {
      category = 'اضافه‌وزن ملایم';
      tone = 'text-[var(--color-warning)]';
    } else {
      category = 'نیازمند برنامه تخصصی';
      tone = 'text-[var(--color-danger)]';
    }

    const bmr =
      gender === 'female' ? 10 * w + 6.25 * heightCm - 5 * a - 161 : 10 * w + 6.25 * heightCm - 5 * a + 5;
    const maintenanceCalories = Math.round(bmr * ACTIVITIES[activityIdx].factor);
    const gentleDeficit = Math.max(1200, maintenanceCalories - 400);
    const idealMin = Math.round(18.5 * hM * hM);
    const idealMax = Math.round(24.9 * hM * hM);
    const waterLiters = Math.max(1.8, Math.round(w * 0.033 * 10) / 10);
    const proteinGrams = Math.round(Math.min(180, Math.max(55, target * 1.3)));
    const deltaKg = Math.max(0, w - target);
    const estWeeks = deltaKg > 0 ? Math.max(2, Math.round(deltaKg / 0.5)) : 0;
    const markerPct = Math.max(4, Math.min(96, ((bmi - 15) / 23) * 100));

    return {
      bmi,
      category,
      tone,
      maintenanceCalories,
      gentleDeficit,
      idealMin,
      idealMax,
      waterLiters,
      proteinGrams,
      deltaKg,
      estWeeks,
      markerPct,
    };
  }, [heightCm, weightKg, targetWeightKg, age, gender, activityIdx]);

  const handleAskAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await api.askAdvisor({
        goal,
        activity: ACTIVITIES[activityIdx].id,
        caffeineSensitive,
        bmi: metrics.bmi,
        notes,
      });
      setAdvice(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت مشاوره هوشمند با خطا مواجه شد.');
    } finally {
      setLoading(false);
    }
  };

  const completedHabits = habits.filter((h) => h.done).length;

  return (
    <section id="advisor" className="border-t border-[var(--color-line)] bg-white dark:bg-[var(--color-surface-muted)]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-16 lg:py-20 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface)] border border-[var(--color-line)] items-stretch">
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center gap-4">
            <p className="text-xs font-medium text-[var(--color-berry)]">
              مشاوره هوشمند و اختصاصی
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] leading-snug text-balance">
              محاسبه دقیق شاخص بدن، برنامه روزانه و پیشنهاد هوشمند محصول
            </h2>
            <p className="text-sm text-[var(--color-ink-muted)] dark:text-[var(--color-ink-subtle)] leading-[1.85] max-w-xl">
              بر اساس قد، وزن فعلی، هدف و سطح فعالیت شما، نیاز روزانه آب و پروتئین محاسبه می‌شود و بهترین گزینه مناسب از مجموعه باربی باش پیشنهاد خواهد شد.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print px-4 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] text-xs font-semibold text-[var(--color-ink-muted)] dark:text-[var(--color-ink-muted)] hover:border-[var(--color-berry)] hover:text-[var(--color-berry)] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>چاپ برنامه روزانه</span>
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-[250px] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)]">
            <img
              src="/images/banners/consultation.webp"
              alt="فضای آرام مشاوره تخصصی زیبایی و سلامت باربی باش"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Column 1: Calculator + Daily Habits */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-xl bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface)] border border-[var(--color-line)] space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">محاسبه‌گر BMI، پروتئین و زمان هدف</h3>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)]">
                  <button
                    type="button"
                    onClick={() => setGender('female')}
                    className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      gender === 'female' ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs' : 'text-[var(--color-ink-muted)]'
                    }`}
                  >
                    بانوان
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('male')}
                    className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      gender === 'male' ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs' : 'text-[var(--color-ink-muted)]'
                    }`}
                  >
                    آقایان
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--color-ink-muted)]">قد (cm)</span>
                  <input
                    type="number"
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value) || 165)}
                    className="w-full px-2.5 py-2 text-xs tabular-nums font-semibold rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface-muted)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--color-ink-muted)]">وزن (kg)</span>
                  <input
                    type="number"
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value) || 70)}
                    className="w-full px-2.5 py-2 text-xs tabular-nums font-semibold rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface-muted)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--color-ink-muted)]">هدف (kg)</span>
                  <input
                    type="number"
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(Number(e.target.value) || 64)}
                    className="w-full px-2.5 py-2 text-xs tabular-nums font-semibold rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface-muted)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--color-ink-muted)]">سن</span>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value) || 29)}
                    className="w-full px-2.5 py-2 text-xs tabular-nums font-semibold rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface-muted)]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {ACTIVITIES.map((act, idx) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setActivityIdx(idx)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                      activityIdx === idx
                        ? 'border-[var(--color-berry)] bg-white dark:bg-[var(--color-surface-muted)] text-[var(--color-ink)]'
                        : 'border-[var(--color-line)] text-[var(--color-ink-muted)]'
                    }`}
                  >
                    {act.short}
                  </button>
                ))}
              </div>

              <div className="pt-4 border-t border-[var(--color-line)] space-y-4">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs text-[var(--color-ink-muted)]">شاخص توده بدنی (BMI)</p>
                    <p className="text-3xl font-bold text-[var(--color-ink)] tabular-nums mt-0.5">
                      {toPersianDigits(metrics.bmi.toFixed(1))}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold ${metrics.tone}`}>{metrics.category}</span>
                </div>

                <div className="relative h-2 rounded-full bg-gradient-to-l from-[var(--color-danger)]/55 via-[var(--color-berry)]/65 to-[var(--color-warning)]/45">
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[var(--color-ink)] shadow-sm transition-all duration-200"
                    style={{ right: `calc(${metrics.markerPct}% - 7px)` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3.5 pt-2 text-xs">
                  <div>
                    <p className="text-[var(--color-ink-muted)]">کالری کاهش آرام</p>
                    <p className="font-bold text-[var(--color-ink)] tabular-nums mt-0.5">
                      {formatNumberFa(metrics.gentleDeficit)} کالری
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--color-ink-muted)]">زمان تخمینی تا هدف</p>
                    <p className="font-bold text-[var(--color-ink)] tabular-nums mt-0.5">
                      {metrics.estWeeks > 0 ? `حدود ${toPersianDigits(metrics.estWeeks)} هفته` : 'در محدوده هدف'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--color-ink-muted)]">پروتئین پیشنهادی</p>
                    <p className="font-bold text-[var(--color-ink)] tabular-nums mt-0.5">
                      {toPersianDigits(metrics.proteinGrams)} گرم روزانه
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--color-ink-muted)]">آب پیشنهادی روزانه</p>
                    <p className="font-bold text-[var(--color-ink)] tabular-nums mt-0.5">
                      {toPersianDigits(metrics.waterLiters)} لیتر
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Habit Checklist saved in localStorage */}
            <div className="p-5 rounded-xl bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface)] border border-[var(--color-line)] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[var(--color-ink)]">چک‌لیست عادت‌های امروز</h4>
                <span className="text-[11px] font-semibold text-[var(--color-berry)] tabular-nums">
                  {toPersianDigits(completedHabits)} از {toPersianDigits(habits.length)} انجام شده
                </span>
              </div>
              <div className="space-y-2">
                {habits.map((h) => (
                  <label key={h.id} className="flex items-center gap-2.5 text-xs text-[var(--color-ink-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={h.done}
                      onChange={() =>
                        setHabits((prev) =>
                          prev.map((x) => (x.id === h.id ? { ...x, done: !x.done } : x))
                        )
                      }
                      className="w-4 h-4 accent-[var(--color-berry)] rounded"
                    />
                    <span className={h.done ? 'line-through opacity-60' : ''}>{h.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Column 2: Smart AI Advisor */}
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] pb-4">
              <div>
                <h3 className="text-base font-bold text-[var(--color-ink)]">مشاور هوشمند تناسب اندام</h3>
                <p className="text-xs text-[var(--color-ink-muted)] mt-1">
                  پیشنهادها بر اساس BMI شما و موجودی لحظه‌ای محصولات باربی باش تنظیم می‌شوند.
                </p>
              </div>
              {advice && (
                <button
                  type="button"
                  onClick={() => {
                    setAdvice(null);
                    setError(null);
                  }}
                  className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>مشاوره جدید</span>
                </button>
              )}
            </div>

            {!advice ? (
              <form onSubmit={handleAskAdvisor} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {GOALS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGoal(g)}
                      className={`text-right px-4 py-3 rounded-lg border text-xs sm:text-sm transition-colors cursor-pointer ${
                        goal === g
                          ? 'border-[var(--color-berry)] bg-[var(--color-berry)]/[0.06] text-[var(--color-ink)] font-semibold'
                          : 'border-[var(--color-line)] text-[var(--color-ink-muted)] dark:text-[var(--color-ink-subtle)]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={caffeineSensitive}
                    onChange={(e) => setCaffeineSensitive(e.target.checked)}
                    className="w-4 h-4 accent-[var(--color-berry)] rounded"
                  />
                  <span className="text-xs sm:text-sm text-[var(--color-ink-muted)]">
                    به کافئین حساس هستم یا گزینه ملایم‌تر می‌خواهم
                  </span>
                </label>

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="توضیح تکمیلی یا سابقه مصرف (اختیاری)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
                />

                {error && <p className="p-3 rounded-lg bg-[var(--color-danger)]/10 text-[var(--color-danger)] text-xs">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 rounded-lg bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] disabled:opacity-65 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>در حال تحلیل و انتخاب گزینه‌ها...</span>
                    </>
                  ) : (
                    <>
                      <span>دریافت پیشنهاد هوشمند</span>
                      <ArrowLeft className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-6 animate-fade-in">
                <p className="text-sm leading-relaxed text-[var(--color-ink)]">{advice.summary}</p>

                <ul className="space-y-2">
                  {advice.dailyHabits.map((habit, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--color-ink-muted)]">
                      <Check className="w-4 h-4 text-[var(--color-berry)] shrink-0 mt-0.5" />
                      <span>{habit}</span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-3">
                  {advice.recommendations.map((rec) => {
                    const prod = products.find((p) => p.id === rec.productId);
                    if (!prod) return null;
                    return (
                      <div
                        key={prod.id}
                        className="p-3.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] flex flex-col sm:flex-row gap-4 items-start sm:items-center"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenProduct(prod)}
                          className="w-20 h-16 rounded-md overflow-hidden border border-[var(--color-line)] shrink-0 cursor-pointer"
                        >
                          <StudioVessel
                            theme={prod.vesselTheme}
                            imageUrl={prod.imageUrl}
                            alt={prod.name}
                            sku={prod.sku}
                          />
                        </button>
                        <div className="flex-1 min-w-0 space-y-1">
                          <button
                            type="button"
                            onClick={() => onOpenProduct(prod)}
                            className="text-sm font-bold text-[var(--color-ink)] hover:text-[var(--color-berry)] text-right cursor-pointer"
                          >
                            {prod.name}
                          </button>
                          <p className="text-xs text-[var(--color-ink-muted)]">{rec.reason}</p>
                        </div>
                        <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0">
                          <span className="text-sm font-bold text-[var(--color-ink)] tabular-nums">
                            {formatToman(prod.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddToCart(prod.id, prod.variants?.[0]?.id, 1)}
                            className="px-3.5 py-1.5 rounded-md bg-[var(--color-berry)] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            افزودن به سبد
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--color-line)]">
                  <div className="flex items-start gap-2 text-xs text-[var(--color-ink-muted)] max-w-md">
                    <ShieldCheck className="w-4 h-4 text-[var(--color-berry)] shrink-0 mt-0.5" />
                    <p>{advice.safetyDisclaimer || 'پیشنهادهای این بخش جنبه آموزشی دارند و جایگزین تشخیص یا تجویز پزشک نیستند.'}</p>
                  </div>
                  <a
                    href={`https://wa.me/${settings.whatsappNumber || '989307167748'}?text=${encodeURIComponent(
                      `سلام، نتیجه مشاوره هوشمند من در سایت باربی باش:\nBMI: ${metrics.bmi.toFixed(1)}\nهدف: ${goal}\nمحصولات پیشنهادی: ${advice.recommendations
                        .map((r) => products.find((p) => p.id === r.productId)?.name)
                        .filter(Boolean)
                        .join('، ')}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="no-print px-4 py-2 rounded-lg border border-[var(--color-berry)] text-[var(--color-berry)] text-xs font-semibold whitespace-nowrap"
                  >
                    ارسال خلاصه به واتساپ مشاور
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
