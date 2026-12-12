export const DEPARTMENTS = [
  'CED',
  'CSED',
  'ChED',
  'EED',
  'ECED',
  'ECE(IOT)',
  'MED',
  'IT',
  'BBA',
  'MCA',
  'B.Pharm',
  'ITCA',
];

export const SECTIONS = ['A', 'B', 'C', 'D'];
export const LAB_BATCHES = ['P1', 'P2', 'P3', 'P4'];
export const TUTORIAL_BATCHES = ['T1', 'T2'];

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function isValidDateStr(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function getDayNameFromDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return WEEKDAYS[dt.getDay()];
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    full_name: row.full_name,
    mobile: row.mobile,
    email: row.email,
    department: row.department,
    section: row.section,
    lab_batch: row.lab_batch,
    tutorial_batch: row.tutorial_batch,
    reminder_enabled: Boolean(row.reminder_enabled),
    reminder_time: row.reminder_time || '17:00',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
