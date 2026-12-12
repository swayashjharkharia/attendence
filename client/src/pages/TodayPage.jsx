import { useCallback, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Check,
  X,
  Ban,
  Save,
  RefreshCw,
  CheckCircle2,
  MapPin,
  User,
  Clock,
  Coffee,
  FileText,
  Sparkles,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatReadableDate, getSubjectColor, getTodayDateStr } from '../lib/constants';
import { ListSkeleton } from '../components/Skeletons';

export default function TodayPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialDate = searchParams.get('date') || getTodayDateStr();
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [dayData, setDayData] = useState(null);
  const [statuses, setStatuses] = useState({});
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadDay = useCallback(async (dateStr) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/timetable/day/${dateStr}`);
      setDayData(data);
      const map = {};
      for (const cls of data.classes || []) {
        map[cls.id] = cls.status || null;
      }
      setStatuses(map);
      setNote(data.note || '');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDay(selectedDate);
  }, [selectedDate, loadDay, user?.department, user?.section, user?.lab_batch, user?.tutorial_batch]);

  const handleDateChange = (val) => {
    setSelectedDate(val);
    if (val === getTodayDateStr()) {
      setSearchParams({});
    } else {
      setSearchParams({ date: val });
    }
  };

  const setClassStatus = (entryId, nextStatus) => {
    setStatuses((prev) => ({
      ...prev,
      [entryId]: prev[entryId] === nextStatus ? null : nextStatus,
    }));
  };

  const applyBulk = (bulkStatus) => {
    if (!dayData?.classes) return;
    const next = {};
    for (const cls of dayData.classes) {
      next[cls.id] = bulkStatus;
    }
    setStatuses(next);
  };

  const handleSave = async () => {
    if (!dayData || dayData.isSunday) return;
    setSaving(true);
    try {
      const records = dayData.classes.map((cls) => ({
        timetable_entry_id: cls.id,
        status: statuses[cls.id] || null,
      }));

      await apiRequest('/attendance/save', {
        method: 'POST',
        body: JSON.stringify({
          date: selectedDate,
          records,
          note,
        }),
      });

      const wasSaved = dayData.isSaved;
      await loadDay(selectedDate);
      showToast(wasSaved ? 'Attendance updated successfully!' : 'Attendance saved successfully!');

      // Check if overall percentage crossed above 90% to fire confetti!
      try {
        const stats = await apiRequest('/attendance/stats');
        if (stats.overall.totalHeld > 0 && stats.overall.percentage >= 90) {
          confetti({
            particleCount: 90,
            spread: 70,
            origin: { y: 0.6 },
          });
        }
      } catch {
        // Ignore non-critical confetti check
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const markedSummary = (dayData?.classes || []).reduce(
    (acc, cls) => {
      const st = statuses[cls.id];
      if (st === 'present') acc.present += 1;
      else if (st === 'absent') acc.absent += 1;
      else if (st === 'cancelled') acc.cancelled += 1;
      else acc.unmarked += 1;
      return acc;
    },
    { present: 0, absent: 0, cancelled: 0, unmarked: 0 }
  );

  const isToday = selectedDate === getTodayDateStr();

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {isToday ? "Today's Attendance" : formatReadableDate(selectedDate)}
            </h2>
            {dayData?.isSaved && (
              <motion.span
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved
              </motion.span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {dayData?.dayName || ''} • {user?.department} Sec-{user?.section} ({user?.lab_batch} / {user?.tutorial_batch})
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="input-field pl-9 py-2 text-xs sm:text-sm font-mono w-auto"
            />
          </div>
          {!isToday && (
            <button
              type="button"
              onClick={() => handleDateChange(getTodayDateStr())}
              className="btn-secondary text-xs py-2"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <ListSkeleton count={4} />
      ) : dayData?.isSunday ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card p-10 text-center max-w-xl mx-auto my-8"
        >
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center mx-auto mb-4 text-amber-400">
            <Coffee className="w-8 h-8" />
          </div>
          <h3 className="text-2xl font-extrabold">Enjoy your day off!</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            No classes are scheduled on Sunday at MMMUT. Rest up, review your notes, or plan your week ahead.
          </p>
          <Link to="/timetable" className="btn-secondary mt-6 inline-flex">
            Preview Weekly Timetable
          </Link>
        </motion.div>
      ) : dayData?.classes?.length === 0 ? (
        <div className="glass-card p-8 text-center max-w-xl mx-auto">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold">
            {dayData?.hasDeptTimetable
              ? `No classes scheduled on ${dayData.dayName}`
              : `Timetable not seeded yet for ${user?.department} Sec-${user?.section}`}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            {dayData?.hasDeptTimetable
              ? 'You have a free day according to your batch timetable.'
              : 'Timetable data for this branch/section has not been added yet. Add entries to server/seed/timetable.json and run npm run seed, or switch branch/section in Profile.'}
          </p>
          {!dayData?.hasDeptTimetable && (
            <Link to="/profile" className="btn-primary mt-5 inline-flex">
              Update Branch in Profile
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* Live Summary Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
              Present: {markedSummary.present}
            </span>
            <span className="px-3 py-1 rounded-full bg-rose-500/15 text-rose-500 border border-rose-500/25">
              Absent: {markedSummary.absent}
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/25">
              Cancelled: {markedSummary.cancelled}
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300">
              Not marked: {markedSummary.unmarked}
            </span>
          </div>

          {/* Class Cards */}
          <div className="space-y-3.5">
            {dayData.classes.map((cls, idx) => {
              const currentStatus = statuses[cls.id];
              const color = getSubjectColor(cls.subject_code);

              return (
                <motion.div
                  key={cls.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className={`glass-card p-4 sm:p-5 transition-all border-l-4 ${
                    currentStatus === 'present'
                      ? 'border-l-emerald-500 bg-emerald-500/[0.04]'
                      : currentStatus === 'absent'
                        ? 'border-l-rose-500 bg-rose-500/[0.04]'
                        : currentStatus === 'cancelled'
                          ? 'border-l-amber-400 bg-amber-500/[0.04]'
                          : 'border-l-slate-300 dark:border-l-white/20'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-violet-500/15 text-violet-600 dark:text-violet-300">
                          Period {cls.period_number}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                          <Clock className="w-3.5 h-3.5" /> {cls.time_slot}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${color.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${color.dot}`} />
                          {cls.subject_code}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300">
                          {cls.type} {cls.batch !== 'All' ? `(${cls.batch})` : ''}
                        </span>
                        {!currentStatus && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-200/70 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                            Not marked
                          </span>
                        )}
                      </div>

                      <h3 className="text-base sm:text-lg font-bold">{cls.subject_name}</h3>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5" /> {cls.faculty}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {cls.room}
                        </span>
                      </div>
                    </div>

                    {/* Present / Absent / Cancelled Buttons */}
                    <div className="grid grid-cols-3 gap-2 sm:w-auto w-full shrink-0">
                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        type="button"
                        onClick={() => setClassStatus(cls.id, 'present')}
                        className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all min-h-[44px] ${
                          currentStatus === 'present'
                            ? 'bg-emerald-500 text-white border-emerald-400 shadow-lg shadow-emerald-500/30'
                            : 'bg-slate-100/80 dark:bg-white/[0.05] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-500'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        <span>Present</span>
                      </motion.button>

                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        type="button"
                        onClick={() => setClassStatus(cls.id, 'absent')}
                        className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all min-h-[44px] ${
                          currentStatus === 'absent'
                            ? 'bg-rose-500 text-white border-rose-400 shadow-lg shadow-rose-500/30'
                            : 'bg-slate-100/80 dark:bg-white/[0.05] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-rose-500/50 hover:text-rose-500'
                        }`}
                      >
                        <X className="w-4 h-4" />
                        <span>Absent</span>
                      </motion.button>

                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        type="button"
                        onClick={() => setClassStatus(cls.id, 'cancelled')}
                        className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all min-h-[44px] ${
                          currentStatus === 'cancelled'
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/30'
                            : 'bg-slate-100/80 dark:bg-white/[0.05] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-400/50 hover:text-amber-400'
                        }`}
                      >
                        <Ban className="w-4 h-4" />
                        <span>Cancelled</span>
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Bulk Buttons, Optional Note & Save Button */}
          <div className="glass-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Quick Bulk Mark
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyBulk('present')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors"
                >
                  All Present
                </button>
                <button
                  type="button"
                  onClick={() => applyBulk('absent')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 transition-colors"
                >
                  All Absent
                </button>
                <button
                  type="button"
                  onClick={() => applyBulk('cancelled')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-colors"
                >
                  All Cancelled
                </button>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                <FileText className="w-3.5 h-3.5" /> Optional Day Note
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder='e.g. "Holiday - Abhyudaya Fest" or "Mass Bunk / Extra Lab"'
                className="input-field"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                Cancelled and unmarked classes are excluded from % calculations.
              </p>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="btn-primary py-3 px-7 w-full sm:w-auto"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {saving
                  ? 'Saving...'
                  : dayData.isSaved
                    ? 'Update Attendance'
                    : 'Save Attendance'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
