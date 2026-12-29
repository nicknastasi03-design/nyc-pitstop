// fetch, for a request that can hang without failing. The first try gets 9 seconds and the second 20.
// After that it throws a message people can read. A search the page itself cancels still ends as an AbortError.
export async function steadyFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const outer = init.signal;
  for (const ms of [9000, 20000]) {
    const c = new AbortController();
    const stop = () => c.abort();
    if (outer?.aborted) stop();
    outer?.addEventListener("abort", stop);
    const t = setTimeout(stop, ms);
    try {
      return await fetch(url, { ...init, signal: c.signal });
    } catch (e) {
      if (outer?.aborted) throw e;
    } finally {
      clearTimeout(t);
      outer?.removeEventListener("abort", stop);
    }
  }
  throw new Error("This is taking too long. Check your connection and try again.");
}
