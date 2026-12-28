# جمع‌وجور کردن بالای صفحه موبایل در App.tsx

هدف: قبل از محصولات، ارتفاع کم؛ هیرو خوانا؛ واتساپ روی محتوا ننشیند.

## ۱) نوار اعتماد + تایمر (جایگزین بلوک فعلی)

جایی که `TrustCounter` و `CountdownTimer` پشت سر هم هستند را به **یک نوار** تبدیل کن:

```tsx
{view === 'store' && (
  <div className="border-b border-[#F1DBE4] dark:border-[#3A2233] bg-white/80 dark:bg-[#1E111A]/80 px-3 py-2">
    <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-4">
      <TrustCounter ordersToday={/* همان مقدار قبلی */} viewersOnline={/* ... */} />
      <CountdownTimer
        compact
        endsAt={Date.now() + 6 * 60 * 60 * 1000}
        label={settings.globalDiscount ? `تخفیف ${settings.globalDiscount}٪` : 'تخفیف ویژه'}
      />
    </div>
  </div>
)}
```

`ClaimTrustStrip` را **بعد از هیرو** بگذار (نه قبل)، تا اول پیام فروش دیده شود:

ترتیب پیشنهادی موبایل:
1. announcement (اختیاری)
2. header
3. نوار فشرده شمارنده + تایمر
4. **هیرو**
5. ClaimTrustStrip (چیپ افقی)
6. محصولات

## ۲) سکشن هیرو — کلاس‌های موبایل

```tsx
<section className="max-w-7xl mx-auto px-3 sm:px-8 lg:px-10 pt-2 pb-3 sm:pt-4 sm:pb-6">
  <div
    className="
      relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#1C0915]
      min-h-[220px] sm:min-h-[320px] lg:min-h-[360px]
      flex items-end sm:items-center
      shadow-lg shadow-[#C62872]/10
    "
  >
    <HeroComposition />
    <div
      className="
        relative z-10 w-full max-w-xl
        p-4 pb-5 sm:p-12 lg:p-16
        flex flex-col items-start gap-2.5 sm:gap-5
      "
    >
      <p className="text-[11px] sm:text-[13px] font-medium text-[#F9C6DC] line-clamp-1">
        {settings.heroKicker}
      </p>
      <h1 className="text-[1.55rem] sm:text-[clamp(2rem,3.8vw,3.35rem)] font-bold text-white leading-snug">
        {settings.heroTitle}
      </h1>
      {/* روی موبایل زیرتیتر کوتاه‌تر */}
      <p className="hidden sm:block text-[15.5px] text-[#F5E4EC] leading-[1.9] max-w-lg">
        {settings.heroSubtitle}
      </p>
      <p className="sm:hidden text-[12px] text-[#F5E4EC]/90 leading-relaxed line-clamp-2">
        {settings.heroSubtitle}
      </p>
      <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-2 sm:gap-6 pt-1">
        <button
          type="button"
          onClick={() => scrollToSection('products')}
          className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-l from-[#C62872] to-[#EC4899] text-white text-sm font-semibold"
        >
          مشاهده محصولات
        </button>
        <button
          type="button"
          onClick={openAdvisorPage}
          className="hidden sm:inline text-sm font-semibold text-[#FDE8F1] border-b border-[#F9C6DC]/70 pb-1"
        >
          شروع مشاوره هوشمند
        </button>
      </div>
    </div>
  </div>
</section>
```

## ۳) دکمه شناور واتساپ

با نسخه `FloatingWhatsApp` قبلی، `bottom` از safe-area استفاده می‌کند.  
اگر هنوز روی هیرو می‌افتد، در موبایل `bottom` را کمی بالاتر ببر یا `z` هیرو را پایین‌تر از ۵۰ نگه دار (دکمه z-50 است).

## ۴) CSS کمکی (اختیاری در index.css)

```css
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
```
