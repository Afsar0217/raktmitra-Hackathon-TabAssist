import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import PatientsPageHero from '../components/PatientsPageHero';
import PairHealthBadge, {
  CoordinationStatusBadge,
  UrgencyBadge,
} from '../components/PairHealthBadge';
import RiskPill from '../components/RiskPill';
import { getCachedPatients, getPatients } from '../services/api';

const FILTERS = [
  { id: 'all', label: 'All patients' },
  { id: 'critical', label: 'Critical' },
  { id: 'at_risk', label: 'At-risk pairs' },
  { id: 'overdue', label: 'Overdue' },
];

const SORT_OPTIONS = [
  { id: 'urgency', label: 'Urgency (soonest first)' },
  { id: 'health', label: 'Pair health (lowest first)' },
  { id: 'patient', label: 'Patient ID' },
];

function backupUrgencyDate(patient) {
  const days = patient.days_until_transfusion;
  const d = new Date();
  if (days != null && days > 0) {
    d.setDate(d.getDate() + Math.min(days, 3));
  } else {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString().split('T')[0];
}

export default function Patients() {
  const navigate = useNavigate();
  const [data, setData] = useState(() => getCachedPatients(30));
  const [loading, setLoading] = useState(() => !getCachedPatients(30));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('urgency');
  const [query, setQuery] = useState('');

  useEffect(() => {
    load({ background: Boolean(data) });
  }, []);

  async function load({ background = false } = {}) {
    if (!background && !data) setLoading(true);
    if (background) setRefreshing(true);
    setError(null);
    try {
      const result = await getPatients(30);
      setData(result);
    } catch (err) {
      if (!data) {
        setError(err?.response?.data?.error || err?.message || 'Failed to load patients.');
        setData(null);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  const patients = useMemo(() => {
    let rows = [...(data?.patients || [])];

    if (filter === 'critical') {
      rows = rows.filter((p) => p.coordination_status?.level === 'CRITICAL');
    } else if (filter === 'at_risk') {
      rows = rows.filter((p) => ['broken', 'at_risk'].includes(p.pair_health?.tier));
    } else if (filter === 'overdue') {
      rows = rows.filter((p) => p.urgency === 'overdue');
    }

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      rows = rows.filter(
        (p) =>
          p.patient_id?.toLowerCase().includes(q) ||
          p.blood_group?.toLowerCase().includes(q) ||
          p.coordination_status?.level?.toLowerCase().includes(q),
      );
    }

    rows.sort((a, b) => {
      if (sort === 'health') {
        return (a.pair_health?.score ?? 0) - (b.pair_health?.score ?? 0);
      }
      if (sort === 'patient') {
        return (a.patient_id || '').localeCompare(b.patient_id || '');
      }
      const da = a.days_until_transfusion ?? 9999;
      const db = b.days_until_transfusion ?? 9999;
      if (da !== db) return da - db;
      return (a.pair_health?.score ?? 0) - (b.pair_health?.score ?? 0);
    });

    return rows;
  }, [data, filter, sort, query]);

  function handleFindBackup(patient) {
    navigate('/dashboard/requests', {
      state: {
        backupFor: {
          patient_id: patient.patient_id,
          blood_group: patient.blood_group,
          days_until_transfusion: patient.days_until_transfusion,
        },
        prefill: {
          blood_type: patient.blood_group,
          units: patient.quantity_required || 1,
          priority: patient.coordination_status?.level === 'CRITICAL' ? 'emergency' : 'urgent',
          urgency_date: backupUrgencyDate(patient),
          city: 'Hyderabad',
        },
      },
    });
  }

  const summary = data?.summary;

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-48 rounded-2xl bg-surface-container" />
        <div className="card-surface h-96 bg-surface-low" />
      </div>
    );
  }

  return (
    <div>
      {refreshing && (
        <p className="mb-3 text-xs font-mono text-text-body">Refreshing patient data…</p>
      )}
      {error && (
        <div className="mb-6 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-text-body">
          {error}
          <button type="button" onClick={() => load()} className="ml-3 underline text-primary-container">
            Retry
          </button>
        </div>
      )}

      <PatientsPageHero
        summary={summary}
        filter={filter}
        onFilterChange={setFilter}
        sort={sort}
        onSortChange={setSort}
        query={query}
        onQueryChange={setQuery}
        filters={FILTERS}
        sortOptions={SORT_OPTIONS}
      />

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[900px]">
            <thead>
              <tr className="bg-surface-container text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/40">
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Blood</th>
                <th className="py-3 px-4">Transfusion</th>
                <th className="py-3 px-4">Pair health</th>
                <th className="py-3 px-4">Bridge donor (weakest)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-text-body">
                    No patients match this filter.
                  </td>
                </tr>
              ) : (
                patients.map((p) => {
                  const worst = p.pair_health?.worst_bridge_donor;
                  const bridgeCount = p.pair_health?.bridge_donor_count ?? 0;
                  return (
                    <tr
                      key={p.user_id}
                      className="border-b border-outline-variant/20 hover:bg-surface-low/60 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-xs font-bold text-text-heading">
                          {p.patient_id}
                        </span>
                        {bridgeCount > 1 && (
                          <p className="text-[10px] font-mono text-text-body mt-0.5">
                            {bridgeCount} bridge donors
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-display text-xs font-bold text-primary-container">
                          {p.blood_group || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <UrgencyBadge urgency={p.urgency} display={p.urgency_display} />
                        {p.expected_next_transfusion_date && (
                          <p className="text-[10px] font-mono text-text-body mt-0.5">
                            {p.expected_next_transfusion_date}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <PairHealthBadge
                          score={p.pair_health?.score}
                          tier={p.pair_health?.tier}
                          tierLabel={p.pair_health?.tier_label}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        {worst ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-text-heading">
                                {worst.display_id}
                              </span>
                              <RiskPill
                                label={worst.risk_label}
                                score={worst.risk_score}
                                variant="agent"
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-warning font-mono">No bridge donor</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <CoordinationStatusBadge level={p.coordination_status?.level} />
                        <p className="text-[10px] text-text-body mt-1 max-w-[140px] leading-snug">
                          {p.coordination_status?.action}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleFindBackup(p)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-container text-white text-[10px] font-display font-bold uppercase hover:bg-primary transition-colors"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          Find Backup
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
