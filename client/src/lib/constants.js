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

export const PERIOD_TIMES = [
  { label: 'I', time: '9:30-10:20' },
  { label: 'II', time: '10:20-11:10' },
  { label: 'III', time: '11:10-12:00' },
  { label: 'IV', time: '12:00-12:50' },
  { label: 'Lunch', time: '12:50-2:20' },
  { label: 'V', time: '2:20-3:10' },
  { label: 'VI', time: '3:10-4:00' },
  { label: 'VII', time: '4:00-4:50' },
];

export const MOTIVATIONAL_QUOTES = [
  { text: 'Consistency beats intensity. Show up today and future-you will thank you.', author: 'MMMUT Tracker' },
  { text: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier' },
  { text: 'Keep your attendance above 75% now so exam week stays stress-free.', author: 'Senior Advice' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'Every lecture attended is one less topic to panic-learn before mid-sems.', author: 'Campus Wisdom' },
  { text: 'Small daily improvements over time lead to stunning semester results.', author: 'Robin Sharma' },
];

// Deterministic vibrant color tag per subject code
const SUBJECT_COLORS = [
  { badge: 'bg-violet-500/15 text-violet-400 border-violet-500/30 light-badge', dot: 'bg-violet-500', hex: '#8b5cf6' },
  { badge: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30', dot: 'bg-cyan-500', hex: '#06b6d4' },
  { badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', dot: 'bg-emerald-500', hex: '#10b981' },
  { badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30', dot: 'bg-amber-500', hex: '#f59e0b' },
  { badge: 'bg-pink-500/15 text-pink-400 border-pink-500/30', dot: 'bg-pink-500', hex: '#ec4899' },
  { badge: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30', dot: 'bg-indigo-500', hex: '#6366f1' },
  { badge: 'bg-teal-500/15 text-teal-400 border-teal-500/30', dot: 'bg-teal-500', hex: '#14b8a6' },
  { badge: 'bg-orange-500/15 text-orange-400 border-orange-500/30', dot: 'bg-orange-500', hex: '#f97316' },
];

export function getSubjectColor(code = '') {
  let hash = 0;
  for (let i = 0; i < code.length; i += 1) {
    hash = code.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
}

export function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// Parse "2:20-4:50" or "9:30-10:20" into today's Date objects (campus hours 9:00..17:00)
export function parseTimeSlotRange(timeSlot, baseDate = new Date()) {
  if (!timeSlot || !timeSlot.includes('-')) return null;
  const [startStr, endStr] = timeSlot.split('-').map((s) => s.trim());

  const to24Hour = (t) => {
    const [hRaw, mRaw] = t.split(':').map(Number);
    // MMMUT college schedule runs 9:30 AM to 4:50 PM (hours 1..7 are PM)
    const hour = hRaw >= 1 && hRaw <= 7 ? hRaw + 12 : hRaw;
    const d = new Date(baseDate);
    d.setHours(hour, mRaw, 0, 0);
    return d;
  };

  return {
    start: to24Hour(startStr),
    end: to24Hour(endStr),
  };
}
