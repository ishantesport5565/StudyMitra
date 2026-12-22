export default function GlobalLoading() {
  return (
    <div className="studio-bg min-h-screen px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-5 animate-pulse">
        <div className="h-9 w-56 rounded-xl bg-slate-200/80 dark:bg-slate-800/80" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-32 rounded-2xl bg-white/70 shadow-sm dark:bg-slate-900/70" />
          <div className="h-32 rounded-2xl bg-white/70 shadow-sm dark:bg-slate-900/70" />
          <div className="h-32 rounded-2xl bg-white/70 shadow-sm dark:bg-slate-900/70" />
        </div>
        <div className="h-64 rounded-2xl bg-white/70 shadow-sm dark:bg-slate-900/70" />
      </div>
    </div>
  );
}
