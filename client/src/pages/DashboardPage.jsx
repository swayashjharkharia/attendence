import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Flame,
  CalendarCheck2,
  Clock,
  TrendingUp,
  TrendingDown,
  Quote,
  ArrowRight,
  Award,
  Sparkles,
  ShieldCheck,
  Trophy,
  FlaskConical,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import {
  MOTIVATIONAL_QUOTES,
  getSubjectColor,
  getTodayDateStr,
  parseTimeSlotRange,
} from '../lib/constants';
import CircularProgressRing from '../components/CircularProgressRing';
import { CardSkeleton } from '../components/Skeletons';

const BADGE_ICONS = {
  Sparkles,
  ShieldCheck,
  Flame,
  Award,
  Trophy,
  FlaskConical,
};

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatCountdown(ms) {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [todayData, setTodayData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  const todayStr = getTodayDateStr();

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [statsRes, dayRes] = await Promise.all([
          apiRequest('/attendance/stats'),
          apiRequest(`/timetable/day/${todayStr}`),
        ]);
        if (active) {
          setStats(statsRes);
          setTodayData(dayRes);
        }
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
  }, [todayStr, user?.department, user?.section, user?.lab_batch, user?.tutorial_batch]);

  // Live 1-second tick for countdown
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const quote = useMemo(() => {
    const dayIdx = new Date().getDate() % MOTIVATIONAL_QUOTES.length;
    return MOTIVATIONAL_QUOTES[dayIdx];
  }, []);

  const classStatus = useMemo(() => {
    if (!todayData || todayData.isSunday || !todayData.classes?.length) {
      return { type: 'none' };
    }
    for (const cls of todayData.classes) {
      const range = parseTimeSlotRange(cls.time_slot, now);
      if (!range) continue;
      if (now >= range.start && now <= range.end) {
        return {
          type: 'ongoing',
          cls,
          remainingMs: range.end - now,
        };
      }
      if (now < range.start) {
        return {
          type: 'upcoming',
          cls,
          remainingMs: range.start - now,
        };
      }
    }
    return { type: 'done' };
  }, [todayData, now]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <CardSkeleton className="h-44 md:col-span-2" />
          <CardSkeleton className="h-44" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  const overall = stats?.overall || { percentage: 0, present: 0, absent: 0, cancelled: 0, totalHeld: 0, canSkip: 0, mustAttend: 0 };
  const firstName = user?.full_name?.split(' ')[0] || 'Student';
  const todayCount = todayData?.isSunday ? 0 : todayData?.classes?.length || 0;

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Action Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-8 glass-card p-6 sm:p-7 relative overflow-hidden flex flex-col justify-between"
        >
          <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-gradient-to-br from-violet-500/20 to-cyan-500/20 blur-2xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-500 dark:text-cyan-400">
                <Sparkles className="w-3.5 h-3.5" /> {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                {getGreeting()}, {firstName}!
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                {todayData?.isSunday
                  ? 'It is Sunday — recharge and enjoy your day off!'
                  : `You have ${todayCount} ${todayCount === 1 ? 'class' : 'classes'} scheduled today (${user?.department} • Sec ${user?.section}).`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/today')}
              className="btn-primary shrink-0 self-start sm:self-center"
            >
              <CalendarCheck2 className="w-4 h-4" />
              Mark Today
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Live Next Upcoming Class Countdown */}
          <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-white/[0.08]">
            {todayData?.isSunday ? (
              <div className="flex items-center gap-3 text-sm text-amber-500 font-medium">
                <Sun className="w-5 h-5" />
                <span>No classes today — Sunday holiday!</span>
              </div>
            ) : classStatus.type === 'ongoing' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3.5">
                <div className="flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                      Live Now • Period {classStatus.cls.period_number}
                    </p>
                    <p className="text-sm font-bold">
                      {classStatus.cls.subject_name}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        ({classStatus.cls.room})
                      </span>
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Ends in</p>
                  <p className="text-lg font-mono font-bold text-emerald-500">
                    {formatCountdown(classStatus.remainingMs)}
                  </p>
                </div>
              </div>
            ) : classStatus.type === 'upcoming' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-violet-500/10 border border-violet-500/25 rounded-xl p-3.5">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-violet-500 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-violet-500 dark:text-cyan-400">
                      Next Upcoming Class • Period {classStatus.cls.period_number}
                    </p>
                    <p className="text-sm font-bold">
                      {classStatus.cls.subject_name}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        • {classStatus.cls.time_slot} • {classStatus.cls.room}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Starts in</p>
                  <p className="text-lg font-mono font-bold text-violet-500 dark:text-cyan-400">
                    {formatCountdown(classStatus.remainingMs)}
                  </p>
                </div>
              </div>
            ) : classStatus.type === 'done' ? (
              <div className="flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.04] rounded-xl p-3.5">
                <span className="font-medium">All scheduled classes for today have concluded.</span>
                <span className="text-xs font-semibold text-violet-500">
                  {todayData?.isSaved ? 'Today Saved ✓' : 'Remember to mark today!'}
                </span>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No timetable slots found for {user?.department} Sec-{user?.section}.
              </p>
            )}
          </div>
        </motion.div>

        {/* Overall Ring Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onClick={() => navigate('/percentage')}
          className="lg:col-span-4 glass-card-hover p-6 flex flex-col items-center justify-center text-center cursor-pointer"
        >
          <CircularProgressRing percentage={overall.percentage} size={156} strokeWidth={12} label="Attendance" />
          <div className="mt-4">
            {overall.totalHeld === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mark your first class to see analytics
              </p>
            ) : overall.percentage >= 75 ? (
              <p className="text-xs font-semibold text-emerald-500">
                Safe Zone! You can skip up to {overall.canSkip} {overall.canSkip === 1 ? 'class' : 'classes'}.
              </p>
            ) : (
              <p className="text-xs font-semibold text-rose-500">
                Below 75% — Attend next {overall.mustAttend} {overall.mustAttend === 1 ? 'class' : 'classes'}.
              </p>
            )}
          </div>
        </motion.div>
      </div>

      {/* 4 Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div whileHover={{ y: -3 }} className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Today&apos;s Classes
            </span>
            <CalendarCheck2 className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-3xl font-extrabold font-mono mt-2">{todayCount}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {todayData?.isSaved ? 'Attendance marked ✓' : todayCount > 0 ? 'Pending marking' : 'Rest day'}
          </p>
        </motion.div>

        <motion.div whileHover={{ y: -3 }} className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Current Streak
            </span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-3xl font-extrabold font-mono mt-2">
            {stats?.streak || 0} <span className="text-sm font-normal text-slate-400">days</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Consecutive 100% present days
          </p>
        </motion.div>

        <motion.div whileHover={{ y: -3 }} className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Best Subject
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          {stats?.bestSubject ? (
            <>
              <p className="text-lg font-bold truncate mt-2" title={stats.bestSubject.subject_name}>
                {stats.bestSubject.subject_name}
              </p>
              <p className="text-xs font-mono font-bold text-emerald-500 mt-1">
                {stats.bestSubject.percentage}% ({stats.bestSubject.present}/{stats.bestSubject.totalHeld})
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-500 mt-3">No classes logged yet</p>
          )}
        </motion.div>

        <motion.div whileHover={{ y: -3 }} className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Needs Focus
            </span>
            <TrendingDown className="w-4 h-4 text-rose-400" />
          </div>
          {stats?.worstSubject ? (
            <>
              <p className="text-lg font-bold truncate mt-2" title={stats.worstSubject.subject_name}>
                {stats.worstSubject.subject_name}
              </p>
              <p
                className={`text-xs font-mono font-bold mt-1 ${
                  stats.worstSubject.percentage >= 75
                    ? 'text-emerald-500'
                    : stats.worstSubject.percentage >= 65
                      ? 'text-amber-500'
                      : 'text-rose-500'
                }`}
              >
                {stats.worstSubject.percentage}% ({stats.worstSubject.present}/{stats.worstSubject.totalHeld})
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-500 mt-3">No classes logged yet</p>
          )}
        </motion.div>
      </div>

      {/* Bottom Row: Motivational Quote + Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-card p-6 flex flex-col justify-between bg-gradient-to-br from-violet-500/10 via-transparent to-cyan-500/10">
          <div>
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 flex items-center justify-center text-violet-500 mb-4">
              <Quote className="w-4 h-4" />
            </div>
            <p className="text-base sm:text-lg font-semibold leading-relaxed">
              &ldquo;{quote.text}&rdquo;
            </p>
          </div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-4">
            — {quote.author}
          </p>
        </div>

        <div className="lg:col-span-7 glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Award className="w-5 h-5 text-violet-500" /> Achievement Badges
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {stats?.achievements?.filter((a) => a.unlocked).length || 0} / {stats?.achievements?.length || 0} Unlocked
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {(stats?.achievements || []).map((badge) => {
              const Icon = BADGE_ICONS[badge.icon] || Award;
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl p-3 border transition-all ${
                    badge.unlocked
                      ? 'bg-gradient-to-br from-violet-500/15 to-cyan-500/10 border-violet-500/30'
                      : 'bg-slate-100/60 dark:bg-white/[0.02] border-slate-200/70 dark:border-white/[0.05] opacity-55 grayscale'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                        badge.unlocked
                          ? 'bg-violet-500/20 text-violet-500 dark:text-cyan-400'
                          : 'bg-slate-200 dark:bg-white/10 text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-bold truncate">{badge.title}</p>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                    {badge.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick Preview of Today's Subject Tags if available */}
      {!todayData?.isSunday && todayData?.classes?.length > 0 && (
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold">Today&apos;s Schedule Snapshot</h3>
            <button
              type="button"
              onClick={() => navigate('/today')}
              className="text-xs font-semibold text-violet-500 hover:text-violet-400"
            >
              Open Today&apos;s Sheet →
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {todayData.classes.map((cls) => {
              const color = getSubjectColor(cls.subject_code);
              return (
                <span
                  key={cls.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10"
                >
                  <span className={`w-2 h-2 rounded-full ${color.dot}`} />
                  <span className="font-mono text-[11px] opacity-75">{cls.period_number}</span>
                  <span>{cls.subject_name}</span>
                  {cls.status && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] uppercase ${
                        cls.status === 'present'
                          ? 'bg-emerald-500/20 text-emerald-500'
                          : cls.status === 'absent'
                            ? 'bg-rose-500/20 text-rose-500'
                            : 'bg-amber-500/20 text-amber-500'
                      }`}
                    >
                      {cls.status}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
