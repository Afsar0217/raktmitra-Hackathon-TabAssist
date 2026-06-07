import { useState } from 'react';
import { createDonor } from '../services/api';
import { formatDonorId } from '../data/mockData';
import { useToast } from '../context/ToastContext';

const BLOOD_GROUPS = [
  'O Positive',
  'A Positive',
  'B Positive',
  'AB Positive',
  'O Negative',
  'A Negative',
  'B Negative',
  'AB Negative',
];

const ROLES = ['Emergency Donor', 'Bridge Donor', 'Guest', 'Volunteer'];
const DONOR_TYPES = ['Guest', 'Regular Donor', 'One Time Donor'];
const GENDERS = ['', 'Male', 'Female', 'Other'];

function defaultForm() {
  const today = new Date().toISOString().split('T')[0];
  return {
    blood_group: 'O Positive',
    role: 'Guest',
    donor_type: 'Guest',
    gender: '',
    user_donation_active_status: 'Active',
    eligibility_status: 'eligible',
    donations_till_date: 0,
    next_eligible_date: today,
    coordinator_notes: '',
  };
}

const labelClass = 'block text-xs font-mono font-semibold text-on-surface-variant mb-1.5';

export default function AddDonorModal({ onClose, onAdded }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(defaultForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function updateField(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...form,
        donations_till_date: Number(form.donations_till_date) || 0,
      };
      if (!payload.gender) delete payload.gender;
      if (!payload.coordinator_notes) delete payload.coordinator_notes;

      const result = await createDonor(payload);
      const donor = result.donor;
      const shortId = formatDonorId(donor.user_id);

      let msg = `Donor added successfully (ID …${shortId})`;
      if (result.sms_sent) {
        msg += ' · Welcome SMS sent';
      } else if (result.sms_error) {
        showToast(`Donor added, but SMS failed: ${result.sms_error}`, 'warning');
        onAdded?.(result);
        onClose();
        return;
      }

      showToast(msg, 'success');
      onAdded?.(result);
      onClose();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to add donor';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/50 backdrop-blur-sm">
      <div className="bg-surface rounded-xl border border-outline-variant/50 shadow-overlay w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-5 border-b border-outline-variant/40 border-l-4 border-l-primary-container">
          <h3 className="font-display font-bold text-text-heading">Add new donor</h3>
          <p className="text-xs text-text-body mt-1">
            Onboard a donor into the registry. A welcome SMS is sent automatically when they are added.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Blood group *</label>
              <select
                className="input-field"
                value={form.blood_group}
                onChange={(e) => updateField('blood_group', e.target.value)}
                required
              >
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Role *</label>
              <select
                className="input-field"
                value={form.role}
                onChange={(e) => updateField('role', e.target.value)}
                required
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Donor type</label>
              <select
                className="input-field"
                value={form.donor_type}
                onChange={(e) => updateField('donor_type', e.target.value)}
              >
                {DONOR_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Gender</label>
              <select
                className="input-field"
                value={form.gender}
                onChange={(e) => updateField('gender', e.target.value)}
              >
                {GENDERS.map((g) => (
                  <option key={g || 'none'} value={g}>
                    {g || 'Not specified'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Active status</label>
              <select
                className="input-field"
                value={form.user_donation_active_status}
                onChange={(e) => updateField('user_donation_active_status', e.target.value)}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Eligibility</label>
              <select
                className="input-field"
                value={form.eligibility_status}
                onChange={(e) => updateField('eligibility_status', e.target.value)}
              >
                <option value="eligible">Eligible</option>
                <option value="not eligible">Not eligible</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Prior donations</label>
              <input
                type="number"
                min={0}
                className="input-field"
                value={form.donations_till_date}
                onChange={(e) => updateField('donations_till_date', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Next eligible date</label>
              <input
                type="date"
                className="input-field"
                value={form.next_eligible_date}
                onChange={(e) => updateField('next_eligible_date', e.target.value)}
                disabled={form.eligibility_status !== 'eligible'}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Coordinator notes (optional)</label>
            <textarea
              className="input-field min-h-[72px]"
              value={form.coordinator_notes}
              onChange={(e) => updateField('coordinator_notes', e.target.value)}
              placeholder="Any context for this donor record…"
            />
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}

          <div className="flex gap-2 justify-end pt-2">
            <button type="button" onClick={onClose} className="btn-outline text-sm py-2">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-urgent text-sm disabled:opacity-50">
              {submitting ? 'Adding donor…' : 'Add donor & send welcome SMS'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
