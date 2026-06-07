import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Droplets, RefreshCw } from 'lucide-react';
import Header from '../components/Header';
import PrioritizedDonorList from '../components/PrioritizedDonorList';
import RequestSummaryCard from '../components/RequestSummaryCard';
import SmsOutreachModal from '../components/SmsOutreachModal';
import ImpactPassportModal from '../components/ImpactPassportModal';
import { getRequests, createRequest, getRequestDonors } from '../services/api';
import { useToast } from '../context/ToastContext';

const BLOOD_TYPES = [
  'O Positive',
  'A Positive',
  'B Positive',
  'AB Positive',
  'O Negative',
  'A Negative',
  'B Negative',
  'AB Negative',
];

const PRIORITIES = [
  { value: 'emergency', label: 'Emergency (within 24 hours)' },
  { value: 'urgent', label: 'Urgent (within 3 days)' },
  { value: 'standard', label: 'Standard (planned)' },
];

const CITIES = ['Hyderabad', 'Secunderabad', 'Bangalore', 'Mumbai', 'Delhi', 'Chennai', 'Pune', 'Other'];

const defaultForm = () => {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return {
    blood_type: 'O Positive',
    units: 1,
    urgency_date: d.toISOString().split('T')[0],
    priority: 'urgent',
    city: 'Hyderabad',
  };
};

