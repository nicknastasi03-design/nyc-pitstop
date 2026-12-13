export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6" aria-busy="true" aria-live="polite">
      <div className="h-4 w-40 animate-pulse rounded bg-[var(--c-surface-2)]" />
      <div className="mt-4 h-10 w-3/4 animate-pulse rounded bg-[var(--c-surface-2)]" />
      <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-[var(--c-surface-2)]" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="h-32 animate-pulse rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)]" />
        <div className="h-32 animate-pulse rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)]" />
      </div>
    </div>
  );
}
