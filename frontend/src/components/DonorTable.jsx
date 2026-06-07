import RiskPill from './RiskPill';
import EligibilityBadge from './EligibilityBadge';
import { formatDonorId } from '../data/mockData';
import { canSendDonorSms } from './SmsOutreachModal';

function registryId(userId) {
  const short = formatDonorId(userId);
  return short === '—' ? '—' : `DNR-${short.toUpperCase()}`;
}

function DonorActionButtons({ donor, onViewImpact, onSendSms }) {
  const showSms = onSendSms && canSendDonorSms(donor);
  if (!onViewImpact && !showSms) {
    return <span className="text-outline text-xs">—</span>;
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {onViewImpact && (
        <button
          type="button"
          onClick={() => onViewImpact(donor)}
          className="inline-flex items-center justify-center px-3 py-1.5 rounded-md text-[11px] font-display font-bold border border-primary-container/40 text-primary-container bg-surface hover:bg-primary-fixed/30 transition-colors whitespace-nowrap"
        >
          View Impact
        </button>
      )}
      {showSms && (
        <button
          type="button"
          onClick={() => onSendSms(donor)}
          className="inline-flex items-center justify-center px-3 py-1.5 rounded-md text-[11px] font-display font-bold bg-primary-container text-white hover:bg-primary transition-colors whitespace-nowrap"
        >
          Send SMS
        </button>
      )}
    </div>
  );
}

