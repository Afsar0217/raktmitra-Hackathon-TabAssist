import { Check, X, HelpCircle } from 'lucide-react';

export default function EligibilityBadge({ status, variant = 'default' }) {
  const eligible = status === 'eligible';
  const unknown = !status || status === 'unknown';

  if (variant === 'registry') {
    if (eligible) {
      return (
        <span className="inline-flex w-7 h-7 items-center justify-center rounded-full bg-success text-white">
          <Check className="w-4 h-4" strokeWidth={2.5} />
        </span>
      );
    }
    if (unknown) {
      return (
        <span className="inline-flex w-7 h-7 items-center justify-center rounded-full bg-warning text-white">
          <HelpCircle className="w-4 h-4" strokeWidth={2} />
        </span>
      );
    }
    return (
      <span className="inline-flex w-7 h-7 items-center justify-center rounded-full bg-danger text-white">
        <X className="w-4 h-4" strokeWidth={2.5} />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex px-2.5 py-1 rounded-full text-xs font-mono font-semibold ${
        eligible ? 'bg-success text-white' : 'bg-surface-container text-secondary'
      }`}
    >
      {eligible ? 'Eligible' : 'Not eligible'}
    </span>
  );
}
