export function CardSkeleton({ className = 'h-32' }) {
  return (
    <div className={`glass-card p-5 animate-pulse ${className}`}>
      <div className="h-4 w-1/3 bg-slate-200 dark:bg-white/10 rounded-lg mb-3" />
      <div className="h-8 w-1/2 bg-slate-200 dark:bg-white/10 rounded-lg mb-2" />
      <div className="h-3 w-2/3 bg-slate-200 dark:bg-white/5 rounded-lg" />
    </div>
  );
}

export function ListSkeleton({ count = 4 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="glass-card p-5 animate-pulse flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-24 bg-slate-200 dark:bg-white/10 rounded-md" />
            <div className="h-5 w-56 bg-slate-200 dark:bg-white/10 rounded-md" />
            <div className="h-3 w-40 bg-slate-200 dark:bg-white/5 rounded-md" />
          </div>
          <div className="flex gap-2">
            <div className="h-10 w-24 bg-slate-200 dark:bg-white/10 rounded-xl" />
            <div className="h-10 w-24 bg-slate-200 dark:bg-white/10 rounded-xl" />
            <div className="h-10 w-24 bg-slate-200 dark:bg-white/10 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
