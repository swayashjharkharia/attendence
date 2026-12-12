import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { db, initDatabase } from './db/database.js';
import { seedTimetable } from './scripts/seedTimetable.js';
import authRoutes from './routes/auth.js';
import timetableRoutes from './routes/timetable.js';
import attendanceRoutes from './routes/attendance.js';

const app = express();
const PORT = process.env.PORT || 5000;

initDatabase();

// Auto-seed timetable on first launch if empty
const existingTimetableCount = db.prepare('SELECT COUNT(*) as cnt FROM timetable_entries').get().cnt;
if (existingTimetableCount === 0) {
  const seeded = seedTimetable();
  console.log(`Auto-seeded ${seeded} timetable entries.`);
}

app.use(
  cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'MMMUT Attendance API',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/timetable', timetableRoutes);
app.use('/api/attendance', attendanceRoutes);

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`MMMUT Attendance API running on http://localhost:${PORT}`);
});
