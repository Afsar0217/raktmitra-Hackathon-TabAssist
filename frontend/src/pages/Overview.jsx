import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, HeartPulse, Droplets, Bot, ArrowRight } from 'lucide-react';
import Header from '../components/Header';
import StatCard from '../components/StatCard';
import BloodTypeChart from '../components/BloodTypeChart';
import RiskChart from '../components/RiskChart';
import ChartErrorBoundary from '../components/ChartErrorBoundary';
import { getCachedOverview, getOverview } from '../services/api';
import { formatCount } from '../utils/format';

const EMPTY_STATS = {
  totalDonors: 0,
  highRiskCount: 0,
  activeDonors: 0,
  inactiveDonors: 0,
  eligibleCount: 0,
  bridgeDonors: 0,
};

function modelNote(stats) {
  if (!stats) return null;
  if (stats.lastScoredAt) {
    const d = new Date(stats.lastScoredAt);
    if (!Number.isNaN(d.getTime())) {
      return `Donor risk scores last updated ${d.toLocaleDateString()}`;
    }
  }
  return null;
}

const quickActions = [
  { to: '/dashboard/patients', label: 'Patient Timeline', icon: HeartPulse, desc: 'Transfusion countdown & bridge health' },
  { to: '/dashboard/donors', label: 'Donor Registry', icon: Users, desc: 'Filter & onboard donors' },
  { to: '/dashboard/requests', label: 'Blood Requests', icon: Droplets, desc: 'Post urgent needs' },
  { to: '/dashboard/agent', label: 'AI Agent', icon: Bot, desc: 'Ask questions in plain language' },
];

function OverviewSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="h-20 rounded-xl bg-surface-container" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-surface-container" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-72 rounded-xl bg-surface-container" />
        <div className="h-72 rounded-xl bg-surface-container" />
      </div>
    </div>
  );
}

export default function Overview() {
  const cached = getCachedOverview();
  const [stats, setStats] = useState(cached?.stats ?? null);
  const [bloodGroups, setBloodGroups] = useState(cached?.bloodGroups ?? []);
  const [riskDist, setRiskDist] = useState(cached?.riskDistribution ?? []);
  const [bridgeSummary, setBridgeSummary] = useState(cached?.bridgeSummary ?? null);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    load({ background: Boolean(cached) });
  }, []);

  async function load({ background = false } = {}) {
    if (!background && !stats) setLoading(true);
    if (background) setRefreshing(true);
    setError(null);
    try {
      const overview = await getOverview();
      setStats(overview?.stats ?? EMPTY_STATS);
      setBloodGroups(Array.isArray(overview?.bloodGroups) ? overview.bloodGroups : []);
      setRiskDist(Array.isArray(overview?.riskDistribution) ? overview.riskDistribution : []);
      setBridgeSummary(overview?.bridgeSummary ?? null);
    } catch (err) {
      if (!stats) {
        setStats(EMPTY_STATS);
        setBloodGroups([]);
        setRiskDist([]);
        setBridgeSummary(null);
        setError(
          err?.response?.data?.error || err?.message || 'Failed to load dashboard data.',
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  if (loading && !stats) {
    return (
      <div>
        <Header badge="Coordinator" title="Overview" subtitle="Loading dashboard…" />
        <OverviewSkeleton />
      </div>
    );
  }

  const safeStats = { ...EMPTY_STATS, ...stats };
  const note = modelNote(safeStats);

  return (
    <div>
      <Header
        badge="Coordinator"
        title="Overview"
        subtitle={`${formatCount(safeStats.totalDonors)} donors on file · ${formatCount(safeStats.highRiskCount)} flagged high risk`}
      />
      {refreshing && (
        <p className="text-xs font-mono text-text-body -mt-2 mb-4">Refreshing dashboard…</p>
      )}
      {error && (
        <div className="mb-6 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-text-body">
          {error} Charts may be empty until the API is reachable.
        </div>
      )}
      {note && (
        <p className="text-xs font-mono text-mono-infra -mt-4 mb-8 opacity-70">{note}</p>
      )}

      {bridgeSummary && (
        <Link
          to="/dashboard/patients"
          className="mb-6 block card-surface p-4 border-l-4 border-l-warning hover:shadow-overlay transition-shadow"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-warning" />
              <span className="text-label-caps text-on-surface-variant">Blood Bridge alert</span>
            </div>
            <span className="text-xs font-mono text-text-body">
              {formatCount(bridgeSummary.broken_bridge_pairs)} broken pairs ·{' '}
              {formatCount(bridgeSummary.critical_count)} critical
            </span>
          </div>
          <p className="text-sm text-text-body mt-2">
            <strong className="text-text-heading">{formatCount(bridgeSummary.total_patients)}</strong>{' '}
            Thalassemia patients tracked —{' '}
            <strong className="text-danger">{formatCount(bridgeSummary.overdue_transfusions)}</strong>{' '}
            overdue transfusions need coordinator action.
          </p>
        </Link>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total donors"
          value={formatCount(safeStats.totalDonors)}
          sub="With known blood group"
          iconKey="donors"
          accent="navy"
        />
        <StatCard
          label="High risk"
          value={formatCount(safeStats.highRiskCount)}
          sub="Likely to stop donating"
          iconKey="risk"
          accent="red"
        />
        <StatCard
          label="Active donors"
          value={formatCount(safeStats.activeDonors)}
          sub={`${formatCount(safeStats.inactiveDonors)} inactive (labeled)`}
          iconKey="active"
          accent="green"
        />
        <StatCard
          label="Eligible now"
          value={formatCount(safeStats.eligibleCount)}
          sub={`${formatCount(safeStats.bridgeDonors)} bridge donors`}
          iconKey="eligible"
          accent="crimson"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <div className="lg:col-span-2 card-surface p-5">
          <h2 className="text-label-caps text-on-surface-variant mb-3">Donors by blood group</h2>
          <p className="text-xs text-text-body mb-4">
            Standard blood groups shown individually; rare types grouped in Other (hover for breakdown).
          </p>
          <ChartErrorBoundary fallback="Blood group chart unavailable — counts in the stat cards above are current.">
            <BloodTypeChart data={bloodGroups} />
          </ChartErrorBoundary>
        </div>
        <div className="card-surface p-5">
          <h2 className="text-label-caps text-on-surface-variant mb-3">Risk distribution</h2>
          <p className="text-xs text-text-body mb-2">How donors are distributed by dropout risk level.</p>
          <ChartErrorBoundary fallback="Risk chart unavailable — counts in the stat cards above are current.">
            <RiskChart data={riskDist} />
          </ChartErrorBoundary>
        </div>
      </div>

      <div>
        <h2 className="text-label-caps text-on-surface-variant mb-4">Quick actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {quickActions.map((a) => (
            <Link
              key={a.to}
              to={a.to}
              className="card-surface p-5 flex items-center gap-4 hover:shadow-overlay transition-shadow group"
            >
              <div className="w-10 h-10 rounded-lg bg-primary-fixed flex items-center justify-center shrink-0">
                <a.icon className="w-5 h-5 text-primary-container" strokeWidth={2} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-text-heading text-sm">{a.label}</p>
                <p className="text-xs text-text-body mt-0.5">{a.desc}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-outline shrink-0 group-hover:text-primary-container transition-colors" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
