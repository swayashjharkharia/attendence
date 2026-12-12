import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  List,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Ban,
  Edit3,
  FileDown,
  Filter,
  Save,
  Coffee,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatReadableDate, getSubjectColor, getTodayDateStr } from '../lib/constants';
import { exportAttendanceCSV, exportAttendancePDF } from '../lib/exportReport';
import { CardSkeleton } from '../components/Skeletons';

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function HistoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
  const [monthFilter, setMonthFilter] = useState(() => getTodayDateStr().slice(0, 7));
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [historyData, setHistoryData] = useState({ days: [], subjects: [] });
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal for viewing / editing / backdating a specific date
  const [activeDate, setActiveDate] = useState(null);
  const [modalDay, setModalDay] = useState(null);
  const [modalStatuses, setModalStatuses] = useState({});
  const [modalNote, setModalNote] = useState('');
  const [modalLoading, setModalLoading] = useState(false);
  const [modalSaving, setModalSaving] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (monthFilter) params.set('month', monthFilter);
      if (subjectFilter && subjectFilter !== 'ALL') params.set('subjectCode', subjectFilter);
      if (statusFilter && statusFilter !== 'ALL') params.set('status', statusFilter);

      const [hist, st] = await Promise.all([
        apiRequest(`/attendance/history?${params.toString()}`),
        apiRequest('/attendance/stats'),
      ]);
      setHistoryData(hist);
      setStatsData(st);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [monthFilter, subjectFilter, statusFilter, showToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const openDateEditor = async (dateStr) => {
    setActiveDate(dateStr);
    setModalLoading(true);
    try {
      const data = await apiRequest(`/timetable/day/${dateStr}`);
      setModalDay(data);
      const map = {};
      for (const cls of data.classes || []) {
        map[cls.id] = cls.status || null;
      }
      setModalStatuses(map);
      setModalNote(data.note || '');
    } catch (err) {
      showToast(err.message, 'error');
      setActiveDate(null);
    } finally {
      setModalLoading(false);
    }
  };

  const handleSaveModal = async () => {
    if (!modalDay || modalDay.isSunday) return;
    setModalSaving(true);
    try {
      const records = modalDay.classes.map((cls) => ({
        timetable_entry_id: cls.id,
        status: modalStatuses[cls.id] || null,
      }));
      await apiRequest('/attendance/save', {
        method: 'POST',
        body: JSON.stringify({
          date: activeDate,
          records,
          note: modalNote,
        }),
      });
      showToast(`Saved attendance for ${formatReadableDate(activeDate)}`);
      setActiveDate(null);
      await loadHistory();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setModalSaving(false);
    }
  };

  const dayMap = useMemo(() => {
    const m = new Map();
    for (const d of historyData.days) {
      m.set(d.date, d);
    }
    return m;
  }, [historyData.days]);

  // Calendar grid cells for selected monthFilter (YYYY-MM)
  const calendarCells = useMemo(() => {
    const [year, month] = (monthFilter || getTodayDateStr().slice(0, 7)).split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month, 0).getDate();

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ empty: true, key: `pad-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isSunday = new Date(year, month - 1, d).getDay() === 0;
      cells.push({
        empty: false,
        dayNum: d,
        dateStr,
        isSunday,
        summary: dayMap.get(dateStr) || null,
      });
    }
    return cells;
  }, [monthFilter, dayMap]);

  const shiftMonth = (delta) => {
    const [y, m] = (monthFilter || getTodayDateStr().slice(0, 7)).split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    setMonthFilter(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  };

  const statusColorClass = (dayStatus) => {
    switch (dayStatus) {
      case 'all_present':
        return 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400';
      case 'mostly_absent':
        return 'bg-rose-500/20 border-rose-500/50 text-rose-400';
      case 'mixed':
        return 'bg-amber-500/20 border-amber-500/50 text-amber-400';
      case 'cancelled':
        return 'bg-slate-500/20 border-slate-500/40 text-slate-400';
      default:
        return '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & View Bar */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Attendance History</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any date on the calendar to inspect, edit, or mark backdated attendance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewMode === 'calendar'
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" /> Calendar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <List className="w-3.5 h-3.5" /> List
              </button>
            </div>

            {statsData && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    exportAttendanceCSV({ user, stats: statsData, historyDays: historyData.days })
                  }
                  className="btn-secondary text-xs py-2"
                >
                  <FileDown className="w-3.5 h-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportAttendancePDF({ user, stats: statsData })}
                  className="btn-secondary text-xs py-2"
                >
                  <FileDown className="w-3.5 h-3.5" /> PDF
                </button>
              </>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              <Filter className="w-3 h-3" /> Month
            </label>
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="input-field py-2 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Subject
            </label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="input-field py-2 text-xs"
            >
              <option value="ALL" className="bg-white dark:bg-slate-900">
                All Subjects
              </option>
              {historyData.subjects.map((sub) => (
                <option key={sub.subject_code} value={sub.subject_code} className="bg-white dark:bg-slate-900">
                  {sub.subject_code} — {sub.subject_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field py-2 text-xs"
            >
              <option value="ALL" className="bg-white dark:bg-slate-900">
                All Statuses
              </option>
              <option value="present" className="bg-white dark:bg-slate-900">
                Present
              </option>
              <option value="absent" className="bg-white dark:bg-slate-900">
                Absent
              </option>
              <option value="cancelled" className="bg-white dark:bg-slate-900">
                Cancelled
              </option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardSkeleton className="h-64" />
          <CardSkeleton className="h-64" />
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="glass-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="btn-secondary p-2"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="text-base sm:text-lg font-bold font-mono">
              {new Date(`${monthFilter || getTodayDateStr().slice(0, 7)}-01T00:00:00`).toLocaleDateString('en-IN', {
                month: 'long',
                year: 'numeric',
              })}
            </h3>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="btn-secondary p-2"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 text-[11px] font-semibold mb-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> All Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Mixed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Mostly Absent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Cancelled / Holiday
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center mb-2">
            {WEEKDAY_HEADERS.map((h) => (
              <div key={h} className="text-[11px] font-bold uppercase text-slate-400 py-1">
                {h}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {calendarCells.map((cell) => {
              if (cell.empty) {
                return <div key={cell.key} className="h-14 sm:h-20 rounded-xl" />;
              }

              const isToday = cell.dateStr === getTodayDateStr();
              const summary = cell.summary;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => openDateEditor(cell.dateStr)}
                  className={`h-14 sm:h-20 rounded-xl border p-1.5 sm:p-2 flex flex-col items-start justify-between text-left transition-all hover:scale-[1.03] active:scale-95 ${
                    summary
                      ? statusColorClass(summary.dayStatus)
                      : cell.isSunday
                        ? 'bg-slate-100/40 dark:bg-white/[0.02] border-slate-200/50 dark:border-white/[0.04] text-slate-400'
                        : 'bg-white/60 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/[0.08] hover:border-violet-500/40'
                  } ${isToday ? 'ring-2 ring-violet-500' : ''}`}
                >
                  <span className="text-xs sm:text-sm font-mono font-bold">{cell.dayNum}</span>
                  {summary ? (
                    <span className="text-[10px] font-mono font-semibold truncate w-full">
                      {summary.present}P {summary.absent > 0 ? `${summary.absent}A` : ''}
                      {summary.cancelled > 0 ? `${summary.cancelled}C` : ''}
                    </span>
                  ) : cell.isSunday ? (
                    <span className="text-[10px] opacity-60 hidden sm:inline">Off</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* List View */
        <div className="space-y-3">
          {historyData.days.length === 0 ? (
            <div className="glass-card p-8 text-center">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                No saved attendance records match the current filters.
              </p>
              <button
                type="button"
                onClick={() => openDateEditor(getTodayDateStr())}
                className="btn-primary mt-4"
              >
                Mark Today&apos;s Attendance
              </button>
            </div>
          ) : (
            historyData.days.map((day) => (
              <motion.div
                key={day.date}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card p-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-white/[0.06]">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h4 className="text-base font-bold">{formatReadableDate(day.date)}</h4>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusColorClass(
                          day.dayStatus
                        )}`}
                      >
                        {day.dayStatus.replace('_', ' ')}
                      </span>
                    </div>
                    {day.note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Note: {day.note}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openDateEditor(day.date)}
                    className="btn-secondary text-xs py-1.5 self-start sm:self-center"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Day
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3">
                  {day.entries.map((entry) => {
                    const color = getSubjectColor(entry.subject_code);
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${color.dot}`} />
                            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {entry.period_number}
                            </span>
                            <span className="text-xs font-bold truncate">{entry.subject_name}</span>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0 ${
                            entry.status === 'present'
                              ? 'bg-emerald-500/20 text-emerald-500'
                              : entry.status === 'absent'
                                ? 'bg-rose-500/20 text-rose-500'
                                : 'bg-amber-500/20 text-amber-500'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Date Inspect & Edit / Backdate Modal */}
      <AnimatePresence>
        {activeDate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setActiveDate(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-4 bg-white dark:bg-[#0d1326]"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold">{formatReadableDate(activeDate)}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Inspect or update attendance for this date
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDate(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {modalLoading ? (
                <div className="py-10 text-center text-sm text-slate-500">Loading classes...</div>
              ) : modalDay?.isSunday ? (
                <div className="py-8 text-center space-y-2">
                  <Coffee className="w-10 h-10 text-amber-400 mx-auto" />
                  <p className="font-bold">Sunday — Enjoy your day off!</p>
                  <p className="text-xs text-slate-500">No classes scheduled on Sundays.</p>
                </div>
              ) : modalDay?.classes?.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  No classes scheduled for your branch/batch on {modalDay?.dayName}.
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {modalDay?.classes?.map((cls) => {
                      const st = modalStatuses[cls.id];
                      return (
                        <div
                          key={cls.id}
                          className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-xs font-mono text-violet-500 font-bold">
                              Period {cls.period_number} • {cls.time_slot}
                            </p>
                            <p className="text-sm font-bold">{cls.subject_name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {cls.subject_code} • {cls.type}
                            </p>
                          </div>

                          <div className="flex gap-1.5 shrink-0">
                            {[
                              { key: 'present', label: 'P', icon: Check, active: 'bg-emerald-500 text-white' },
                              { key: 'absent', label: 'A', icon: X, active: 'bg-rose-500 text-white' },
                              { key: 'cancelled', label: 'C', icon: Ban, active: 'bg-amber-500 text-slate-950' },
                            ].map((btn) => {
                              const Icon = btn.icon;
                              const isActive = st === btn.key;
                              return (
                                <button
                                  key={btn.key}
                                  type="button"
                                  onClick={() =>
                                    setModalStatuses((prev) => ({
                                      ...prev,
                                      [cls.id]: prev[cls.id] === btn.key ? null : btn.key,
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold border transition-all ${
                                    isActive
                                      ? `${btn.active} border-transparent`
                                      : 'bg-white dark:bg-white/[0.06] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5" /> {btn.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Day Note
                    </label>
                    <input
                      type="text"
                      value={modalNote}
                      onChange={(e) => setModalNote(e.target.value)}
                      placeholder="Optional note (e.g. Holiday - Fest)"
                      className="input-field text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveDate(null)}
                      className="btn-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveModal}
                      disabled={modalSaving}
                      className="btn-primary"
                    >
                      {modalSaving ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {modalSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
