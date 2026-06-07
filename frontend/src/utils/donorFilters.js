/** Donors without a usable blood group are hidden from the UI. */
const INVALID_BLOOD_GROUPS = new Set([
  '',
  'do not know',
  'unknown',
  'n/a',
  'na',
]);

export function hasValidBloodGroup(donor) {
  const bg = (donor?.blood_group || '').trim();
  if (!bg) return false;
  return !INVALID_BLOOD_GROUPS.has(bg.toLowerCase());
}

/** Patients need blood — they are never donors in this app. */
export function isDonorRecord(donor) {
  return donor?.role !== 'Patient';
}

export function filterDonorsWithBloodGroup(donors) {
  if (!Array.isArray(donors)) return [];
  return donors.filter((d) => hasValidBloodGroup(d) && isDonorRecord(d));
}
