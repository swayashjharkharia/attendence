import { motion } from 'framer-motion';

export default function CircularProgressRing({
  percentage = 0,
  size = 160,
  strokeWidth = 12,
  label = 'Overall',
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = circumference - (clamped / 100) * circumference;

  const colorClass =
    clamped >= 75
      ? 'stroke-emerald-400'
      : clamped >= 65
        ? 'stroke-amber-400'
        : 'stroke-rose-500';

  const glowColor =
    clamped >= 75
      ? 'drop-shadow(0 0 10px rgba(52, 211, 153, 0.45))'
      : clamped >= 65
        ? 'drop-shadow(0 0 10px rgba(251, 191, 36, 0.45))'
        : 'drop-shadow(0 0 10px rgba(244, 63, 94, 0.45))';

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          strokeWidth={strokeWidth}
          className="stroke-slate-200 dark:stroke-white/10"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className={colorClass}
          style={{ filter: glowColor }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-extrabold tracking-tight font-mono">
          {percentage.toFixed(1)}%
        </span>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider mt-0.5">
          {label}
        </span>
      </div>
    </div>
  );
}
