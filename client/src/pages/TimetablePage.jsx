import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, MapPin, User, Utensils, CalendarDays, AlertTriangle, Coffee } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PERIOD_TIMES, getSubjectColor } from '../lib/constants';
import { ListSkeleton } from '../components/Skeletons';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function TimetablePage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const todayWeekday = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const [selectedDay, setSelectedDay] = useState(
    DAYS.includes(todayWeekday) ? todayWeekday : 'Monday'
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiRequest('/timetable');
        if (active) setData(res);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.department, user?.section, user?.lab_batch, user?.tutorial_batch]);

  const dayClasses = data?.schedule?.[selectedDay] || [];
  const morningClasses = dayClasses.filter((c) => c.period_order <= 4);
  const afternoonClasses = dayClasses.filter((c) => c.period_order >= 5);

  const renderClassCard = (cls) => {
    const color = getSubjectColor(cls.subject_code);
    return (
      <motion.div
        key={cls.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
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
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-white/[0.07]">
              {cls.type} {cls.batch !== 'All' ? `• ${cls.batch}` : ''}
            </span>
          </div>
          <h4 className="text-base font-bold">{cls.subject_name}</h4>
          <div className="flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5" /> {cls.faculty}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> {cls.room}
            </span>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Period Timings */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-violet-500" /> Weekly Timetable
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Filtered for {user?.department} • Section {user?.section} • Lab {user?.lab_batch} • Tutorial {user?.tutorial_batch}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 self-start">
            <Coffee className="w-3.5 h-3.5" /> Sunday: Day Off
          </span>
        </div>

        {/* Period Timing Strip */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
          {PERIOD_TIMES.map((p) => (
            <span
              key={p.label}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono ${
                p.label === 'Lunch'
                  ? 'bg-amber-500/15 text-amber-500 font-bold'
                  : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300'
              }`}
            >
              {p.label}: {p.time}
            </span>
          ))}
        </div>
      </div>

      {loading ? (
        <ListSkeleton count={4} />
      ) : !data?.hasTimetableData ? (
        <div className="glass-card p-8 text-center max-w-xl mx-auto">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold">
            No timetable entries found for {user?.department} Sec-{user?.section}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Sample data is currently seeded for{' '}
            {data?.availableDepartments?.map((d) => `${d.department} Sec-${d.section}`).join(', ')}.
            You can import your branch&apos;s Excel timetable into{' '}
            <code className="font-mono text-xs bg-slate-200 dark:bg-white/10 px-1.5 py-0.5 rounded">
              server/seed/timetable.json
            </code>{' '}
            and run <code className="font-mono text-xs">npm run seed</code>, or switch branch in Profile to preview.
          </p>
          <Link to="/profile" className="btn-primary mt-5 inline-flex">
            Go to Profile
          </Link>
        </div>
      ) : (
        <>
          {/* Day Selector Tabs */}
          <div className="flex overflow-x-auto gap-2 pb-1">
            {DAYS.map((day) => {
              const count = data?.schedule?.[day]?.length || 0;
              const isSelected = selectedDay === day;
              const isToday = day === todayWeekday;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all flex items-center gap-2 border ${
                    isSelected
                      ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white border-transparent shadow-glow'
                      : 'glass-card text-slate-600 dark:text-slate-300 hover:border-violet-500/40'
                  }`}
                >
                  <span>{day}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-white/10'
                    }`}
                  >
                    {count}
                  </span>
                  {isToday && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Today" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Schedule */}
          {dayClasses.length === 0 ? (
            <div className="glass-card p-8 text-center text-sm text-slate-500">
              No classes scheduled on {selectedDay} for your batch.
            </div>
          ) : (
            <div className="space-y-3">
              {morningClasses.map(renderClassCard)}

              {morningClasses.length > 0 && afternoonClasses.length > 0 && (
                <div className="flex items-center gap-3 py-2 px-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs font-bold">
                  <Utensils className="w-4 h-4" />
                  <span>Lunch Break • 12:50 – 2:20</span>
                </div>
              )}

              {afternoonClasses.map(renderClassCard)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
