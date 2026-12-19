import { LayoutGrid } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import { ServiceIcon } from "./ServiceIcon.tsx";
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
  const [hint, setHint] = useState<{ text: string; top: number } | null>(null);
  const groups = [
    { title: "Getting worse", members: services.filter((service) => worse.has(service)) },
    { title: "Steady", members: services.filter((service) => !worse.has(service)) },
  ].filter((group) => group.members.length > 0);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    setHint(null);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "collapsed" : "open");
    } catch {
      // Storage can be blocked. The choice then lasts until the page is closed.
    }
  }

  /** Names an icon while the sidebar is collapsed. It sits outside the list, which would clip it. */
  const hintFor = (text: string) => {
    if (!collapsed) return {};
    const show = (event: SyntheticEvent<HTMLElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      setHint({ text, top: box.top + box.height / 2 });
    };
    const hide = () => setHint(null);
    return { onMouseEnter: show, onFocus: show, onMouseLeave: hide, onBlur: hide };
  };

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
        <button type="button" className="icon-button" onClick={toggle} aria-expanded={!collapsed} aria-controls="services" aria-label={toggleLabel} {...hintFor(toggleLabel)}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2.5" />
            <path d={collapsed ? "M7.75 3.75v12.5M11 8l2 2-2 2" : "M7.75 3.75v12.5M13 8l-2 2 2 2"} />
          </svg>
        </button>
      </div>

      <nav id="services" className="service-list" aria-label="Filter by service" onScroll={() => setHint(null)}>
        <button type="button" aria-pressed={selected === null} onClick={() => onSelect(null)} {...hintFor("All services")}>
          <LayoutGrid className="service-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="name">All services</span>
          {services.length > 0 && <span className="total">{services.length}</span>}
        </button>
        {groups.map((group) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.members.map((service) => (
                <li key={service}>
                  <button type="button" aria-pressed={selected === service} onClick={() => onSelect(service)} {...hintFor(worse.has(service) ? `${service}, getting worse` : service)}>
                    <ServiceIcon service={service} />
                    <span className="name">{service}</span>
                    <StatusMark worse={worse.has(service)} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>

      {hint && (
        <p className="hint" style={{ top: hint.top }} aria-hidden="true">
          {hint.text}
        </p>
      )}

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
