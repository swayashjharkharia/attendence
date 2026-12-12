import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  TrendingUp,
  BookOpen,
  LayoutGrid,
  Table2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { getSubjectColor } from '../lib/constants';
import { exportAttendanceCSV, exportAttendancePDF } from '../lib/exportReport';
import CircularProgressRing from '../components/CircularProgressRing';
import { CardSkeleton } from '../components/Skeletons';

const PIE_COLORS = ['#10b981', '#f43f5e', '#f59e0b'];

export default function PercentagePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overall'); // 'overall' | 'subjects'
  const [subjectLayout, setSubjectLayout] = useState('cards'); // 'cards' | 'table'
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiRequest('/attendance/stats');
        if (active) setStats(res);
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

  if (loading) {
    return (
      <div className="space-y-5">
        <CardSkeleton className="h-24" />
        <div className="grid md:grid-cols-2 gap-5">
          <CardSkeleton className="h-72" />
          <CardSkeleton className="h-72" />
        </div>
      </div>
    );
  }

  const overall = stats?.overall || {
    present: 0,
    absent: 0,
    cancelled: 0,
    totalHeld: 0,
    percentage: 0,
    canSkip: 0,
    mustAttend: 0,
  };

  const pieData = [
    { name: 'Present', value: overall.present },
    { name: 'Absent', value: overall.absent },
    { name: 'Cancelled', value: overall.cancelled },
  ].filter((d) => d.value > 0);

  const badgeStyle = (pct, held) => {
    if (held === 0) return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
    if (pct >= 75) return 'text-emerald-500 bg-emerald-500/15 border-emerald-500/30';
    if (pct >= 65) return 'text-amber-500 bg-amber-500/15 border-amber-500/30';
    return 'text-rose-500 bg-rose-500/15 border-rose-500/30';
  };

  const barColor = (pct, held) => {
    if (held === 0) return 'bg-slate-400';
    if (pct >= 75) return 'bg-gradient-to-r from-emerald-500 to-teal-400';
    if (pct >= 65) return 'bg-gradient-to-r from-amber-500 to-yellow-400';
    return 'bg-gradient-to-r from-rose-600 to-pink-500';
  };

  return (
    <div className="space-y-6">
      {/* Warning Banner if below 75% */}
      {overall.totalHeld > 0 && overall.percentage < 75 && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl p-4 sm:p-5 bg-rose-500/15 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-rose-500 dark:text-rose-300">
                Attendance Warning: Below 75% Criteria ({overall.percentage}%)
              </h3>
              <p className="text-xs sm:text-sm text-rose-700 dark:text-rose-200/80 mt-0.5">
                You must attend the next <strong>{overall.mustAttend}</strong> consecutive{' '}
                {overall.mustAttend === 1 ? 'class' : 'classes'} without any absences to reach 75%.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Header + Tabs + Export */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] self-start">
          <button
            type="button"
            onClick={() => setTab('overall')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              tab === 'overall'
                ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Overall Overview
          </button>
          <button
            type="button"
            onClick={() => setTab('subjects')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              tab === 'subjects'
                ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Subject-wise ({stats?.subjects?.length || 0})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportAttendanceCSV({ user, stats })}
            className="btn-secondary text-xs py-2"
          >
            <FileDown className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => exportAttendancePDF({ user, stats })}
            className="btn-primary text-xs py-2"
          >
            <FileDown className="w-3.5 h-3.5" /> Export PDF
          </button>
        </div>
      </div>

      {tab === 'overall' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Ring + Smart Skip/Attend Card */}
            <div className="lg:col-span-6 glass-card p-6 flex flex-col sm:flex-row items-center gap-6">
              <CircularProgressRing percentage={overall.percentage} size={170} strokeWidth={13} label="Overall" />

              <div className="flex-1 space-y-3 text-center sm:text-left">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl p-3 bg-slate-100/80 dark:bg-white/[0.04]">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Classes Held</p>
                    <p className="text-xl font-extrabold font-mono">{overall.totalHeld}</p>
                  </div>
                  <div className="rounded-xl p-3 bg-emerald-500/10">
                    <p className="text-[11px] text-emerald-500 font-semibold">Present</p>
                    <p className="text-xl font-extrabold font-mono text-emerald-500">{overall.present}</p>
                  </div>
                  <div className="rounded-xl p-3 bg-rose-500/10">
                    <p className="text-[11px] text-rose-500 font-semibold">Absent</p>
                    <p className="text-xl font-extrabold font-mono text-rose-500">{overall.absent}</p>
                  </div>
                  <div className="rounded-xl p-3 bg-amber-500/10">
                    <p className="text-[11px] text-amber-500 font-semibold">Cancelled</p>
                    <p className="text-xl font-extrabold font-mono text-amber-500">{overall.cancelled}</p>
                  </div>
                </div>

                {overall.totalHeld > 0 && (
                  <div
                    className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 ${
                      overall.percentage >= 75
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {overall.percentage >= 75 ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          You can skip <strong>{overall.canSkip}</strong>{' '}
                          {overall.canSkip === 1 ? 'class' : 'classes'} while staying at 75%.
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          Attend next <strong>{overall.mustAttend}</strong>{' '}
                          {overall.mustAttend === 1 ? 'class' : 'classes'} to reach 75%.
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Donut Chart */}
            <div className="lg:col-span-6 glass-card p-6 flex flex-col">
              <h3 className="text-base font-bold mb-1">Distribution Breakdown</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Cancelled classes are tracked separately and excluded from percentage.
              </p>
              {pieData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-12">
                  Mark classes on the Today page to visualize your breakdown.
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {pieData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={
                              entry.name === 'Present'
                                ? PIE_COLORS[0]
                                : entry.name === 'Absent'
                                  ? PIE_COLORS[1]
                                  : PIE_COLORS[2]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: 'rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="flex justify-center gap-5 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Present
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Absent
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Cancelled
                </span>
              </div>
            </div>
          </div>

          {/* Trend Line Chart */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-cyan-400" /> Attendance Trend Over Time
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cumulative attendance percentage progression across saved dates
                </p>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-500 font-bold">
                Target: 75%
              </span>
            </div>

            {!stats?.trend || stats.trend.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-sm text-slate-500">
                Save attendance for at least one day to view your trend chart.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.trend} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pctGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} unit="%" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativePct"
                      name="Cumulative %"
                      stroke="#8b5cf6"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#pctGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Subject-wise Tab */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Color coding: Green ≥ 75% • Yellow 65–75% • Red &lt; 65%
            </p>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setSubjectLayout('cards')}
                className={`p-1.5 rounded-lg ${
                  subjectLayout === 'cards' ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white' : 'text-slate-400'
                }`}
                aria-label="Card view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSubjectLayout('table')}
                className={`p-1.5 rounded-lg ${
                  subjectLayout === 'table' ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white' : 'text-slate-400'
                }`}
                aria-label="Table view"
              >
                <Table2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {stats?.subjects?.length === 0 ? (
            <div className="glass-card p-8 text-center text-sm text-slate-500">
              <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-60" />
              No subjects found for your current branch & section.
            </div>
          ) : subjectLayout === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {stats.subjects.map((sub) => {
                const color = getSubjectColor(sub.subject_code);
                return (
                  <motion.div
                    key={sub.subject_code}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass-card p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${color.dot}`} />
                          <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                            {sub.subject_code} • {sub.type}
                          </span>
                        </div>
                        <h4 className="text-base font-bold truncate mt-0.5">{sub.subject_name}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{sub.faculty}</p>
                      </div>

                      <span
                        className={`px-3 py-1 rounded-xl text-sm font-mono font-extrabold border shrink-0 ${badgeStyle(
                          sub.percentage,
                          sub.totalHeld
                        )}`}
                      >
                        {sub.totalHeld > 0 ? `${sub.percentage}%` : '—'}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, sub.percentage)}%` }}
                        transition={{ duration: 0.7 }}
                        className={`h-full rounded-full ${barColor(sub.percentage, sub.totalHeld)}`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex gap-3 font-mono">
                        <span className="text-emerald-500 font-bold">P: {sub.present}</span>
                        <span className="text-rose-500 font-bold">A: {sub.absent}</span>
                        <span className="text-amber-500 font-bold">C: {sub.cancelled}</span>
                        <span className="text-slate-500">Held: {sub.totalHeld}</span>
                      </div>

                      {sub.totalHeld > 0 && (
                        <span
                          className={`font-semibold ${
                            sub.percentage >= 75 ? 'text-emerald-500' : 'text-rose-500'
                          }`}
                        >
                          {sub.percentage >= 75
                            ? `Can skip ${sub.canSkip}`
                            : `Attend next ${sub.mustAttend}`}
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="glass-card overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-white/10 text-xs uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="p-4">Subject</th>
                    <th className="p-4">Present</th>
                    <th className="p-4">Absent</th>
                    <th className="p-4">Cancelled</th>
                    <th className="p-4">Held</th>
                    <th className="p-4">%</th>
                    <th className="p-4">75% Advisor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                  {stats.subjects.map((sub) => (
                    <tr key={sub.subject_code} className="hover:bg-slate-100/50 dark:hover:bg-white/[0.02]">
                      <td className="p-4">
                        <p className="font-bold">{sub.subject_name}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          {sub.subject_code} • {sub.type}
                        </p>
                      </td>
                      <td className="p-4 font-mono font-bold text-emerald-500">{sub.present}</td>
                      <td className="p-4 font-mono font-bold text-rose-500">{sub.absent}</td>
                      <td className="p-4 font-mono font-bold text-amber-500">{sub.cancelled}</td>
                      <td className="p-4 font-mono">{sub.totalHeld}</td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${badgeStyle(
                            sub.percentage,
                            sub.totalHeld
                          )}`}
                        >
                          {sub.totalHeld > 0 ? `${sub.percentage}%` : '—'}
                        </span>
                      </td>
                      <td className="p-4 text-xs font-semibold">
                        {sub.totalHeld === 0 ? (
                          <span className="text-slate-400">No data</span>
                        ) : sub.percentage >= 75 ? (
                          <span className="text-emerald-500">Can skip {sub.canSkip}</span>
                        ) : (
                          <span className="text-rose-500">Must attend {sub.mustAttend}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
