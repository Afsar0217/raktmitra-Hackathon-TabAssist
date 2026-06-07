import { useEffect, useState } from 'react';
import { Award, Heart, Loader2, MessageCircle, Sparkles, Users } from 'lucide-react';
import { formatDonorId } from '../data/mockData';
import { getDonorImpact } from '../services/api';

const TIER_STYLES = {
  GLADIATOR: 'from-amber-500/20 to-warning/10 border-warning/40 text-warning',
  CHAMPION: 'from-primary-fixed/30 to-primary-container/10 border-primary-container/30 text-primary-container',
  HERO: 'from-success/15 to-success/5 border-success/30 text-success',
  RISING_STAR: 'from-surface-container-high to-surface-low border-outline-variant/50 text-text-heading',
  NEW: 'from-surface-low to-surface border-outline-variant/40 text-text-body',
};

export default function ImpactPassportModal({ donor, onClose, onSendImpactSms }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [impact, setImpact] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await getDonorImpact(donor.user_id);
        if (!cancelled) setImpact(data);
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.error || err?.message || 'Failed to generate impact story');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [donor.user_id]);

  const tierCode = impact?.tier?.code || 'NEW';
  const tierStyle = TIER_STYLES[tierCode] || TIER_STYLES.NEW;
  const range = impact?.facts?.patients_supported_range;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/50 backdrop-blur-sm">
      <div className="bg-surface rounded-xl border border-outline-variant/50 shadow-overlay w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="p-5 border-b border-outline-variant/40">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-label-caps text-on-surface-variant flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Impact Passport
              </p>
              <h3 className="font-display font-bold text-text-heading mt-1">
                Donor {formatDonorId(donor.user_id)}
              </h3>
              <p className="text-xs font-mono text-text-body mt-0.5">
                {donor.blood_group} · {donor.role || 'Donor'} · {donor.donations_till_date ?? 0} donations
              </p>
            </div>
            {impact?.tier && (
              <span
                className={`shrink-0 px-3 py-1.5 rounded-full text-[10px] font-display font-bold uppercase tracking-wider border bg-gradient-to-r ${tierStyle}`}
              >
                {impact.tier.label}
              </span>
            )}
          </div>
        </div>

        <div className="p-5 space-y-4">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-text-body">
              <Loader2 className="w-8 h-8 animate-spin text-primary-container" />
              <p className="text-sm">Composing personalized impact story…</p>
            </div>
          )}

          {error && (
            <p className="text-sm text-danger rounded-lg border border-danger/30 bg-error-container/20 px-4 py-3">
              {error}
            </p>
          )}

          {impact && !loading && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-outline-variant/40 bg-surface-low p-3 text-center">
                  <Award className="w-4 h-4 mx-auto text-warning mb-1" />
                  <p className="font-mono font-bold text-lg text-text-heading">
                    {impact.facts?.donations_till_date ?? 0}
                  </p>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-wide">Donations</p>
                </div>
                <div className="rounded-lg border border-outline-variant/40 bg-surface-low p-3 text-center">
                  <Users className="w-4 h-4 mx-auto text-primary-container mb-1" />
                  <p className="font-mono font-bold text-lg text-text-heading">
                    {range ? `${range[0]}–${range[1]}` : '—'}
                  </p>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-wide">Patients helped</p>
                </div>
                <div className="rounded-lg border border-outline-variant/40 bg-surface-low p-3 text-center">
                  <Heart className="w-4 h-4 mx-auto text-danger mb-1" />
                  <p className="font-mono font-bold text-sm text-text-heading leading-tight">
                    {(impact.facts?.bridge_pairs?.length ?? 0) > 0 ? 'Bridge' : 'Registry'}
                  </p>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-wide">Pairing</p>
                </div>
              </div>

              <div className="rounded-xl border border-primary-container/20 bg-primary-fixed/10 p-4">
                <p className="text-label-caps text-primary-container text-[10px] mb-2">Personalized story</p>
                <p className="text-sm text-text-heading leading-relaxed whitespace-pre-wrap">{impact.story}</p>
              </div>

              {impact.facts?.bridge_pairs?.length > 0 && (
                <div className="rounded-lg border border-outline-variant/30 bg-surface-low px-4 py-3 text-xs text-text-body space-y-1">
                  <p className="font-display font-bold text-text-heading">Bridge timeline</p>
                  {impact.facts.bridge_pairs.map((bp) => (
                    <p key={bp.patient_id}>
                      Patient <span className="font-mono font-semibold">{bp.patient_id}</span> — transfusion{' '}
                      <span className="font-mono">{bp.urgency_display}</span>
                      {bp.is_sole_eligible_same_blood && (
                        <span className="text-danger font-semibold"> · sole eligible {bp.blood_group} bridge donor</span>
                      )}
                    </p>
                  ))}
                </div>
              )}

              <div className="rounded-lg border border-dashed border-outline-variant/50 px-4 py-3">
                <p className="text-label-caps text-on-surface-variant text-[10px] mb-1">SMS outreach snippet</p>
                <p className="text-xs font-mono text-text-body leading-relaxed">{impact.sms_snippet}</p>
              </div>

              <p className="text-[10px] text-mono-infra opacity-70">{impact.source}</p>
            </>
          )}
        </div>

        <div className="p-5 border-t border-outline-variant/40 flex flex-wrap gap-2 justify-end">
          <button type="button" onClick={onClose} className="btn-outline text-sm py-2">
            Close
          </button>
          {impact?.sms_snippet && onSendImpactSms && (
            <button
              type="button"
              onClick={() => onSendImpactSms(donor, impact)}
              className="btn-urgent text-sm inline-flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              Send as outreach SMS
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
