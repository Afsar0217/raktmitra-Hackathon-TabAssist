const styles = {
  HIGH: 'bg-danger text-white',
  MEDIUM: 'bg-warning text-white',
  LOW: 'bg-success text-white',
};

const registryLabels = {
  HIGH: 'HIGH RISK',
  MEDIUM: 'MED RISK',
  LOW: 'LOW RISK',
};

export default function RiskPill({ label, score, variant = 'default' }) {
  const cls = styles[label] || styles.LOW;
  const pct = score != null ? Math.round(score * 100) : null;

  if (variant === 'agent') {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase whitespace-nowrap ${cls}`}
      >
        {label}
        {pct != null && ` · ${pct}`}
      </span>
    );
  }

  if (variant === 'registry') {
    return (
      <span
        className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-display font-bold tracking-wide uppercase ${cls}`}
      >
        {registryLabels[label] || registryLabels.LOW}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${cls}`}
    >
      {label}
      {pct != null && ` · ${pct}`}
    </span>
  );
}
