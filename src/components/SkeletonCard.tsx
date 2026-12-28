/**
 * اسکلتون لودینگ پیشرفته برای کارت محصول
 * پوشش پیشنهادات: 1, 2, 11, 17, 55, 60
 */
import { memo } from 'react';

export const SkeletonCard = memo(function SkeletonCard() {
  return (
    <div
      className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-100 dark:border-zinc-800 overflow-hidden animate-pulse"
      aria-hidden="true"
    >
      {/* تصویر */}
      <div className="aspect-square bg-gradient-to-br from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-700 relative">
        <div className="absolute inset-0 bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.4)_50%,transparent_75%)] bg-[length:200%_100%] animate-[shimmer_1.5s_infinite]" />
      </div>

      <div className="p-3.5 sm:p-4 space-y-3">
        {/* نشان‌ها */}
        <div className="flex gap-1.5">
          <div className="h-5 w-12 rounded-full bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-5 w-16 rounded-full bg-zinc-100 dark:bg-zinc-800" />
        </div>

        {/* عنوان */}
        <div className="space-y-1.5">
          <div className="h-4 bg-zinc-100 dark:bg-zinc-800 rounded-md w-4/5" />
          <div className="h-3.5 bg-zinc-100 dark:bg-zinc-800 rounded-md w-3/5" />
        </div>

        {/* توضیحات کوتاه */}
        <div className="space-y-1">
          <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-full" />
          <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-5/6" />
        </div>

        {/* قیمت + دکمه */}
        <div className="flex items-center justify-between pt-1">
          <div className="space-y-1">
            <div className="h-5 w-24 bg-zinc-100 dark:bg-zinc-800 rounded" />
            <div className="h-3 w-16 bg-zinc-100 dark:bg-zinc-800 rounded" />
          </div>
          <div className="h-10 w-10 sm:w-24 rounded-full bg-zinc-100 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
});

export const SkeletonGrid = memo(function SkeletonGrid({
  count = 8,
  className = '',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 ${className}`}
      role="status"
      aria-label="در حال بارگذاری محصولات"
    >
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
});

export const SkeletonProductDetail = memo(function SkeletonProductDetail() {
  return (
    <div className="animate-pulse space-y-6 p-4 sm:p-6">
      <div className="aspect-square max-w-md mx-auto rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
      <div className="space-y-3 max-w-lg mx-auto">
        <div className="h-6 bg-zinc-100 dark:bg-zinc-800 rounded w-3/4 mx-auto" />
        <div className="h-4 bg-zinc-100 dark:bg-zinc-800 rounded w-1/2 mx-auto" />
        <div className="h-8 bg-zinc-100 dark:bg-zinc-800 rounded w-1/3 mx-auto" />
        <div className="space-y-2 pt-4">
          <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-full" />
          <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-full" />
          <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-4/5" />
        </div>
      </div>
    </div>
  );
});
