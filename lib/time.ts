// Kenya is UTC+3 all year, with no daylight saving.
const TZ = "Africa/Nairobi";

export const BOOKING_WINDOW_DAYS = 60;
export const CUTOFF_MINUTES = 30;

export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function inBookingWindow(date: string): boolean {
  return isValidDate(date) && date >= today() && date <= addDays(today(), BOOKING_WINDOW_DAYS);
}

export function departureAt(date: string, time: string): Date {
  return new Date(`${date}T${time.slice(0, 5)}:00+03:00`);
}

/** Bookings close shortly before the bus leaves. */
export function isOpen(date: string, time: string): boolean {
  return inBookingWindow(date) && departureAt(date, time).getTime() - Date.now() > CUTOFF_MINUTES * 60_000;
}

export function arrival(date: string, time: string, durationMin: number) {
  const at = new Date(departureAt(date, time).getTime() + durationMin * 60_000);
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(at);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(at);
  return { clock, laterDay: day === date ? null : formatShortDate(day) };
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatShortDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
    .format(new Date(`${date}T00:00:00Z`));
}

export function formatDateTime(at: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" }).format(at);
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
}
