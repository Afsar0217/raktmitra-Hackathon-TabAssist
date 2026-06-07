import { useEffect, useState } from 'react';
import { formatDonorId } from '../data/mockData';
import { previewOutreachSms, sendOutreachSms } from '../services/api';
import { useToast } from '../context/ToastContext';

const SMS_MAX = 155;

export default function SmsOutreachModal({
  donor,
  context,
  requestMeta,
  initialMessage,
  onClose,
  onSent,
}) {
  const { showToast } = useToast();
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadPreview() {
      setLoading(true);
      setError('');
      try {
        const payload = {
          donor_id: donor.user_id,
          context,
          request_meta: requestMeta || undefined,
          blood_type: requestMeta?.blood_type,
          urgency_date: requestMeta?.urgency_date,
          units: requestMeta?.units,
          priority: requestMeta?.priority,
          city: requestMeta?.city,
        };
        if (initialMessage) {
          if (!cancelled) {
            setMessage(initialMessage);
            setLoading(false);
          }
          return;
        }
        const res = await previewOutreachSms(payload);
        if (!cancelled) setMessage(res.message || '');
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.error || err?.message || 'Failed to generate message');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPreview();
    return () => {
      cancelled = true;
    };
  }, [donor.user_id, context, initialMessage, requestMeta?.blood_type, requestMeta?.urgency_date, requestMeta?.units, requestMeta?.priority, requestMeta?.city]);

  async function handleSend() {
    setSending(true);
    setError('');
    try {
      const res = await sendOutreachSms({
        donor_id: donor.user_id,
        context,
        message,
        request_meta: requestMeta || undefined,
        blood_type: requestMeta?.blood_type,
        urgency_date: requestMeta?.urgency_date,
        units: requestMeta?.units,
        priority: requestMeta?.priority,
        city: requestMeta?.city,
      });
      showToast(`SMS sent successfully to donor …${formatDonorId(donor.user_id)}`, 'success');
      onSent?.(res);
      onClose();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to send SMS';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/50 backdrop-blur-sm">
      <div className="bg-surface rounded-xl border border-outline-variant/50 shadow-overlay w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-5 border-b border-outline-variant/40">
          <h3 className="font-display font-bold text-text-heading">Send SMS outreach</h3>
          <p className="text-xs font-mono text-text-body mt-1">
            Donor {formatDonorId(donor.user_id)} · {donor.blood_group} ·{' '}
            {context === 'urgency' ? 'Blood request urgency' : 'Retention awareness'}
          </p>
          <p className="text-[10px] text-warning bg-amber-50 rounded-lg px-3 py-2 mt-2 border border-warning/20">
            Demo mode: messages are sent to the configured coordinator number (max {SMS_MAX} chars).
          </p>
        </div>

        <div className="p-5 space-y-3">
          {loading ? (
            <p className="text-sm text-text-body">Composing personalized message…</p>
          ) : (
            <>
              <label className="text-label-caps text-on-surface-variant">Message preview (editable)</label>
              <textarea
                className="input-field min-h-[120px] font-sans"
                value={message}
                maxLength={SMS_MAX}
                onChange={(e) => setMessage(e.target.value)}
              />
              <p
                className={`text-xs font-mono text-right ${message.length > SMS_MAX - 10 ? 'text-warning' : 'text-text-body'}`}
              >
                {message.length}/{SMS_MAX} characters
              </p>
            </>
          )}
          {error && <p className="text-xs text-danger">{error}</p>}
        </div>

        <div className="p-5 border-t border-outline-variant/40 flex gap-2 justify-end">
          <button type="button" onClick={onClose} className="btn-outline text-sm py-2">
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || sending || !message.trim()}
            onClick={handleSend}
            className="btn-urgent text-sm disabled:opacity-50"
          >
            {sending ? 'Sending…' : 'Send SMS'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function canSendDonorSms(donor) {
  return (
    donor?.risk_label === 'HIGH' &&
    donor?.eligibility_status === 'eligible' &&
    donor?.role !== 'Patient'
  );
}