export default function Requests() {
  const location = useLocation();
  const { showToast } = useToast();
  const [requests, setRequests] = useState([]);
  const [matched, setMatched] = useState([]);
  const [activeRequest, setActiveRequest] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [smsDonor, setSmsDonor] = useState(null);
  const [smsRequestMeta, setSmsRequestMeta] = useState(null);
  const [impactDonor, setImpactDonor] = useState(null);
  const [impactSmsMessage, setImpactSmsMessage] = useState('');
  const [form, setForm] = useState(defaultForm);
  const [backupContext, setBackupContext] = useState(null);
  const leftColRef = useRef(null);
  const [rightPanelHeight, setRightPanelHeight] = useState(null);

  useEffect(() => {
    loadRequests();
  }, []);

  useEffect(() => {
    const prefill = location.state?.prefill;
    const backupFor = location.state?.backupFor;
    if (prefill) {
      setForm((f) => ({ ...f, ...prefill }));
      if (backupFor) {
        setBackupContext(backupFor);
        showToast(
          `Backup request pre-filled for ${backupFor.patient_id} (${backupFor.blood_group})`,
          'success',
        );
      }
      window.history.replaceState({}, document.title);
    }
  }, [location.state, showToast]);

  useEffect(() => {
    const leftEl = leftColRef.current;
    if (!leftEl) return;

    const syncHeight = () => {
      if (window.innerWidth < 1280) {
        setRightPanelHeight(null);
        return;
      }
      setRightPanelHeight(leftEl.offsetHeight);
    };

    const observer = new ResizeObserver(syncHeight);
    observer.observe(leftEl);
    window.addEventListener('resize', syncHeight);
    syncHeight();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncHeight);
    };
  }, [requests.length, matched.length, activeRequest]);

  async function loadRequests() {
    const { requests: list } = await getRequests();
    setRequests(list);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await createRequest(form);
      setActiveRequest(result.request);
      setMatched(result.matched_donors || []);
      await loadRequests();
      const count = result.matched_donors?.length || 0;
      showToast(
        `Blood request created · ${count} prioritized donor${count === 1 ? '' : 's'} matched`,
        'success',
      );
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to create request';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function updateField(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function refreshMatches() {
    if (!activeRequest?.request_id) return;
    setSubmitting(true);
    try {
      const { matched_donors } = await getRequestDonors(activeRequest.request_id);
      setMatched(matched_donors || []);
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to refresh matches';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <Header
        badge="Emergency"
        title="Blood Requests"
        subtitle="Post a patient need — see the best-matched eligible donors, ranked by retention risk"
      />

      {backupContext && (
        <div className="mb-6 rounded-lg border border-danger/35 bg-error-container/20 px-4 py-3 text-sm text-text-body">
          <strong className="text-danger">Backup donor search</strong> for patient{' '}
          <span className="font-mono font-bold">{backupContext.patient_id}</span> ({backupContext.blood_group}
          ). Submit to match eligible donors ranked by churn risk.
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 xl:items-start">
        {/* Left: form + recent — sets row height for right panel */}
        <div
          ref={leftColRef}
          className="card-surface p-6 border-l-4 border-l-primary-container h-fit"
        >
          <div className="flex items-center gap-2 mb-1">
            <Droplets className="w-4 h-4 text-primary-container" strokeWidth={2} />
            <h2 className="text-label-caps text-on-surface-variant">New blood request</h2>
          </div>
          <p className="text-xs text-text-body mb-5">
            Units = number of blood bags needed (usually 1 donor provides 1 unit).
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono font-semibold text-on-surface-variant mb-1.5">
                  Blood type required *
                </label>
                <select
                  className="input-field"
                  value={form.blood_type}
                  onChange={(e) => updateField('blood_type', e.target.value)}
                  required
                >
                  {BLOOD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-mono font-semibold text-on-surface-variant mb-1.5">
                  Units needed * <span className="font-normal font-sans">(blood bags)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  required
                  className="input-field font-mono"
                  value={form.units}
                  onChange={(e) => updateField('units', Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono font-semibold text-on-surface-variant mb-1.5">
                  Priority *
                </label>
                <select
                  className="input-field"
                  value={form.priority}
                  onChange={(e) => updateField('priority', e.target.value)}
                  required
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-mono font-semibold text-on-surface-variant mb-1.5">
                  Needed by (date) *
                </label>
                <input
                  type="date"
                  required
                  className="input-field font-mono"
                  value={form.urgency_date}
                  onChange={(e) => updateField('urgency_date', e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono font-semibold text-on-surface-variant mb-1.5">
                City *
              </label>
              <select
                className="input-field"
                value={form.city}
                onChange={(e) => updateField('city', e.target.value)}
                required
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" disabled={submitting} className="btn-urgent w-full">
              {submitting ? 'Matching donors…' : 'Find prioritized donors'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-outline-variant/40">
            <h3 className="text-label-caps text-on-surface-variant mb-3">Recent requests</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {requests.length === 0 ? (
                <p className="text-xs text-text-body">No requests yet.</p>
              ) : (
                requests.map((r) => (
                  <div
                    key={r.request_id}
                    className="py-3 px-4 rounded-lg bg-surface-low border border-outline-variant/30 space-y-1.5"
                  >
                    <RequestSummaryCard request={r} compact />
                    <div className="flex justify-between items-center text-[10px] font-mono text-text-body">
                      <span>{r.city || '—'}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold capitalize ${
                          r.status === 'open'
                            ? 'bg-warning/15 text-warning'
                            : 'bg-success/15 text-success'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: height locked to left column; donor list scrolls inside */}
        <div
          className="card-surface flex flex-col min-h-[360px] overflow-hidden"
          style={rightPanelHeight ? { height: rightPanelHeight } : undefined}
        >
          {/* Panel header — fixed */}
          <div className="shrink-0 px-6 pt-6 pb-4 border-b border-outline-variant/30 bg-surface">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-text-heading">
                  Prioritized Donor List
                </h2>
                {activeRequest && matched.length > 0 ? (
                  <p className="flex items-center gap-1.5 text-sm text-success mt-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
                    Found <strong className="font-mono">{matched.length}</strong> top eligible{' '}
                    {activeRequest.blood_type} donors in {activeRequest.city}
                  </p>
                ) : (
                  <p className="text-sm text-text-body mt-2">
                    Submit a request to see ML-ranked donors
                  </p>
                )}
              </div>
              {matched.length > 0 && (
                <button
                  type="button"
                  onClick={refreshMatches}
                  disabled={submitting}
                  className="p-2 rounded-full text-primary-container hover:bg-primary-fixed transition-colors"
                  title="Refresh matches"
                  aria-label="Refresh matches"
                >
                  <RefreshCw className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>

            {activeRequest && matched.length > 0 && (
              <div className="mt-4">
                <RequestSummaryCard request={activeRequest} />
              </div>
            )}
          </div>

          {/* Scrollable donor list */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4">
            {matched.length > 0 ? (
              <PrioritizedDonorList
                donors={matched}
                requestMeta={activeRequest}
                compactHeader
                onViewImpact={(d) => setImpactDonor(d)}
                onSendSms={(d, meta) => {
                  setSmsDonor(d);
                  setSmsRequestMeta(meta);
                }}
              />
            ) : (
              <div className="h-full min-h-[200px] flex items-center justify-center rounded-xl border border-dashed border-outline-variant bg-surface-low/40 px-6">
                <p className="text-text-body text-sm text-center leading-relaxed">
                  Submit a blood request to see eligible donors ranked by retention risk.
                </p>
              </div>
            )}
          </div>

          {matched.length > 0 && (
            <div className="shrink-0 px-6 py-3 border-t border-outline-variant/30 bg-surface-container/50 text-center">
              <p className="text-xs font-mono text-text-body">
                Showing {matched.length} donor{matched.length !== 1 ? 's' : ''} · scroll for more
              </p>
            </div>
          )}
        </div>
      </div>

      {impactDonor && (
        <ImpactPassportModal
          donor={impactDonor}
          onClose={() => setImpactDonor(null)}
          onSendImpactSms={(d, impact) => {
            setImpactDonor(null);
            setImpactSmsMessage(impact.sms_snippet || '');
            setSmsDonor(d);
            setSmsRequestMeta(activeRequest);
          }}
        />
      )}

      {smsDonor && (
        <SmsOutreachModal
          donor={smsDonor}
          context={impactSmsMessage ? 'retention' : 'urgency'}
          requestMeta={smsRequestMeta}
          initialMessage={impactSmsMessage || undefined}
          onClose={() => {
            setSmsDonor(null);
            setSmsRequestMeta(null);
            setImpactSmsMessage('');
          }}
        />
      )}
    </div>
  );
}
