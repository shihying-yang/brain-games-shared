export const DEFAULT_TIMEZONE = "America/New_York";

/** Convert an already-derived local date (YYYY-MM-DD) to its Sunday week key. */
export function localWeekKeyFromDateKey(localDate) {
  if (typeof localDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(localDate)) {
    throw new RangeError("INVALID_LOCAL_DATE");
  }
  const date = new Date(`${localDate}T00:00:00.000Z`);
  if (date.toISOString().slice(0, 10) !== localDate) throw new RangeError("INVALID_LOCAL_DATE");
  date.setUTCDate(date.getUTCDate() - date.getUTCDay());
  return date.toISOString().slice(0, 10);
}

export function localDateKey(date = new Date(), timezone = DEFAULT_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

/** Returns the Sunday that starts the local calendar week (YYYY-MM-DD). */
export function localWeekKey(date = new Date(), timezone = DEFAULT_TIMEZONE) {
  return localWeekKeyFromDateKey(localDateKey(date, timezone));
}
