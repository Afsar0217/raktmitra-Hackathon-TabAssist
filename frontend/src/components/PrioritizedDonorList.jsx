import { Droplet, MapPin, Shield } from 'lucide-react';
import RiskPill from './RiskPill';
import EligibilityBadge from './EligibilityBadge';
import { formatDonorId } from '../data/mockData';

export default function PrioritizedDonorList({ donors, onSendSms, onViewImpact, requestMeta, compactHeader }) {
  if (!donors?.length) {
    return (
      <div className="rounded-xl border border-dashed border-outline-variant p-8 text-center text-text-body text-sm bg-surface-low/50">
        No eligible donors match this blood type. Coordinator may need to expand search.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!compactHeader && (
        <p className="text-xs text-text-body leading-relaxed pb-1">
          Ranked by dropout risk (highest first). Coordinator contacts donors manually.
        </p>
      )}
      {donors.map((d) => (
        <article
          key={d.user_id}
          className={`group rounded-xl border bg-surface p-4 transition-shadow hover:shadow-card ${
            d.risk_label === 'HIGH'
              ? 'border-danger/25 border-l-4 border-l-danger'
              : 'border-outline-variant/40'
          }`}
        >
          <div className="flex gap-3 items-start">
            <div className="w-10 h-10 rounded-full bg-navy text-white flex items-center justify-center text-sm font-mono font-bold shrink-0">
              {d.rank}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="font-mono text-sm font-bold text-text-heading">
                  {formatDonorId(d.user_id)}
                </span>
                <RiskPill label={d.risk_label} score={d.risk_score} variant="registry" />
                <EligibilityBadge status={d.eligibility_status} variant="registry" />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-text-body mb-2">
                <span className="inline-flex items-center gap-1 font-display font-bold text-primary-container">
                  <Droplet className="w-3.5 h-3.5" strokeWidth={2} />
                  {d.blood_group}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-on-surface-variant" strokeWidth={2} />
                  {d.role || 'Donor'}
                </span>
                {requestMeta?.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-on-surface-variant" strokeWidth={2} />
                    {requestMeta.city}
                  </span>
                )}
              </div>

              <p className="text-xs text-text-body leading-relaxed line-clamp-2">
                {d.ranking_reason}
              </p>
              {d.inactive_trigger_comment && (
                <p className="text-xs text-danger mt-1.5 italic line-clamp-1">
                  {d.inactive_trigger_comment}
                </p>
              )}
            </div>

            <div className="shrink-0 self-center flex flex-col gap-1.5">
              {onViewImpact && (
                <button
                  type="button"
                  onClick={() => onViewImpact(d)}
                  className="px-3 py-2 rounded-lg border border-primary-container/40 text-primary-container text-[11px] font-display font-bold tracking-wide hover:bg-primary-fixed/30 transition-colors uppercase"
                >
                  View Impact
                </button>
              )}
              {onSendSms && (
                <button
                  type="button"
                  onClick={() => onSendSms(d, requestMeta)}
                  className="px-3 py-2 rounded-lg bg-primary-container text-white text-[11px] font-display font-bold tracking-wide hover:bg-primary transition-colors uppercase"
                >
                  Send MSG
                </button>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
