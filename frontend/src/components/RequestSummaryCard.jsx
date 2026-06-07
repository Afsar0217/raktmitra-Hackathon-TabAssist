const PRIORITY_STYLES = {
  emergency: 'bg-danger text-white',
  urgent: 'bg-warning text-white',
  standard: 'bg-success text-white',
};

export default function RequestSummaryCard({ request, compact = false }) {
  if (!request) return null;

  const priority = request.priority || 'urgent';

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-display font-bold text-text-heading">{request.blood_type}</span>
        <span className="text-outline">·</span>
        <span className="font-mono">{request.units} unit{request.units !== 1 ? 's' : ''}</span>
        <span className="text-outline">·</span>
        <span className="font-mono text-text-body">{request.urgency_date}</span>
        {request.city && (
          <>
            <span className="text-outline">·</span>
            <span>{request.city}</span>
          </>
        )}
        <span
          className={`px-2.5 py-0.5 rounded-full font-mono font-bold text-[10px] capitalize ${PRIORITY_STYLES[priority] || PRIORITY_STYLES.urgent}`}
        >
          {priority}
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-outline-variant/50 bg-surface-low p-4 space-y-3 text-sm border-l-4 border-l-danger">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-label-caps text-on-surface-variant">Active request</p>
          <p className="font-display font-bold text-text-heading mt-1">
            {request.blood_type} · {request.units} unit{request.units !== 1 ? 's' : ''} needed
          </p>
        </div>
        <span
          className={`text-xs px-2.5 py-1 rounded-full font-mono font-bold capitalize ${PRIORITY_STYLES[priority] || PRIORITY_STYLES.urgent}`}
        >
          {priority}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
        <div>
          <span className="text-label-caps text-on-surface-variant text-[10px]">Needed by</span>
          <p className="font-mono font-semibold text-text-heading mt-0.5">{request.urgency_date}</p>
        </div>
        <div>
          <span className="text-label-caps text-on-surface-variant text-[10px]">City</span>
          <p className="font-medium text-text-heading mt-0.5">{request.city || '—'}</p>
        </div>
        <div>
          <span className="text-label-caps text-on-surface-variant text-[10px]">Units</span>
          <p className="font-mono font-semibold text-text-heading mt-0.5">
            {request.units} bag{request.units !== 1 ? 's' : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
