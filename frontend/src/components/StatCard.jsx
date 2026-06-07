import { Users, AlertTriangle, CheckCircle, Droplet } from 'lucide-react';

const icons = {
  donors: Users,
  risk: AlertTriangle,
  active: CheckCircle,
  eligible: Droplet,
};

const accents = {
  navy: 'bg-surface-container text-navy',
  red: 'bg-error-container text-danger',
  green: 'bg-green-50 text-success',
  crimson: 'bg-primary-fixed text-primary-container',
};

export default function StatCard({ label, value, sub, iconKey = 'donors', accent = 'navy' }) {
  const Icon = icons[iconKey] || Users;
  const accentCls = accents[accent] || accents.navy;

  return (
    <div className="card-surface p-5 hover:shadow-overlay transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-label-caps text-on-surface-variant mb-2">{label}</p>
          <p className="font-display font-bold text-3xl text-text-heading tracking-tight">{value}</p>
          {sub && <p className="text-xs text-text-body mt-2">{sub}</p>}
        </div>
        <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${accentCls}`}>
          <Icon className="w-5 h-5" strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}
