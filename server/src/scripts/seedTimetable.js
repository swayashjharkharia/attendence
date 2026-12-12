import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, initDatabase } from '../db/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const seedFilePath = path.resolve(__dirname, '../../seed/timetable.json');

export function seedTimetable({ reset = false } = {}) {
  initDatabase();

  if (!fs.existsSync(seedFilePath)) {
    throw new Error(`Seed file not found at ${seedFilePath}`);
  }

  const raw = fs.readFileSync(seedFilePath, 'utf-8');
  const parsed = JSON.parse(raw);
  const entries = Array.isArray(parsed.entries) ? parsed.entries : [];

  if (reset) {
    db.exec('DELETE FROM timetable_entries;');
  }

  const upsertStmt = db.prepare(`
    INSERT INTO timetable_entries (
      department, section, day, period_number, period_order,
      time_slot, subject_code, subject_name, type, faculty, room, batch
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(department, section, day, period_number, subject_code, batch)
    DO UPDATE SET
      period_order = excluded.period_order,
      time_slot = excluded.time_slot,
      subject_name = excluded.subject_name,
      type = excluded.type,
      faculty = excluded.faculty,
      room = excluded.room
  `);

  db.exec('BEGIN;');
  try {
    for (const item of entries) {
      upsertStmt.run(
        item.department,
        item.section,
        item.day,
        String(item.period_number),
        Number(item.period_order ?? 1),
        item.time_slot,
        item.subject_code,
        item.subject_name,
        item.type,
        item.faculty,
        item.room,
        item.batch || 'All'
      );
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return entries.length;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const reset = process.argv.includes('--reset');
  const count = seedTimetable({ reset });
  console.log(`Seeded ${count} timetable entries${reset ? ' (with reset)' : ''}.`);
}
