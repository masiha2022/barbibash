/**
 * مودال یکپارچه ثبت‌نام / داشبورد رفرال
 */
import { useState } from 'react';
import { X } from 'lucide-react';
import { ReferralRegister } from './ReferralRegister';
import { ReferralDashboard } from './ReferralDashboard';

interface Props {
  open: boolean;
  onClose: () => void;
  initialTab?: 'register' | 'dashboard';
}

export function ReferralModal({ open, onClose, initialTab = 'register' }: Props) {
  const [tab, setTab] = useState<'register' | 'dashboard'>(initialTab);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 pt-3 pb-1 sm:px-0">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('register')}
              className={`text-sm px-3 py-1.5 rounded-full font-medium ${
                tab === 'register' ? 'bg-[#C62872] text-white' : 'bg-white/90 text-[#2A1320]'
              }`}
            >
              ثبت‌نام
            </button>
            <button
              type="button"
              onClick={() => setTab('dashboard')}
              className={`text-sm px-3 py-1.5 rounded-full font-medium ${
                tab === 'dashboard' ? 'bg-[#C62872] text-white' : 'bg-white/90 text-[#2A1320]'
              }`}
            >
              داشبورد من
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/90"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-3 sm:p-0 sm:mt-2">
          {tab === 'register' ? (
            <ReferralRegister onClose={onClose} onSuccess={() => setTab('dashboard')} />
          ) : (
            <ReferralDashboard onClose={onClose} />
          )}
        </div>
      </div>
    </div>
  );
}

export default ReferralModal;
