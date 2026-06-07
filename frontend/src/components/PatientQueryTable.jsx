import PairHealthBadge, { CoordinationStatusBadge } from './PairHealthBadge';
import RiskPill from './RiskPill';

export default function PatientQueryTable({ patients }) {
  if (!patients?.length) {
    return (
      <div className="text-center py-12 text-text-body text-sm">No patients match this query.</div>
    );
  }

  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-left min-w-[520px]">
        <thead>
          <tr className="sticky top-0 z-10 bg-surface-container text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant shadow-[0_1px_0_var(--color-outline-variant)]">
            <th className="py-3 px-3">Patient</th>
            <th className="py-3 px-3">Blood</th>
            <th className="py-3 px-3">Transfusion</th>
            <th className="py-3 px-3">Pair health</th>
            <th className="py-3 px-3">Bridge donor</th>
            <th className="py-3 px-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {patients.map((p) => (
            <tr
              key={p.user_id || p.patient_id}
              className="border-b border-outline-variant/20 hover:bg-surface-low/70 transition-colors"
            >
              <td className="py-3 px-3 font-mono text-xs font-bold text-text-heading whitespace-nowrap">
                {p.patient_id || '—'}
              </td>
              <td className="py-3 px-3 font-display text-xs font-bold text-primary-container whitespace-nowrap">
                {p.blood_group || '—'}
              </td>
              <td className="py-3 px-3 text-xs font-mono text-text-body whitespace-nowrap">
                {p.urgency_display || '—'}
              </td>
              <td className="py-3 px-3">
                <PairHealthBadge
                  score={p.pair_health_score}
                  tier={p.pair_health_tier}
                  tierLabel={p.pair_health_tier_label}
                  size="sm"
                />
              </td>
              <td className="py-3 px-3">
                {p.bridge_donor_id ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-text-heading">
                      {p.bridge_donor_id}
                    </span>
                    {p.bridge_donor_risk && (
                      <RiskPill label={p.bridge_donor_risk} variant="agent" />
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-warning font-mono">No bridge donor</span>
                )}
              </td>
              <td className="py-3 px-3">
                <CoordinationStatusBadge level={p.coordination_level} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
