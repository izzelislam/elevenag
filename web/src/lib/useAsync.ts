import { useCallback, useEffect, useRef, useState } from "react";

/** Fetch sederhana dengan reload & polling opsional. */
export function useFetch<T>(fn: () => Promise<T>, deps: unknown[] = [], pollMs?: (data: T | null) => number | false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const pollRef = useRef(pollMs);
  pollRef.current = pollMs;

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try { setData(await fnRef.current()); setError(null); }
    catch (e) { setError(e as Error); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let stop = false;
    const tick = () => {
      const ms = pollRef.current?.(data);
      if (!ms || stop) return;
      t = setTimeout(async () => { await load(true); tick(); }, ms);
    };
    tick();
    return () => { stop = true; clearTimeout(t); };
  }, [data, load]);

  return { data, error, loading, reload: () => load(true), setData };
}
