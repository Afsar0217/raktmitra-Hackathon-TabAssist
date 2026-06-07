import { isMockMode } from '../services/api';

export default function LiveStatusPill() {
  const mock = isMockMode();
  return (
    <span
      className={`hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold border ${
        mock
          ? 'bg-error-container/50 text-error border-outline-variant'
          : 'bg-surface-low text-success border-success/30'
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full ${mock ? 'bg-warning' : 'bg-success live-pulse'}`}
      />
      {mock ? 'Demo Mode' : 'Live AWS'}
    </span>
  );
}
