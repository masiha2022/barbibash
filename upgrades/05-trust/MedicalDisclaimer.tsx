/**
 * دیسکلیمر پزشکی استاندارد برای مکمل‌های لاغری
 * انطباق با الزامات قانونی و اعتمادسازی
 */
import { AlertTriangle, Info } from 'lucide-react';

interface Props {
  compact?: boolean;
}

export function MedicalDisclaimer({ compact = false }: Props) {
  if (compact) {
    return (
      <div className="flex items-start gap-2 text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900/50 rounded-lg p-2.5 border border-zinc-100 dark:border-zinc-800">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-500" />
        <p>
          این محصولات مکمل غذایی هستند و جایگزین دارو یا رژیم پزشکی نیستند. قبل از مصرف با پزشک مشورت کنید.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4 my-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-sm text-amber-900 dark:text-amber-100 space-y-2">
          <p className="font-semibold">هشدار و دیسکلیمر پزشکی</p>
          <ul className="list-disc list-inside space-y-1 text-amber-800 dark:text-amber-200/90">
            <li>محصولات باربی باش مکمل‌های غذایی هستند و برای تشخیص، درمان یا پیشگیری از بیماری طراحی نشده‌اند.</li>
            <li>قبل از شروع هر مکمل لاغری، به‌ویژه در صورت مصرف دارو، بارداری، شیردهی یا بیماری زمینه‌ای، با پزشک یا داروساز مشورت کنید.</li>
            <li>نتایج فردی متفاوت است و به رژیم غذایی، ورزش و شرایط بدنی بستگی دارد.</li>
            <li>از مصرف بیش از دوز توصیه‌شده خودداری کنید.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
