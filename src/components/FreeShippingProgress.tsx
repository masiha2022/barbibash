/**
 * نوار پیشرفت ارسال رایگان — افزایش تبدیل
 */
import { Truck } from 'lucide-react';
import { formatToman } from '../utils/format';

interface Props {
  currentTotal: number;
  threshold: number; // مثلاً 5000000
}

export function FreeShippingProgress({ currentTotal, threshold }: Props) {
  if (threshold <= 0) return null;

  const remaining = Math.max(0, threshold - currentTotal);
  const progress = Math.min(100, (currentTotal / threshold) * 100);
  const achieved = remaining === 0;

  return (
    <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-100 dark:border-emerald-800 rounded-xl p-3 mb-3">
      <div className="flex items-center gap-2 mb-2">
        <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <span className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
          {achieved
            ? '🎉 ارسال رایگان برای شما فعال شد!'
            : `${formatToman(remaining)} تا ارسال رایگان`}
        </span>
      </div>
      <div className="h-2 bg-emerald-100 dark:bg-emerald-900 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500 ease-out rounded-full"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