export default function DonorTable({ donors, compact = false, onSendSms, onViewImpact, variant = 'default' }) {
  if (!donors?.length) {
    return (
      <div className="text-center py-12 text-text-body text-sm">No donors match your filters.</div>
    );
  }

  const isAgent = variant === 'agent';
  const isRegistry = variant === 'registry' && !compact;

  if (isAgent) {
    return (
      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-left donor-agent-table min-w-[480px]">
          <thead>
            <tr className="sticky top-0 z-10 bg-surface-container text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant shadow-[0_1px_0_var(--color-outline-variant)]">
              <th className="py-3 px-3">Donor ID</th>
              <th className="py-3 px-3">Blood</th>
              <th className="py-3 px-3">Risk</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-center">Eligible</th>
              <th className="py-3 px-3">Last donation</th>
            </tr>
          </thead>
          <tbody>
            {donors.map((d) => (
              <tr
                key={d.user_id}
                className="border-b border-outline-variant/20 hover:bg-surface-low/70 transition-colors"
              >
                <td className="py-3 px-3 font-mono text-xs font-bold text-text-heading whitespace-nowrap">
                  {registryId(d.user_id)}
                </td>
                <td className="py-3 px-3 font-display text-xs font-bold text-primary-container whitespace-nowrap">
                  {d.blood_group || '—'}
                </td>
                <td className="py-3 px-3">
                  <RiskPill label={d.risk_label} score={d.risk_score} variant="agent" />
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`text-xs font-display font-semibold ${
                      d.user_donation_active_status === 'Active' ? 'text-success' : 'text-warning'
                    }`}
                  >
                    {d.user_donation_active_status || '—'}
                  </span>
                </td>
                <td className="py-3 px-3 text-center">
                  <EligibilityBadge status={d.eligibility_status} variant="registry" />
                </td>
                <td className="py-3 px-3 font-mono text-[11px] text-text-body whitespace-nowrap">
                  {d.last_donation_date || 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (isRegistry) {
    return (
      <div className="overflow-x-auto w-full">
        <table className="w-full min-w-[960px] text-sm text-left donor-registry-table table-fixed">
          <colgroup>
            <col className="w-[12%]" />
            <col className="w-[11%]" />
            <col className="w-[14%]" />
            <col className="w-[12%]" />
            <col className="w-[9%]" />
            <col className="w-[8%]" />
            <col className="w-[12%]" />
            <col className="w-[22%]" />
          </colgroup>
          <thead>
            <tr className="bg-surface-container text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/40">
              <th className="py-3 pl-4 pr-2 text-left">ID</th>
              <th className="py-3 px-2 text-left">Blood Type</th>
              <th className="py-3 px-2 text-left">Role</th>
              <th className="py-3 px-2 text-left">Risk Score</th>
              <th className="py-3 px-2 text-left">Status</th>
              <th className="py-3 px-2 text-center">Eligible</th>
              <th className="py-3 px-2 text-left">Last Donation</th>
              <th className="py-3 pl-2 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {donors.map((d) => (
              <tr
                key={d.user_id}
                className="border-b border-outline-variant/25 hover:bg-surface-low/60 transition-colors"
              >
                <td className="py-3 pl-4 pr-2 font-mono text-xs font-bold text-text-heading">
                  {registryId(d.user_id)}
                </td>
                <td className="py-3 px-2 font-display text-xs font-bold text-primary-container">
                  {d.blood_group || '—'}
                </td>
                <td className="py-3 px-2 text-xs text-text-body">{d.role || '—'}</td>
                <td className="py-3 px-2">
                  <RiskPill label={d.risk_label} variant="registry" />
                </td>
                <td className="py-3 px-2 text-xs text-text-heading font-medium">
                  {d.user_donation_active_status || '—'}
                </td>
                <td className="py-3 px-2 text-center">
                  <EligibilityBadge status={d.eligibility_status} variant="registry" />
                </td>
                <td className="py-3 px-2 font-mono text-xs text-text-body whitespace-nowrap">
                  {d.last_donation_date || 'N/A'}
                </td>
                <td className="py-3 pl-2 pr-4">
                  <DonorActionButtons
                    donor={d}
                    onViewImpact={onViewImpact}
                    onSendSms={onSendSms}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead>
          <tr className="border-b border-outline-variant/50 text-label-caps text-on-surface-variant">
            <th className="py-3 pr-4">Donor ID</th>
            <th className="py-3 pr-4">Blood</th>
            {!compact && <th className="py-3 pr-4">Role</th>}
            <th className="py-3 pr-4">Risk</th>
            <th className="py-3 pr-4">Status</th>
            <th className="py-3 pr-4">Eligible</th>
            {!compact && <th className="py-3 pr-4">Donations</th>}
            {!compact && <th className="py-3 pr-4">Call ratio</th>}
            <th className="py-3 pr-4">Last donation</th>
            {(onSendSms || onViewImpact) && <th className="py-3">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/30">
          {donors.map((d) => (
            <tr
              key={d.user_id}
              className={`hover:bg-surface-low/80 transition-colors ${
                d.risk_label === 'HIGH' ? 'bg-error-container/20' : ''
              }`}
            >
              <td className="py-3 pr-4 font-mono text-xs text-text-heading font-semibold">
                {formatDonorId(d.user_id)}
              </td>
              <td className="py-3 pr-4 font-medium text-text-heading">{d.blood_group}</td>
              {!compact && <td className="py-3 pr-4 text-text-body">{d.role}</td>}
              <td className="py-3 pr-4">
                <RiskPill label={d.risk_label} score={d.risk_score} />
              </td>
              <td className="py-3 pr-4">
                <span
                  className={`text-xs font-mono font-semibold ${
                    d.user_donation_active_status === 'Active' ? 'text-success' : 'text-warning'
                  }`}
                >
                  {d.user_donation_active_status}
                </span>
              </td>
              <td className="py-3 pr-4">
                <EligibilityBadge status={d.eligibility_status} />
              </td>
              {!compact && (
                <td className="py-3 pr-4 font-mono text-text-body">{d.donations_till_date ?? '—'}</td>
              )}
              {!compact && (
                <td className="py-3 pr-4 font-mono text-text-body">
                  {d.calls_to_donations_ratio != null ? d.calls_to_donations_ratio.toFixed(2) : '—'}
                </td>
              )}
              <td className="py-3 pr-4 font-mono text-text-body text-xs">
                {d.last_donation_date || '—'}
              </td>
              {(onSendSms || onViewImpact) && (
                <td className="py-3">
                  <DonorActionButtons
                    donor={d}
                    onViewImpact={onViewImpact}
                    onSendSms={onSendSms}
                  />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
