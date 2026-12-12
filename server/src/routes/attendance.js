import express from 'express';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { getDayNameFromDateStr, isValidDateStr } from '../utils/constants.js';
import { getAllStudentTimetable, getStudentTimetableForDay } from './timetable.js';

const router = express.Router();
const VALID_STATUSES = new Set(['present', 'absent', 'cancelled']);

function computeAttendanceTargets(present, absent) {
  const totalHeld = present + absent;
  const percentage = totalHeld > 0 ? Number(((present / totalHeld) * 100).toFixed(2)) : 0;

  let canSkip = 0;
  let mustAttend = 0;

  if (totalHeld > 0) {
    if (percentage >= 75) {
      // P / (T + x) >= 0.75 => x <= (4P - 3T) / 3
      canSkip = Math.max(0, Math.floor((4 * present - 3 * totalHeld) / 3));
    } else {
      // (P + x) / (T + x) >= 0.75 => x >= 3T - 4P
      mustAttend = Math.max(0, Math.ceil(3 * totalHeld - 4 * present));
    }
  }

  let statusColor = 'neutral';
  if (totalHeld > 0) {
    if (percentage >= 75) statusColor = 'green';
    else if (percentage >= 65) statusColor = 'yellow';
    else statusColor = 'red';
  }

  return { totalHeld, percentage, canSkip, mustAttend, statusColor };
}

router.post('/save', requireAuth, (req, res) => {
  try {
    const { date, records, note } = req.body;
    if (!isValidDateStr(date)) {
      return res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
    }

    const dayName = getDayNameFromDateStr(date);
    if (dayName === 'Sunday') {
      return res.status(400).json({ error: 'No classes are scheduled on Sunday.' });
    }

    if (!Array.isArray(records)) {
      return res.status(400).json({ error: 'Records array is required.' });
    }

    const allowedClasses = getStudentTimetableForDay(req.user, dayName);
    const allowedIds = new Set(allowedClasses.map((c) => c.id));

    for (const rec of records) {
      if (!allowedIds.has(Number(rec.timetable_entry_id))) {
        return res.status(400).json({ error: 'One or more classes do not belong to your timetable.' });
      }
      if (rec.status !== null && rec.status !== undefined && rec.status !== '' && !VALID_STATUSES.has(rec.status)) {
        return res.status(400).json({ error: `Invalid attendance status: ${rec.status}` });
      }
    }

    const upsertRecord = db.prepare(`
      INSERT INTO attendance_records (user_id, date, timetable_entry_id, status, updated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, date, timetable_entry_id)
      DO UPDATE SET status = excluded.status, updated_at = datetime('now')
    `);

    const deleteRecord = db.prepare(`
      DELETE FROM attendance_records
      WHERE user_id = ? AND date = ? AND timetable_entry_id = ?
    `);

    const upsertNote = db.prepare(`
      INSERT INTO day_notes (user_id, date, note, updated_at)
      VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, date)
      DO UPDATE SET note = excluded.note, updated_at = datetime('now')
    `);

    const deleteNote = db.prepare(`DELETE FROM day_notes WHERE user_id = ? AND date = ?`);

    db.exec('BEGIN;');
    try {
      for (const rec of records) {
        const entryId = Number(rec.timetable_entry_id);
        if (rec.status && VALID_STATUSES.has(rec.status)) {
          upsertRecord.run(req.user.id, date, entryId, rec.status);
        } else {
          deleteRecord.run(req.user.id, date, entryId);
        }
      }

      const trimmedNote = typeof note === 'string' ? note.trim() : '';
      if (trimmedNote) {
        upsertNote.run(req.user.id, date, trimmedNote);
      } else {
        deleteNote.run(req.user.id, date);
      }

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const savedRecords = db
      .prepare('SELECT timetable_entry_id, status, updated_at FROM attendance_records WHERE user_id = ? AND date = ?')
      .all(req.user.id, date);

    res.json({
      message: 'Attendance saved successfully.',
      date,
      isSaved: savedRecords.length > 0 || Boolean((note || '').trim()),
      savedCount: savedRecords.length,
    });
  } catch (err) {
    console.error('Save attendance error:', err);
    res.status(500).json({ error: 'Failed to save attendance.' });
  }
});

router.get('/history', requireAuth, (req, res) => {
  try {
    const { month, subjectCode, status } = req.query;

    const rows = db
      .prepare(`
        SELECT
          ar.id,
          ar.date,
          ar.timetable_entry_id,
          ar.status,
          ar.updated_at,
          te.period_number,
          te.period_order,
          te.time_slot,
          te.subject_code,
          te.subject_name,
          te.type,
          te.faculty,
          te.room,
          te.batch
        FROM attendance_records ar
        JOIN timetable_entries te ON te.id = ar.timetable_entry_id
        WHERE ar.user_id = ?
        ORDER BY ar.date DESC, te.period_order ASC
      `)
      .all(req.user.id);

    const noteRows = db
      .prepare('SELECT date, note FROM day_notes WHERE user_id = ?')
      .all(req.user.id);
    const noteMap = new Map(noteRows.map((n) => [n.date, n.note]));

    const groupedMap = new Map();
    for (const row of rows) {
      if (!groupedMap.has(row.date)) {
        groupedMap.set(row.date, {
          date: row.date,
          dayName: getDayNameFromDateStr(row.date),
          note: noteMap.get(row.date) || '',
          entries: [],
        });
      }
      groupedMap.get(row.date).entries.push(row);
    }

    // Also include dates that only have notes
    for (const [noteDate, noteText] of noteMap.entries()) {
      if (!groupedMap.has(noteDate) && noteText) {
        groupedMap.set(noteDate, {
          date: noteDate,
          dayName: getDayNameFromDateStr(noteDate),
          note: noteText,
          entries: [],
        });
      }
    }

    let days = Array.from(groupedMap.values()).map((dayObj) => {
      const present = dayObj.entries.filter((e) => e.status === 'present').length;
      const absent = dayObj.entries.filter((e) => e.status === 'absent').length;
      const cancelled = dayObj.entries.filter((e) => e.status === 'cancelled').length;
      const markedCount = dayObj.entries.length;

      let dayStatus = 'mixed';
      if (markedCount === 0 || (cancelled === markedCount && markedCount > 0)) {
        dayStatus = 'cancelled';
      } else if (present > 0 && absent === 0) {
        dayStatus = 'all_present';
      } else if (absent > present) {
        dayStatus = 'mostly_absent';
      } else if (absent > 0 && present === 0) {
        dayStatus = 'mostly_absent';
      } else {
        dayStatus = 'mixed';
      }

      return {
        ...dayObj,
        present,
        absent,
        cancelled,
        markedCount,
        dayStatus,
      };
    });

    days.sort((a, b) => b.date.localeCompare(a.date));

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      days = days.filter((d) => d.date.startsWith(month));
    }

    if (subjectCode && subjectCode !== 'ALL') {
      days = days
        .map((d) => ({
          ...d,
          entries: d.entries.filter((e) => e.subject_code === subjectCode),
        }))
        .filter((d) => d.entries.length > 0);
    }

    if (status && VALID_STATUSES.has(status)) {
      days = days
        .map((d) => ({
          ...d,
          entries: d.entries.filter((e) => e.status === status),
        }))
        .filter((d) => d.entries.length > 0);
    }

    const timetableEntries = getAllStudentTimetable(req.user);
    const subjectMap = new Map();
    for (const te of timetableEntries) {
      if (!subjectMap.has(te.subject_code)) {
        subjectMap.set(te.subject_code, {
          subject_code: te.subject_code,
          subject_name: te.subject_name,
        });
      }
    }

    res.json({
      days,
      subjects: Array.from(subjectMap.values()),
    });
  } catch (err) {
    console.error('Get history error:', err);
    res.status(500).json({ error: 'Failed to load attendance history.' });
  }
});

