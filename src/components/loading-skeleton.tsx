/** The loading state: grey blocks in the shape of the page, announced to screen readers. */
export function LoadingSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-4">
      <span className="sr-only">{label}</span>
      <div className="h-9 w-1/2 rounded-lg bg-line" />
      <div className="h-5 w-2/3 rounded bg-line" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl bg-line" />
        ))}
      </div>
      <div className="h-48 rounded-xl bg-line" />
    </div>
  );
}
