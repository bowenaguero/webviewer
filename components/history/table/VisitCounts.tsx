// How many times a page was visited, with the typed share drawn as a bar.
export default function VisitCounts({ visits, typed }: { visits: number; typed: number }) {
  const label = `${visits.toLocaleString()} ${visits === 1 ? 'visit' : 'visits'}`;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="tabular-nums">{label}</span>
      {typed > 0 && (
        <span className="flex items-center gap-2 text-xs text-gray-300">
          <span
            role="img"
            aria-label={`${typed.toLocaleString()} of ${visits.toLocaleString()} typed`}
            className="block h-1.5 w-16 overflow-hidden rounded-full bg-white/10"
          >
            <span className="block h-full rounded-full bg-gray-200" style={{ width: `${(typed / visits) * 100}%` }} />
          </span>
          <span className="tabular-nums">{typed.toLocaleString()} typed</span>
        </span>
      )}
    </span>
  );
}
