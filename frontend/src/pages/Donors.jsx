import { useEffect, useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import DonorTable from '../components/DonorTable';
import SmsOutreachModal from '../components/SmsOutreachModal';
import ImpactPassportModal from '../components/ImpactPassportModal';
import AddDonorModal from '../components/AddDonorModal';
import { getDonors } from '../services/api';

const BLOOD_GROUPS = [
  { value: 'All', label: 'Blood Group' },
  { value: 'O Positive', label: 'O Positive' },
  { value: 'A Positive', label: 'A Positive' },
  { value: 'B Positive', label: 'B Positive' },
  { value: 'AB Positive', label: 'AB Positive' },
  { value: 'O Negative', label: 'O Negative' },
  { value: 'A Negative', label: 'A Negative' },
];

const RISK_OPTIONS = [
  { value: 'All', label: 'Risk' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

const ELIGIBILITY_OPTIONS = [
  { value: 'All', label: 'Eligibility' },
  { value: 'eligible', label: 'Eligible' },
  { value: 'not eligible', label: 'Not eligible' },
];

const STATUS_OPTIONS = [
  { value: 'All', label: 'Status' },
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
];

function FilterSelect({ value, onChange, options, active }) {
  const display =
    value === 'All'
      ? options[0].label
      : options.find((o) => o.value === value)?.label || options[0].label;

  return (
    <div className="relative min-w-[130px]">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`donor-filter-select w-full appearance-none bg-surface border rounded-full pl-4 pr-9 py-2.5 text-sm font-medium text-text-heading cursor-pointer transition-colors ${
          active && value !== 'All'
            ? 'border-primary-container ring-1 ring-primary-container/20'
            : 'border-outline-variant/60 hover:border-outline'
        }`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.value === 'All' ? o.label : `${options[0].label}: ${o.label}`}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant pointer-events-none" />
      <span className="sr-only">{display}</span>
    </div>
  );
}

export default function Donors() {
  const [donors, setDonors] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const PAGE_SIZE = 50;
  const [bloodGroup, setBloodGroup] = useState('All');
  const [riskLabel, setRiskLabel] = useState('All');
  const [eligibility, setEligibility] = useState('All');
  const [activeStatus, setActiveStatus] = useState('All');
  const [smsDonor, setSmsDonor] = useState(null);
  const [impactDonor, setImpactDonor] = useState(null);
  const [impactSmsMessage, setImpactSmsMessage] = useState('');
  const [showAddDonor, setShowAddDonor] = useState(false);

  useEffect(() => {
    setPage(0);
  }, [bloodGroup, riskLabel, eligibility, activeStatus]);

  useEffect(() => {
    load();
  }, [bloodGroup, riskLabel, eligibility, activeStatus, page]);

  async function load() {
    setLoading(true);
    const params = { limit: PAGE_SIZE, offset: page * PAGE_SIZE };
    if (bloodGroup !== 'All') params.blood_group = bloodGroup;
    if (riskLabel !== 'All') params.risk_label = riskLabel;
    if (eligibility !== 'All') params.eligibility_status = eligibility;
    if (activeStatus !== 'All') params.active_status = activeStatus;
    try {
      const { donors: list, total: count } = await getDonors(params);
      setDonors(list);
      setTotal(count);
    } finally {
      setLoading(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const rangeEnd = Math.min((page + 1) * PAGE_SIZE, total);

  return (
    <div className="donor-registry-page">
      {/* Page header */}
      <header className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-headline-lg text-text-heading">Donor Registry</h1>
          <p className="text-sm text-text-body mt-2 max-w-xl">
            Manage and track blood donor availability and risk profiles.
          </p>
        </div>
        <button type="button" onClick={() => setShowAddDonor(true)} className="btn-urgent shrink-0">
          <Plus className="w-4 h-4" />
          Add new donor
        </button>
      </header>

      {/* Filter bar */}
      <div className="card-surface px-4 py-3 mb-4 flex flex-wrap items-center gap-3">
        <FilterSelect
          value={bloodGroup}
          onChange={setBloodGroup}
          options={BLOOD_GROUPS}
          active
        />
        <FilterSelect value={riskLabel} onChange={setRiskLabel} options={RISK_OPTIONS} active />
        <FilterSelect
          value={eligibility}
          onChange={setEligibility}
          options={ELIGIBILITY_OPTIONS}
          active
        />
        <FilterSelect
          value={activeStatus}
          onChange={setActiveStatus}
          options={STATUS_OPTIONS}
          active
        />
        <span className="text-sm font-mono font-semibold text-text-heading ml-auto">
          {loading ? '…' : `${total.toLocaleString()} total`}
        </span>
      </div>

      {/* Table — edge-to-edge inside card */}
      <div className="card-surface overflow-hidden p-0">
        {loading ? (
          <div className="py-16 text-center text-text-body text-sm font-mono">Loading donors…</div>
        ) : (
          <DonorTable
            donors={donors}
            variant="registry"
            onViewImpact={(d) => setImpactDonor(d)}
            onSendSms={(d) => setSmsDonor(d)}
          />
        )}

        {!loading && total > 0 && (
          <div className="flex items-center justify-between px-4 py-4 border-t border-outline-variant/30 bg-surface">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
              className="text-sm font-medium text-text-body disabled:opacity-35 hover:text-primary-container transition-colors"
            >
              &lt; Previous
            </button>
            <span className="text-sm font-mono text-text-body">
              {rangeStart}-{rangeEnd} of {total.toLocaleString()}
            </span>
            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              className="text-sm font-medium text-text-heading hover:text-primary-container transition-colors disabled:opacity-35"
            >
              Next &gt;
            </button>
          </div>
        )}
      </div>

      {impactDonor && (
        <ImpactPassportModal
          donor={impactDonor}
          onClose={() => setImpactDonor(null)}
          onSendImpactSms={(d, impact) => {
            setImpactDonor(null);
            setImpactSmsMessage(impact.sms_snippet || '');
            setSmsDonor(d);
          }}
        />
      )}

      {smsDonor && (
        <SmsOutreachModal
          donor={smsDonor}
          context="retention"
          initialMessage={impactSmsMessage || undefined}
          onClose={() => {
            setSmsDonor(null);
            setImpactSmsMessage('');
          }}
        />
      )}

      {showAddDonor && (
        <AddDonorModal
          onClose={() => setShowAddDonor(false)}
          onAdded={() => {
            setPage(0);
            load();
          }}
        />
      )}
    </div>
  );
}
