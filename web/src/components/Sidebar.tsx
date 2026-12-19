import { useState } from "react";
import { StatusMark } from "./Status.tsx";

interface Props {
  services: string[];
  worse: Set<string>;
  selected: string | null;
  onSelect: (service: string | null) => void;
}

const STORAGE_KEY = "sidebar";

function startsCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "collapsed";
  } catch {
    return false;
  }
}

/** The service filter: a collapsible list on wide screens, a native select on narrow ones. */
export function Sidebar({ services, worse, selected, onSelect }: Props) {
  const [collapsed, setCollapsed] = useState(startsCollapsed);
  const groups = [
    { title: "Getting worse", members: services.filter((service) => worse.has(service)) },
    { title: "Steady", members: services.filter((service) => !worse.has(service)) },
  ].filter((group) => group.members.length > 0);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "collapsed" : "open");
    } catch {
      // Storage can be blocked. The choice then lasts until the page is closed.
    }
  }

  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <aside className={collapsed ? "sidebar is-collapsed" : "sidebar"}>
      <div className="sidebar-head">
        <p className="brand">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect width="24" height="24" rx="6" />
            <path d="M5 14h3.5l2.5-6 3 9 2-5h3" />
          </svg>
          <span>Morning check</span>
        </p>
        <button type="button" className="icon-button" onClick={toggle} aria-expanded={!collapsed} aria-controls="services" aria-label={toggleLabel} title={toggleLabel}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2.5" />
            <path d={collapsed ? "M7.75 3.75v12.5M11 8l2 2-2 2" : "M7.75 3.75v12.5M13 8l-2 2 2 2"} />
          </svg>
        </button>
      </div>

      <nav id="services" className="service-list" aria-label="Filter by service">
        <button type="button" aria-pressed={selected === null} onClick={() => onSelect(null)} title={collapsed ? "All services" : undefined}>
          <svg className="mark" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M1 1h4v4H1zM7 1h4v4H7zM1 7h4v4H1zM7 7h4v4H7z" />
          </svg>
          <span className="name">All services</span>
          {services.length > 0 && <span className="total">{services.length}</span>}
        </button>
        {groups.map((group) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.members.map((service) => (
                <li key={service}>
                  <button type="button" aria-pressed={selected === service} onClick={() => onSelect(service)} title={collapsed ? service : undefined}>
                    <StatusMark worse={worse.has(service)} />
                    <span className="initials" aria-hidden="true">{service.slice(0, 2)}</span>
                    <span className="name">{service}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>

      <select className="service-select" aria-label="Service" value={selected ?? ""} onChange={(event) => onSelect(event.target.value || null)}>
        <option value="">All services</option>
        {groups.map((group) => (
          <optgroup key={group.title} label={group.title}>
            {group.members.map((service) => (
              <option key={service}>{service}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </aside>
  );
}
