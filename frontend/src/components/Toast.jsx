import { useToast } from '../context/ToastContext';
import { CheckCircle, XCircle, Info, AlertTriangle } from 'lucide-react';

const styles = {
  success: 'bg-green-50 border-success/30 text-success',
  error: 'bg-error-container border-error/30 text-error',
  info: 'bg-secondary-container/50 border-secondary/30 text-navy',
  warning: 'bg-amber-50 border-warning/30 text-warning',
};

const icons = {
  success: CheckCircle,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

export default function ToastContainer() {
  const { toasts, dismiss } = useToast();

  if (!toasts.length) return null;

  return (
    <div
      className="fixed top-20 right-4 z-[100] flex flex-col gap-2 w-full max-w-sm pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => {
        const Icon = icons[toast.type] || icons.info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-overlay text-sm animate-[slideIn_0.25s_ease-out] bg-surface ${styles[toast.type] || styles.info}`}
            role="alert"
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={2} />
            <p className="flex-1 leading-snug text-text-heading">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="shrink-0 opacity-50 hover:opacity-100 text-lg leading-none text-text-body"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
