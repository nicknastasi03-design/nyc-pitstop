"use client";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center" role="alert">
      <h2 className="dk-display text-2xl font-semibold">Something went wrong</h2>
      <p className="mt-2 text-sm opacity-75">
        {error.message || "Could not load NYC Open Data right now."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-lg bg-black px-4 py-2 text-xs font-bold uppercase tracking-wider text-white"
      >
        Try Again
      </button>
    </div>
  );
}
