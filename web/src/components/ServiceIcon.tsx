import { Bell, BookText, Box, ChartColumn, CreditCard, Globe, Image, KeyRound, Search, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "auth-api": KeyRound,
  ledger: BookText,
  "media-resize": Image,
  notifications: Bell,
  "payments-api": CreditCard,
  reports: ChartColumn,
  search: Search,
  "web-gateway": Globe,
};

/** A service added to the data later gets the plain box until it has an icon of its own. */
export function ServiceIcon({ service }: { service: string }) {
  const Icon = ICONS[service] ?? Box;
  return <Icon className="service-icon" size={18} strokeWidth={1.75} aria-hidden="true" />;
}
