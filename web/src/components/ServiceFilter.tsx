import { StatusMark } from "./Status.tsx";

interface Props {
  services: string[];
  worse: Set<string>;
  selected: string | null;
  onSelect: (service: string | null) => void;
}

/** A list in the sidebar on wide screens, and a native select on narrow ones. */
export function ServiceFilter({ services, worse, selected, onSelect }: Props) {
  const ordered = [...services].sort((a, b) => Number(worse.has(b)) - Number(worse.has(a)) || a.localeCompare(b));

  return (
    <>
      <nav className="service-list" aria-label="Filter by service">
        <h2>Services</h2>
        <ul>
          <li>
            <button type="button" aria-pressed={selected === null} onClick={() => onSelect(null)}>
              All services
            </button>
          </li>
          {ordered.map((service) => (
            <li key={service}>
              <button type="button" aria-pressed={selected === service} onClick={() => onSelect(service)}>
                <StatusMark worse={worse.has(service)} />
                {service}
                {worse.has(service) && <span className="visually-hidden">, getting worse</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <label className="service-select">
        <span>Service</span>
        <select value={selected ?? ""} onChange={(event) => onSelect(event.target.value || null)}>
          <option value="">All services</option>
          {ordered.map((service) => (
            <option key={service} value={service}>
              {service}
              {worse.has(service) ? " (getting worse)" : ""}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
