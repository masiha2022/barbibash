/**
 * موبایل: مارquee مطابق عرض واقعی ویوپورت
 * - آن‌قدر از ۵ عبارت تکرار می‌شود تا حداقل ۲ برابر عرض صفحه پر شود
 * - حرکت پیکسلی (نه درصدی) → بدون فضای خالی
 * - از همان ابتدا نوار پُر است
 * دسکتاپ: گرید ثابت
 */
import { memo, useEffect, useRef, useState } from 'react';
import { BadgeCheck, RotateCcw, ShieldCheck, Truck, Sparkles } from 'lucide-react';

const CLAIMS = [
  { icon: ShieldCheck, title: 'بدون عوارض' },
  { icon: RotateCcw, title: 'بدون بازگشت وزن' },
  { icon: BadgeCheck, title: 'ضمانت اصالت' },
  { icon: Sparkles, title: 'بهترین قیمت' },
  { icon: Truck, title: 'ارسال سراسر کشور' },
] as const;

const CLAIMS_DESKTOP = [
  { icon: ShieldCheck, title: 'بدون عوارض', sub: 'فرمول گیاهی انتخاب‌شده' },
  { icon: RotateCcw, title: 'بدون بازگشت وزن', sub: 'همراه برنامه مصرف منظم' },
  { icon: BadgeCheck, title: 'ضمانت اصالت کالا', sub: 'پلمپ و قابل استعلام' },
  { icon: Sparkles, title: 'تضمین بهترین قیمت', sub: 'فروش مستقیم رقابتی' },
  { icon: Truck, title: 'ارسال سراسر کشور', sub: 'ثبت سفارش از واتساپ' },
] as const;

function Pill({
  Icon,
  title,
}: {
  Icon: (typeof CLAIMS)[number]['icon'];
  title: string;
}) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA] dark:bg-[#190E16] px-3 py-1.5 shrink-0">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#C62872] to-[#F04E98] text-white">
        <Icon className="h-3 w-3" aria-hidden />
      </span>
      <span className="text-[11px] font-bold text-[#2A1320] dark:text-white whitespace-nowrap">
        {title}
      </span>
    </div>
  );
}

function MobileMarquee() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [repeat, setRepeat] = useState(4);
  const offsetRef = useRef(0);
  const rafRef = useRef(0);
  const groupWidthRef = useRef(0);
  const pausedRef = useRef(false);

  // اندازه‌گیری: چند بار ۵تایی لازم است تا ≥ ۲× عرض صفحه؟
  useEffect(() => {
    const measure = () => {
      const viewport = viewportRef.current;
      const group = groupRef.current;
      if (!viewport || !group) return;
      const vw = viewport.clientWidth;
      const gw = group.scrollWidth;
      if (gw <= 0 || vw <= 0) return;
      // حداقل ۲ گروه کامل، و مجموعاً ≥ ۲.۵ برابر عرض صفحه
      const need = Math.max(2, Math.ceil((vw * 2.5) / gw) + 1);
      setRepeat(need);
      groupWidthRef.current = gw;
    };

    measure();
    // بعد از رندر تکرارها دوباره اندازه بگیر
    const t = window.setTimeout(measure, 50);
    window.addEventListener('resize', measure);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, [repeat]);

  // حرکت پیوسته با پیکسل — سرعت ثابت (~۳۵px/s)
  useEffect(() => {
    const SPEED = 32; // px per second
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const gw = groupWidthRef.current;
      const track = trackRef.current;
      if (track && gw > 0 && !pausedRef.current) {
        offsetRef.current += SPEED * dt;
        // وقتی یک گروه کامل رد شد، بدون پرش برگرد
        if (offsetRef.current >= gw) {
          offsetRef.current -= gw;
        }
        track.style.transform = `translate3d(${-offsetRef.current}px,0,0)`;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [repeat]);

  const groups = Array.from({ length: repeat }, (_, g) => (
    <div
      key={g}
      ref={g === 0 ? groupRef : undefined}
      data-group={g}
      className="flex gap-2 shrink-0"
    >
      {CLAIMS.map(({ icon: Icon, title }) => (
        <Pill key={`${g}-${title}`} Icon={Icon} title={title} />
      ))}
    </div>
  ));

  return (
    <div
      ref={viewportRef}
      className="relative overflow-hidden py-2.5 w-full"
      onTouchStart={() => {
        pausedRef.current = true;
      }}
      onTouchEnd={() => {
        pausedRef.current = false;
      }}
    >
      <div ref={trackRef} className="flex w-max gap-2 will-change-transform" dir="ltr">
        {groups}
      </div>
    </div>
  );
}

export const ClaimTrustStrip = memo(function ClaimTrustStrip({ className = '' }: { className?: string }) {
  return (
    <section
      className={`border-y border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] ${className}`}
      aria-label="مزایای خرید از باربی باش"
    >
      <div className="sm:hidden">
        <MobileMarquee />
      </div>

      <div className="hidden sm:block max-w-7xl mx-auto px-6 lg:px-10 py-5">
        <div className="grid grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
          {CLAIMS_DESKTOP.map(({ icon: Icon, title, sub }) => (
            <div
              key={title}
              className="flex items-start gap-3 rounded-2xl border border-[#F8E9F0] dark:border-[#3A2233] bg-[#FFF7FA]/80 dark:bg-[#190E16]/40 px-3.5 py-3"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#C62872] to-[#F04E98] text-white">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#2A1320] dark:text-white leading-tight">{title}</p>
                <p className="text-[11px] text-[#6C4F5E] dark:text-[#C0B1B8] mt-0.5 leading-snug">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});

export default ClaimTrustStrip;
