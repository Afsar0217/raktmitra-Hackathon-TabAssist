import {
  HeartPulse,
  Users,
  AlertTriangle,
  Unlink,
  Clock,
  Search,
  ArrowUpDown,
  Activity,
} from 'lucide-react';
import { formatCount } from '../utils/format';

const HEALTH_TIERS = [
  {
    label: 'Healthy',
    range: '70–100',
    desc: 'Bridge pair is reliable',
    color: 'bg-success',
    text: 'text-success',
    bg: 'bg-green-50 border-success/25',
  },
  {
    label: 'At risk',
    range: '40–69',
    desc: 'Monitor and plan outreach',
    color: 'bg-warning',
    text: 'text-warning',
    bg: 'bg-warning/10 border-warning/30',
  },
  {
    label: 'Broken',
    range: 'Below 40',
    desc: 'Backup donor may be needed',
    color: 'bg-danger',
    text: 'text-danger',
    bg: 'bg-error-container/30 border-danger/25',
  },
];

function MetricTile({ icon: Icon, label, value, tone = 'neutral', sub }) {
  const tones = {
    neutral: {
      wrap: 'bg-surface border-outline-variant/30',
      icon: 'bg-surface-container text-navy',
      value: 'text-text-heading',
      label: 'text-on-surface-variant',
    },
    critical: {
      wrap: 'bg-error-container/20 border-danger/20',
      icon: 'bg-danger/10 text-danger',
      value: 'text-danger',
      label: 'text-danger/80',
    },
    warning: {
      wrap: 'bg-warning/8 border-warning/25',
      icon: 'bg-warning/15 text-warning',
      value: 'text-warning',
      label: 'text-warning',
    },
  };
  const t = tones[tone] || tones.neutral;

  return (
    <div className={`rounded-xl border p-4 ${t.wrap}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[10px] font-display font-bold uppercase tracking-wider ${t.label}`}>
            {label}
          </p>
          <p className={`font-display font-bold text-3xl tracking-tight mt-1 ${t.value}`}>
            {formatCount(value)}
          </p>
          {sub && <p className="text-[11px] text-text-body mt-1">{sub}</p>}
        </div>
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${t.icon}`}
        >
          <Icon className="w-5 h-5" strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}

export default function PatientsPageHero({
  summary,
  filter,
  onFilterChange,
  sort,
  onSortChange,
  query,
  onQueryChange,
  filters,
  sortOptions,
}) {
  const needsAction =
    (summary?.critical_count ?? 0) + (summary?.overdue_transfusions ?? 0);

  return (
    <section className="mb-8 space-y-4">
      {/* Hero panel */}
      <div className="card-surface overflow-hidden border border-outline-variant/25 shadow-card">
        <div className="relative bg-gradient-to-br from-navy/[0.04] via-surface to-primary-fixed/30 px-6 py-6 lg:px-8 lg:py-7">
          <div className="absolute top-0 right-0 w-48 h-48 rounded-full bg-primary-container/5 blur-3xl pointer-events-none" />

          <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="flex gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-primary-container flex items-center justify-center shrink-0 shadow-sm">
                <HeartPulse className="w-6 h-6 text-white" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="text-label-caps text-primary-container mb-1">Blood Bridge</p>
                <h1 className="text-headline-md text-text-heading">Patient Transfusion Timeline</h1>
                <p className="text-sm text-text-body mt-2 max-w-xl leading-relaxed">
                  See who needs blood soon, whether their bridge donor is ready, and act before a
                  crisis.
                </p>
              </div>
            </div>

            {summary && needsAction > 0 && (
              <div className="shrink-0 rounded-xl border border-danger/25 bg-error-container/25 px-4 py-3 lg:max-w-xs">
                <div className="flex items-center gap-2 text-danger mb-1">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-display font-bold uppercase tracking-wide">
                    Needs attention
                  </span>
                </div>
                <p className="text-sm text-text-body leading-snug">
                  <strong className="text-text-heading">{formatCount(needsAction)}</strong> patients
                  are critical or overdue — review and use Find Backup where needed.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Metrics */}
        {summary && (
          <div className="px-6 py-5 lg:px-8 border-t border-outline-variant/25 bg-surface-low/40">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <MetricTile
                icon={Users}
                label="Patients"
                value={summary.total_patients}
                sub="On bridge care program"
              />
              <MetricTile
                icon={AlertTriangle}
                label="Critical"
                value={summary.critical_count}
                tone="critical"
                sub="Backup may be needed"
              />
              <MetricTile
                icon={Unlink}
                label="Broken pairs"
                value={summary.broken_bridge_pairs}
                tone="warning"
                sub="Unreliable bridge link"
              />
              <MetricTile
                icon={Clock}
                label="Overdue"
                value={summary.overdue_transfusions}
                sub="Past transfusion date"
              />
            </div>
          </div>
        )}

        {/* Pair health guide — visual, not a text wall */}
        <div className="px-6 py-5 lg:px-8 border-t border-outline-variant/20">
          <div className="flex flex-col lg:flex-row lg:items-center gap-5">
            <div className="flex items-center gap-2 shrink-0">
              <Activity className="w-4 h-4 text-navy" />
              <h2 className="font-display font-bold text-sm text-text-heading">
                Bridge pair health
              </h2>
            </div>
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
              {HEALTH_TIERS.map((tier) => (
                <div
                  key={tier.label}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${tier.bg}`}
                >
                  <span className={`w-2 h-8 rounded-full shrink-0 ${tier.color}`} />
                  <div className="min-w-0">
                    <p className={`text-xs font-display font-bold ${tier.text}`}>{tier.label}</p>
                    <p className="text-[10px] text-text-body">{tier.range} · {tier.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-text-body lg:max-w-[200px] lg:text-right leading-snug shrink-0">
              Scores reflect the weakest linked bridge donor. Use{' '}
              <strong className="text-text-heading">Find Backup</strong> in the table below.
            </p>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="card-surface px-4 py-3 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-outline pointer-events-none" />
          <input
            type="search"
            placeholder="Search by patient ID or blood group…"
            className="input-field pl-9 text-sm w-full"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            aria-label="Search patients"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-display font-bold border transition-all ${
                filter === f.id
                  ? 'bg-primary-container text-white border-primary-container shadow-sm'
                  : 'bg-surface text-text-body border-outline-variant/45 hover:border-primary-container/35 hover:text-text-heading'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 lg:ml-auto shrink-0">
          <ArrowUpDown className="w-3.5 h-3.5 text-outline" aria-hidden />
          <label className="sr-only" htmlFor="patient-sort">
            Sort patients
          </label>
          <select
            id="patient-sort"
            className="input-field text-xs py-2 min-w-[180px]"
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
          >
            {sortOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
