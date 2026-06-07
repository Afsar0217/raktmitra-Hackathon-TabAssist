// Mock data shaped from Blood Warriors Dataset.csv (7,033 records)
// Stats align with real dataset: 682 inactive, role/blood group distribution

export const MOCK_STATS = {
  totalDonors: 7033,
  activeDonors: 6351,
  inactiveDonors: 682,
  highRiskCount: 847,
  mediumRiskCount: 1243,
  lowRiskCount: 4261,
  eligibleCount: 2847,
  notEligibleCount: 4186,
  bridgeDonors: 2061,
  emergencyDonors: 2385,
  modelAuc: 1.0,
  modelVersion: 'local_xgboost',
  lastScoredAt: '2026-06-06T06:00:00Z',
};

export const BLOOD_GROUP_DISTRIBUTION = [
  { group: 'O Positive', count: 2184, eligible: 892 },
  { group: 'A Positive', count: 1653, eligible: 654 },
  { group: 'B Positive', count: 1421, eligible: 521 },
  { group: 'AB Positive', count: 487, eligible: 198 },
  { group: 'O Negative', count: 612, eligible: 287 },
  { group: 'A Negative', count: 398, eligible: 156 },
  { group: 'B Negative', count: 178, eligible: 72 },
  { group: 'AB Negative', count: 100, eligible: 67 },
];

export const RISK_DISTRIBUTION = [
  { label: 'HIGH', count: 847, fill: '#d32f2f' },
  { label: 'MEDIUM', count: 1243, fill: '#f57c00' },
  { label: 'LOW', count: 4261, fill: '#2e7d32' },
];

function shortId(id) {
  return id.replace(/^\\x/, '').slice(-8);
}

