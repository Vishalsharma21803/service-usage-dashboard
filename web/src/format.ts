const whole = new Intl.NumberFormat("en-US");
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const shortDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export const count = (value: number) => whole.format(value);
export const compact = (value: number) => compactNumber.format(value);
export const money = (value: number | null) => (value === null ? "Not recorded" : dollars.format(value));
export const moneyExact = (value: number | null) => (value === null ? "not recorded" : cents.format(value));
export const percent = (value: number | null) => (value === null ? "no data" : `${(value * 100).toFixed(2)}%`);
export const share = (value: number) => `${Math.round(value * 100)}%`;
export const ms = (value: number | null) => (value === null ? "no data" : `${count(Math.round(value))} ms`);

export const day = (date: string) => shortDay.format(new Date(date));
export const dayLong = (date: string) => longDay.format(new Date(date));
export const dayWithWeekday = (date: string) => weekday.format(new Date(date));

/** "17 to 23 Oct", or "28 Sep to 4 Oct" when the months differ. */
export function range(from: string, to: string): string {
  if (from === to) return day(from);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${sameMonth ? Number(from.slice(8)) : day(from)} to ${day(to)}`;
}

/** "up 78%", "down 3%" or "level". */
export function trend(change: number): string {
  const points = Math.round(change * 100);
  if (points === 0) return "level";
  return `${points > 0 ? "up" : "down"} ${Math.abs(points)}%`;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

export function daysInclusive(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
}
