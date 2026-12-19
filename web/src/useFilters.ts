import { useCallback, useEffect, useState } from "react";

/** null means "not chosen", in which case the server picks the latest 7 days. */
export interface Filters {
  service: string | null;
  from: string | null;
  to: string | null;
}

function read(): Filters {
  const query = new URLSearchParams(window.location.search);
  return { service: query.get("service"), from: query.get("from"), to: query.get("to") };
}

/** Keeps the filters in the address bar, so a view can be shared and Back works. */
export function useFilters(): [Filters, (change: Partial<Filters>) => void] {
  const [filters, setFilters] = useState(read);

  useEffect(() => {
    // In-page links also fire this event. Keep the same object then, so nothing reloads.
    const onBack = () =>
      setFilters((current) => {
        const next = read();
        const same = next.service === current.service && next.from === current.from && next.to === current.to;
        return same ? current : next;
      });
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  const update = useCallback((change: Partial<Filters>) => {
    const next = { ...read(), ...change };
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(next)) if (value) query.set(name, value);
    window.history.pushState(null, "", query.size ? `?${query}` : window.location.pathname);
    setFilters(next);
  }, []);

  return [filters, update];
}
