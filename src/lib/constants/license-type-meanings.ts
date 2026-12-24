/**
 * What each supervisor license / credential abbreviation stands for. Shown as
 * muted helper text next to the abbreviation in the license-type dropdowns;
 * the stored value stays the abbreviation. Keys match the license and degree
 * type names seeded by the backend (prisma/seed-supervisor-type.js) —
 * abbreviations without an entry simply render without helper text.
 */
const LICENSE_TYPE_MEANINGS: Record<string, string> = {
  // Behavior analysis
  BCBA: 'Board Certified Behavior Analyst',
  'BCBA-D': 'Board Certified Behavior Analyst – Doctoral',
  // Social work
  LCSW: 'Licensed Clinical Social Worker',
  LICSW: 'Licensed Independent Clinical Social Worker',
  LSCSW: 'Licensed Specialist Clinical Social Worker',
  LISW: 'Licensed Independent Social Worker',
  'LMSW-Clinical': 'Licensed Master Social Worker – Clinical',
  // Marriage & family therapy
  LMFT: 'Licensed Marriage and Family Therapist',
  LCMFT: 'Licensed Clinical Marriage and Family Therapist',
  LIMFT: 'Licensed Independent Marriage and Family Therapist',
  // Counseling
  LMHC: 'Licensed Mental Health Counselor',
  LCMHC: 'Licensed Clinical Mental Health Counselor',
  LCPC: 'Licensed Clinical Professional Counselor',
  LPC: 'Licensed Professional Counselor',
  LPCC: 'Licensed Professional Clinical Counselor',
  // Psychology
  PhD: 'Doctor of Philosophy',
  PsyD: 'Doctor of Psychology',
  // Physicians
  MD: 'Doctor of Medicine',
  DO: 'Doctor of Osteopathic Medicine',
  // Nurse practitioners
  APRN: 'Advanced Practice Registered Nurse',
  FNP: 'Family Nurse Practitioner',
  PMHNP: 'Psychiatric-Mental Health Nurse Practitioner',
  AGPCNP: 'Adult-Gerontology Primary Care Nurse Practitioner',
  AGACNP: 'Adult-Gerontology Acute Care Nurse Practitioner',
  PNP: 'Pediatric Nurse Practitioner',
  WHNP: "Women's Health Nurse Practitioner",
  NNP: 'Neonatal Nurse Practitioner',
  CNM: 'Certified Nurse-Midwife',
  // Physical therapy
  PT: 'Physical Therapist',
  DPT: 'Doctor of Physical Therapy',
  // Pharmacy
  RPh: 'Registered Pharmacist',
  PharmD: 'Doctor of Pharmacy',
  // Dentistry
  DDS: 'Doctor of Dental Surgery',
  DMD: 'Doctor of Dental Medicine',
  // Occupational therapy
  'OTR/L': 'Occupational Therapist, Registered / Licensed',
  OTD: 'Doctor of Occupational Therapy',
  MOT: 'Master of Occupational Therapy',
  // Speech-language pathology
  'CCC-SLP': 'Certificate of Clinical Competence in Speech-Language Pathology',
  SLP: 'Speech-Language Pathologist',
}

const MEANINGS_BY_NORMALIZED_NAME = new Map(
  Object.entries(LICENSE_TYPE_MEANINGS).map(([name, meaning]) => [name.toLowerCase(), meaning]),
)

/** Full name for a license / degree abbreviation, or undefined when unknown. */
export function getLicenseTypeMeaning(name: string | null | undefined): string | undefined {
  if (!name) return undefined
  return MEANINGS_BY_NORMALIZED_NAME.get(name.trim().toLowerCase())
}
