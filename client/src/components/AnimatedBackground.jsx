export default function AnimatedBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      {/* Base subtle grid */}
      <div
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Violet orb */}
      <div className="animate-float-slow absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full bg-violet-500/20 dark:bg-violet-600/20 blur-[120px]" />

      {/* Cyan orb */}
      <div className="animate-float-slower absolute top-1/3 -right-32 w-[420px] h-[420px] rounded-full bg-cyan-400/20 dark:bg-cyan-500/15 blur-[120px]" />

      {/* Bottom indigo glow */}
      <div className="animate-float-slow absolute -bottom-40 left-1/3 w-[500px] h-[500px] rounded-full bg-indigo-500/15 dark:bg-fuchsia-600/10 blur-[130px]" />
    </div>
  );
}