router.get('/stats', requireAuth, (req, res) => {
  try {
    const records = db
      .prepare(`
        SELECT
          ar.date,
          ar.status,
          te.subject_code,
          te.subject_name,
          te.type,
          te.faculty
        FROM attendance_records ar
        JOIN timetable_entries te ON te.id = ar.timetable_entry_id
        WHERE ar.user_id = ?
        ORDER BY ar.date ASC, te.period_order ASC
      `)
      .all(req.user.id);

    const timetableSubjects = getAllStudentTimetable(req.user);
    const subjectStatsMap = new Map();

    // Seed map with student's current timetable subjects so all subjects appear
    for (const te of timetableSubjects) {
      if (!subjectStatsMap.has(te.subject_code)) {
        subjectStatsMap.set(te.subject_code, {
          subject_code: te.subject_code,
          subject_name: te.subject_name,
          type: te.type,
          faculty: te.faculty,
          present: 0,
          absent: 0,
          cancelled: 0,
        });
      }
    }

    let overallPresent = 0;
    let overallAbsent = 0;
    let overallCancelled = 0;

    const dateMap = new Map();

    for (const rec of records) {
      if (!subjectStatsMap.has(rec.subject_code)) {
        subjectStatsMap.set(rec.subject_code, {
          subject_code: rec.subject_code,
          subject_name: rec.subject_name,
          type: rec.type,
          faculty: rec.faculty,
          present: 0,
          absent: 0,
          cancelled: 0,
        });
      }

      const sub = subjectStatsMap.get(rec.subject_code);
      if (rec.status === 'present') {
        sub.present += 1;
        overallPresent += 1;
      } else if (rec.status === 'absent') {
        sub.absent += 1;
        overallAbsent += 1;
      } else if (rec.status === 'cancelled') {
        sub.cancelled += 1;
        overallCancelled += 1;
      }

      if (!dateMap.has(rec.date)) {
        dateMap.set(rec.date, { date: rec.date, present: 0, absent: 0, cancelled: 0 });
      }
      const dStats = dateMap.get(rec.date);
      dStats[rec.status] += 1;
    }

    const overallTargets = computeAttendanceTargets(overallPresent, overallAbsent);
    const overall = {
      present: overallPresent,
      absent: overallAbsent,
      cancelled: overallCancelled,
      ...overallTargets,
    };

    const subjects = Array.from(subjectStatsMap.values()).map((sub) => {
      const targets = computeAttendanceTargets(sub.present, sub.absent);
      return {
        ...sub,
        ...targets,
      };
    });

    // Trend over time (cumulative % and daily %)
    const sortedDates = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    let cumPresent = 0;
    let cumAbsent = 0;
    const trend = [];
    for (const d of sortedDates) {
      cumPresent += d.present;
      cumAbsent += d.absent;
      const cumHeld = cumPresent + cumAbsent;
      const dayHeld = d.present + d.absent;
      if (dayHeld > 0 || trend.length === 0) {
        trend.push({
          date: d.date,
          label: d.date.slice(5),
          cumulativePct: cumHeld > 0 ? Number(((cumPresent / cumHeld) * 100).toFixed(1)) : 0,
          dailyPct: dayHeld > 0 ? Number(((d.present / dayHeld) * 100).toFixed(1)) : null,
          present: d.present,
          absent: d.absent,
          cancelled: d.cancelled,
        });
      }
    }

    // Streak: consecutive saved non-cancelled days (from most recent backwards) with 0 absences
    let streak = 0;
    const descDates = [...sortedDates].reverse();
    for (const d of descDates) {
      if (d.present === 0 && d.absent === 0 && d.cancelled > 0) {
        // Holiday / cancelled day doesn't break streak
        continue;
      }
      if (d.absent === 0 && d.present > 0) {
        streak += 1;
      } else {
        break;
      }
    }

    // Best and worst subject (with at least 1 held class)
    const activeSubjects = subjects.filter((s) => s.totalHeld > 0);
    let bestSubject = null;
    let worstSubject = null;
    if (activeSubjects.length > 0) {
      const sorted = [...activeSubjects].sort((a, b) => b.percentage - a.percentage);
      bestSubject = sorted[0];
      worstSubject = sorted[sorted.length - 1];
    }

    // Achievements
    const activeDaysCount = sortedDates.filter((d) => d.present + d.absent > 0).length;
    const labSubjects = activeSubjects.filter((s) => s.type === 'Practical');
    const labPct =
      labSubjects.length > 0
        ? labSubjects.reduce((acc, s) => acc + s.present, 0) /
          Math.max(1, labSubjects.reduce((acc, s) => acc + s.totalHeld, 0)) * 100
        : 0;

    const achievements = [
      {
        id: 'first_step',
        title: 'First Step',
        description: 'Logged your first attendance day',
        unlocked: activeDaysCount >= 1,
        icon: 'Sparkles',
      },
      {
        id: 'safe_zone',
        title: '75% Safe Zone',
        description: 'Overall attendance at or above 75%',
        unlocked: overall.totalHeld > 0 && overall.percentage >= 75,
        icon: 'ShieldCheck',
      },
      {
        id: 'streak_3',
        title: '3-Day Streak',
        description: '3 consecutive days with 100% attendance',
        unlocked: streak >= 3,
        icon: 'Flame',
      },
      {
        id: 'streak_7',
        title: '7-Day Perfect',
        description: '7 consecutive days with zero absences',
        unlocked: streak >= 7,
        icon: 'Award',
      },
      {
        id: 'legend_90',
        title: '90%+ Legend',
        description: 'Maintain over 90% overall attendance',
        unlocked: overall.totalHeld >= 3 && overall.percentage >= 90,
        icon: 'Trophy',
      },
      {
        id: 'lab_master',
        title: 'Lab Ace',
        description: '85%+ attendance across practical labs',
        unlocked: labSubjects.length > 0 && labPct >= 85,
        icon: 'FlaskConical',
      },
    ];

    res.json({
      overall,
      subjects,
      trend,
      streak,
      activeDaysCount,
      bestSubject,
      worstSubject,
      achievements,
    });
  } catch (err) {
    console.error('Get stats error:', err);
    res.status(500).json({ error: 'Failed to compute attendance statistics.' });
  }
});

export default router;
