const TIER_STYLES = {
  broken: 'bg-error-container/40 text-danger border-danger/35',
  at_risk: 'bg-warning/15 text-warning border-warning/40',
  healthy: 'bg-green-50 text-success border-success/30',
};

export default function PairHealthBadge({ score, tier, tierLabel, size = 'md' }) {
  const style = TIER_STYLES[tier] || TIER_STYLES.at_risk;
  const sizeCls = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-bold ${style} ${sizeCls}`}
      title={tierLabel || tier}
    >
      <span>{score ?? '—'}</span>
      <span className="font-normal opacity-80">/100</span>
    </span>
  );
}

export function CoordinationStatusBadge({ level }) {
  const styles = {
    CRITICAL: 'bg-danger text-white',
    WARNING: 'bg-warning text-text-heading',
    OK: 'bg-success/15 text-success border border-success/30',
  };
  return (
    <span
      className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-display font-bold uppercase tracking-wide ${
        styles[level] || styles.WARNING
      }`}
    >
      {level || '—'}
    </span>
  );
}

export function UrgencyBadge({ urgency, display }) {
  const styles = {
    overdue: 'text-danger font-bold',
    critical: 'text-danger',
    warning: 'text-warning',
    ok: 'text-success',
    unknown: 'text-text-body',
  };
  return (
    <span className={`font-mono text-xs ${styles[urgency] || styles.unknown}`}>{display}</span>
  );
}
