const STATUS_STYLES = {
  UP: {
    wrapper: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500 animate-pulse',
    label: 'UP',
  },
  SLOW: {
    wrapper: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500 animate-pulse',
    label: 'SLOW',
  },
  DOWN: {
    wrapper: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
    label: 'DOWN',
  },
  PENDING: {
    wrapper: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
    label: 'PENDING',
  },
};

export default function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.PENDING;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.wrapper}`}
    >
      <span className={`h-2 w-2 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}