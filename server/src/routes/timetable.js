import express from 'express';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { getDayNameFromDateStr, isValidDateStr } from '../utils/constants.js';

const router = express.Router();

const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function getStudentTimetableForDay(user, dayName) {
  return db
    .prepare(`
      SELECT * FROM timetable_entries
      WHERE department = ?
        AND section = ?
        AND day = ?
        AND batch IN ('All', ?, ?)
      ORDER BY period_order ASC, id ASC
    `)
    .all(user.department, user.section, dayName, user.lab_batch, user.tutorial_batch);
}

export function getAllStudentTimetable(user) {
  return db
    .prepare(`
      SELECT * FROM timetable_entries
      WHERE department = ?
        AND section = ?
        AND batch IN ('All', ?, ?)
      ORDER BY period_order ASC, id ASC
    `)
    .all(user.department, user.section, user.lab_batch, user.tutorial_batch);
}

router.get('/', requireAuth, (req, res) => {
  try {
    const entries = getAllStudentTimetable(req.user);
    const schedule = {};
    for (const day of DAYS_ORDER) {
      schedule[day] = entries.filter((e) => e.day === day);
    }

    const hasTimetableData = entries.length > 0;
    const availableDepartments = db
      .prepare('SELECT DISTINCT department, section FROM timetable_entries ORDER BY department, section')
      .all();

    res.json({
      schedule,
      entries,
      hasTimetableData,
      availableDepartments,
      profile: {
        department: req.user.department,
        section: req.user.section,
        lab_batch: req.user.lab_batch,
        tutorial_batch: req.user.tutorial_batch,
      },
    });
  } catch (err) {
    console.error('Get timetable error:', err);
    res.status(500).json({ error: 'Failed to load timetable.' });
  }
});

router.get('/day/:date', requireAuth, (req, res) => {
  try {
    const { date } = req.params;
    if (!isValidDateStr(date)) {
      return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
    }

    const dayName = getDayNameFromDateStr(date);
    const noteRow = db
      .prepare('SELECT note FROM day_notes WHERE user_id = ? AND date = ?')
      .get(req.user.id, date);

    if (dayName === 'Sunday') {
      return res.json({
        date,
        dayName,
        isSunday: true,
        isSaved: Boolean(noteRow?.note),
        note: noteRow?.note || '',
        classes: [],
      });
    }

    const classes = getStudentTimetableForDay(req.user, dayName);
    const records = db
      .prepare('SELECT timetable_entry_id, status, updated_at FROM attendance_records WHERE user_id = ? AND date = ?')
      .all(req.user.id, date);

    const recordMap = new Map(records.map((r) => [r.timetable_entry_id, r]));
    const merged = classes.map((cls) => {
      const rec = recordMap.get(cls.id);
      return {
        ...cls,
        status: rec ? rec.status : null,
        updated_at: rec ? rec.updated_at : null,
      };
    });

    const hasDeptTimetable =
      db
        .prepare('SELECT COUNT(*) as cnt FROM timetable_entries WHERE department = ? AND section = ?')
        .get(req.user.department, req.user.section).cnt > 0;

    res.json({
      date,
      dayName,
      isSunday: false,
      hasDeptTimetable,
      isSaved: records.length > 0 || Boolean(noteRow?.note),
      note: noteRow?.note || '',
      classes: merged,
    });
  } catch (err) {
    console.error('Get day classes error:', err);
    res.status(500).json({ error: 'Failed to load classes for this date.' });
  }
});

export default router;