export const MOCK_DONORS = [
  {
    user_id: '\\x5e56ef18aff88fc634043b1b15a96b20bc8c7d1f72703acaa9d35dc5864ee373',
    role: 'Emergency Donor',
    blood_group: 'A Positive',
    gender: 'Male',
    donor_type: 'One-Time Donor',
    eligibility_status: 'not eligible',
    donations_till_date: 1,
    total_calls: 23,
    calls_to_donations_ratio: 23.0,
    last_donation_date: '2020-08-14',
    last_contacted_date: '2025-07-26',
    next_eligible_date: '2020-11-12',
    user_donation_active_status: 'Inactive',
    inactive_trigger_comment: 'Very limited activity despite multiple calls',
    risk_score: 0.94,
    risk_label: 'HIGH',
  },
  {
    user_id: '\\x32a39c0e59ac614ee5886caa5af7bb8b2c0dd490b9e5bb237564c92fae4c6b01',
    role: 'Emergency Donor',
    blood_group: 'B Positive',
    gender: 'Female',
    donor_type: 'One-Time Donor',
    eligibility_status: 'not eligible',
    donations_till_date: 1,
    total_calls: 15,
    calls_to_donations_ratio: 15.0,
    last_donation_date: '2020-11-28',
    last_contacted_date: '2025-07-24',
    next_eligible_date: '2021-03-28',
    user_donation_active_status: 'Inactive',
    inactive_trigger_comment: 'Very limited activity despite multiple calls',
    risk_score: 0.91,
    risk_label: 'HIGH',
  },
  {
    user_id: '\\xb1e2969f1c7e505220758381ae7d5995c4b26831ed3b26a914669626ea2fa7d4',
    role: 'Bridge Donor',
    blood_group: 'B Positive',
    gender: 'Male',
    donor_type: 'Regular Donor',
    eligibility_status: 'eligible',
    donations_till_date: 4,
    total_calls: 5,
    calls_to_donations_ratio: 1.25,
    last_donation_date: '2024-07-10',
    last_contacted_date: '2025-08-15',
    next_eligible_date: '2024-10-08',
    user_donation_active_status: 'Inactive',
    inactive_trigger_comment: 'Not donated in last 1 year',
    risk_score: 0.88,
    risk_label: 'HIGH',
  },
  {
    user_id: '\\x35894014c82373114a024b2b8fcec5e12c1ab70213a801e30340b38156c73cc6',
    role: 'Emergency Donor',
    blood_group: 'O Positive',
    gender: 'Male',
    donor_type: 'One-Time Donor',
    eligibility_status: 'eligible',
    donations_till_date: 1,
    total_calls: 9,
    calls_to_donations_ratio: 9.0,
    last_donation_date: '2024-07-10',
    last_contacted_date: '2025-07-07',
    next_eligible_date: '2024-10-08',
    user_donation_active_status: 'Inactive',
    inactive_trigger_comment: 'Very limited activity despite multiple calls',
    risk_score: 0.86,
    risk_label: 'HIGH',
  },
  {
    user_id: '\\x4de2e97777502207cfb1f26130356a9233d30b9af0f5715231409057c35de72a',
    role: 'Bridge Donor',
    blood_group: 'O Positive',
    gender: 'Male',
    donor_type: 'Regular Donor',
    eligibility_status: 'not eligible',
    donations_till_date: 1,
    total_calls: 9,
    calls_to_donations_ratio: 9.0,
    last_donation_date: '2020-08-22',
    last_contacted_date: '2025-08-11',
    next_eligible_date: '2026-01-01',
    user_donation_active_status: 'Inactive',
    inactive_trigger_comment: 'Very limited activity despite multiple calls',
    risk_score: 0.85,
    risk_label: 'HIGH',
  },
  {
    user_id: '\\x19675d8e23033fccd954683c2493be359013fb0c0ba229c135094be634c20f45',
    role: 'Emergency Donor',
    blood_group: 'O Positive',
    gender: 'Male',
    donor_type: 'One-Time Donor',
    eligibility_status: 'eligible',
    donations_till_date: 1,
    total_calls: 8,
    calls_to_donations_ratio: 8.0,
    last_donation_date: '2024-05-16',
    last_contacted_date: '2025-07-07',
    next_eligible_date: '2024-08-14',
    user_donation_active_status: 'Inactive',
    inactive_trigger_comment: 'Very limited activity despite multiple calls',
    risk_score: 0.83,
    risk_label: 'HIGH',
  },
  {
    user_id: '\\x13abd2addb0282ad86ef255b74ed9b4bda483610f0a764aba9eb8963d4a215dc',
    role: 'Emergency Donor',
    blood_group: 'A Positive',
    gender: 'Male',
    donor_type: 'One-Time Donor',
    eligibility_status: 'not eligible',
    donations_till_date: 5,
    total_calls: 4,
    calls_to_donations_ratio: 0.8,
    last_donation_date: '2021-11-05',
    last_contacted_date: '2025-07-28',
    next_eligible_date: '2022-02-03',
    user_donation_active_status: 'Inactive',
    inactive_trigger_comment: 'Not donated in last 1 year',
    risk_score: 0.79,
    risk_label: 'HIGH',
  },
  {
    user_id: '\\x965f27106fa34fe7bfa8f39515aac89ef2c4305a90d746d4201de647931ddaea',
    role: 'Bridge Donor',
    blood_group: 'O Positive',
    gender: 'Male',
    donor_type: 'Regular Donor',
    eligibility_status: 'not eligible',
    donations_till_date: 3,
    total_calls: 3,
    calls_to_donations_ratio: 1.0,
    last_donation_date: '2025-07-28',
    last_contacted_date: '2025-07-26',
    next_eligible_date: '2025-10-26',
    user_donation_active_status: 'Active',
    inactive_trigger_comment: '',
    risk_score: 0.42,
    risk_label: 'MEDIUM',
  },
  {
    user_id: '\\x53596c3ad3a132acddabd4d83338027a70b251546b52a30e2174e1b06e113e2a',
    role: 'Bridge Donor',
    blood_group: 'A Positive',
    gender: 'Male',
    donor_type: 'Regular Donor',
    eligibility_status: 'eligible',
    donations_till_date: 3,
    total_calls: 2,
    calls_to_donations_ratio: 0.67,
    last_donation_date: '2025-05-01',
    last_contacted_date: '2025-08-18',
    next_eligible_date: '2025-07-30',
    user_donation_active_status: 'Active',
    inactive_trigger_comment: '',
    risk_score: 0.18,
    risk_label: 'LOW',
  },
  {
    user_id: '\\xc5f025efdd0788657bf1374cf2270c44f7de5492ecc09eef98d3d53e9d9d419c',
    role: 'Bridge Donor',
    blood_group: 'O Positive',
    gender: 'Male',
    donor_type: 'Regular Donor',
    eligibility_status: 'eligible',
    donations_till_date: 7,
    total_calls: 1,
    calls_to_donations_ratio: 0.14,
    last_donation_date: '2025-02-01',
    last_contacted_date: '2025-06-12',
    next_eligible_date: '2025-05-02',
    user_donation_active_status: 'Active',
    inactive_trigger_comment: '',
    risk_score: 0.12,
    risk_label: 'LOW',
  },
  {
    user_id: '\\x86188ddc971278bfb520f8e45d81b5db44d2dff2ca91a0c8bc3fab3b1068110c',
    role: 'Bridge Donor',
    blood_group: 'O Positive',
    gender: 'Male',
    donor_type: 'Regular Donor',
    eligibility_status: 'eligible',
    donations_till_date: 0,
    total_calls: 9,
    calls_to_donations_ratio: 0,
    last_donation_date: null,
    last_contacted_date: '2025-08-17',
    next_eligible_date: null,
    user_donation_active_status: 'Active',
    inactive_trigger_comment: '',
    risk_score: 0.55,
    risk_label: 'MEDIUM',
  },
  {
    user_id: '\\x682386ac7702a7155dc39f85533066c003b37527689da0b4f6a450366f1ba4',
    role: 'Emergency Donor',
    blood_group: 'A Positive',
    gender: 'Male',
    donor_type: 'One-Time Donor',
    eligibility_status: 'not eligible',
    donations_till_date: 9,
    total_calls: 3,
    calls_to_donations_ratio: 0.33,
    last_donation_date: '2025-08-17',
    last_contacted_date: '2025-07-28',
    next_eligible_date: '2025-11-15',
    user_donation_active_status: 'Active',
    inactive_trigger_comment: '',
    risk_score: 0.22,
    risk_label: 'LOW',
  },
];

