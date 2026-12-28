/**
 * دیسکلیمر پزشکی قوی و واضح
 * پوشش پیشنهادات: 45, 81, 82, 88
 */
import { memo } from 'react';
import { AlertCircle, ShieldAlert } from 'lucide-react';

interface MedicalDisclaimerProps {
  variant?: 'compact' | 'full' | 'footer';
  className?: string;
}

export const MedicalDisclaimer = memo(function MedicalDisclaimer({
  variant = 'compact',
  className = '',
}: MedicalDisclaimerProps) {
  if (variant === 'footer') {
    return (
      <p
        className={`text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400 ${className}`}
      >
        محصولات این فروشگاه مکمل غذایی هستند و جایگزین دارو یا درمان پزشکی
        نمی‌باشند. قبل از مصرف با پزشک مشورت کنید. نتایج ممکن است در افراد
        مختلف متفاوت باشد. باربی باش هیچ ادعای درمانی ندارد.
      </p>
    );
  }

  if (variant === 'full') {
    return (
      <div
        className={`rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 sm:p-5 ${className}`}
        role="note"
      >
        <div className="flex gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed">
            <p className="font-semibold text-amber-800 dark:text-amber-200">
              هشدار مهم پزشکی
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-[13px]">
              <li>
                این محصولات <strong>مکمل غذایی</strong> هستند و جایگزین دارو،
                رژیم درمانی یا مشاوره پزشکی نمی‌باشند.
              </li>
              <li>
                افراد دارای بیماری زمینه‌ای، باردار، شیرده یا مصرف‌کننده دارو
                باید قبل از استفاده با پزشک مشورت کنند.
              </li>
              <li>
                نتایج کاهش وزن به سبک زندگی، تغذیه و فعالیت بدنی بستگی دارد و
                در افراد مختلف متفاوت است.
              </li>
              <li>
                باربی باش هیچ ادعای درمانی، پیشگیری یا درمان بیماری ندارد.
              </li>
              <li>
                در صورت بروز هرگونه عارضه مصرف را قطع و به پزشک مراجعه کنید.
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // compact (default)
  return (
    <div
      className={`flex items-start gap-2 rounded-lg bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800 px-3 py-2.5 ${className}`}
      role="note"
    >
      <AlertCircle className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
      <p className="text-[11px] sm:text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
        مکمل غذایی — جایگزین دارو نیست. قبل از مصرف با پزشک مشورت کنید. نتایج
        فردی متفاوت است.
      </p>
    </div>
  );
});
