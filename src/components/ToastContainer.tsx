import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';
import type { ToastItem } from '../types/studio';

interface ToastContainerProps {
  toasts: ToastItem[];
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts }) => {
  if (toasts.length === 0) return null;

  const styles = {
    success: 'bg-emerald-950 text-white border-emerald-800',
    warning: 'bg-amber-700 text-white border-amber-600',
    error: 'bg-rose-900 text-white border-rose-700',
    info: 'bg-zinc-900 text-white border-zinc-700',
  };

  return (
    <div
      aria-live="polite"
      className="fixed top-20 right-3 sm:right-6 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-medium flex items-start gap-2 ${styles[t.type]}`}
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />}
          {t.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0 mt-0.5" />}
          {t.type === 'error' && <XCircle className="w-4 h-4 text-rose-200 shrink-0 mt-0.5" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />}
          <span className="leading-relaxed">{t.message}</span>
        </div>
      ))}
    </div>
  );
};