export const MOCK_REQUESTS = [
  {
    request_id: 'req-001',
    blood_type: 'O Positive',
    units: 2,
    urgency_date: '2026-06-10',
    priority: 'emergency',
    city: 'Hyderabad',
    status: 'open',
    created_at: '2026-06-06T09:30:00Z',
  },
  {
    request_id: 'req-002',
    blood_type: 'B Positive',
    units: 1,
    urgency_date: '2026-06-08',
    priority: 'urgent',
    city: 'Hyderabad',
    status: 'matched',
    created_at: '2026-06-05T14:00:00Z',
  },
];

export function formatDonorId(userId) {
  if (!userId) return '—';
  return shortId(userId);
}

export function getRankingReason(donor) {
  const parts = [];
  const pct = Math.round((donor.risk_score ?? 0) * 100);
  parts.push(`Risk ${pct}/100`);
  if (donor.calls_to_donations_ratio >= 5) {
    parts.push(`${donor.total_calls} calls, only ${donor.donations_till_date} donations`);
  }
  if (donor.user_donation_active_status === 'Inactive') {
    parts.push(`Inactive: ${donor.inactive_trigger_comment || 'marked inactive'}`);
  }
  if (donor.last_donation_date) {
    parts.push(`last donated ${donor.last_donation_date}`);
  } else {
    parts.push('no donation on record');
  }
  return parts.join(' · ');
}

const INVALID_BLOOD = new Set(['', 'do not know', 'unknown', 'n/a', 'na']);

function hasBloodGroup(d) {
  const bg = (d.blood_group || '').trim();
  return bg && !INVALID_BLOOD.has(bg.toLowerCase());
}

export function matchDonorsForRequest(bloodType, donors = MOCK_DONORS) {
  return donors
    .filter(
      (d) =>
        hasBloodGroup(d) &&
        d.blood_group === bloodType &&
        d.eligibility_status === 'eligible' &&
        d.role !== 'Patient'
    )
    .sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0))
    .slice(0, 10)
    .map((d, i) => ({
      ...d,
      rank: i + 1,
      ranking_reason: getRankingReason(d),
    }));
}

export { shortId };
