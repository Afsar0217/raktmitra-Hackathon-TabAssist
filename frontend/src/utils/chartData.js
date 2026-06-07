const STANDARD_BLOOD_GROUPS = [
  'O Positive',
  'A Positive',
  'B Positive',
  'AB Positive',
  'O Negative',
  'A Negative',
  'B Negative',
  'AB Negative',
];

/** Collapse rare blood types into one "Other" bar while preserving accurate totals. */
export function prepareBloodGroupChartData(data) {
  if (!data?.length) return [];

  const byGroup = Object.fromEntries(data.map((d) => [d.group, d]));
  const rows = STANDARD_BLOOD_GROUPS.filter((g) => byGroup[g]).map((g) => ({
    ...byGroup[g],
    group: g,
  }));

  const otherGroups = data.filter((d) => !STANDARD_BLOOD_GROUPS.includes(d.group));
  if (otherGroups.length > 0) {
    rows.push({
      group: `Other (${otherGroups.length})`,
      count: otherGroups.reduce((sum, d) => sum + (d.count || 0), 0),
      eligible: otherGroups.reduce((sum, d) => sum + (d.eligible || 0), 0),
      otherGroups,
    });
  }

  return rows;
}

const RISK_COLORS = {
  HIGH: '#d32f2f',
  MEDIUM: '#f57c00',
  LOW: '#2e7d32',
};

const RISK_ORDER = ['HIGH', 'MEDIUM', 'LOW'];

/** Normalize risk distribution with consistent order and design-system colors. */
export function prepareRiskChartData(data) {
  if (!data?.length) return [];

  const byLabel = Object.fromEntries(data.map((d) => [d.label, d.count || 0]));
  return RISK_ORDER.map((label) => ({
    label,
    count: byLabel[label] || 0,
    fill: RISK_COLORS[label],
  })).filter((d) => d.count > 0);
}
