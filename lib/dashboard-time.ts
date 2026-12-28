/** Format an absolute API timestamp in the viewer's local time zone. */
export function formatDashboardTime(value: string | null | undefined, timeOnly = false) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "\u2014";
  const time: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", second: "2-digit" };
  return timeOnly
    ? date.toLocaleTimeString(undefined, time)
    : date.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", ...time, timeZoneName: "short" });
}
