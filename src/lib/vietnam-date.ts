const vietnamOffsetMs = 7 * 60 * 60 * 1000;

// Represent a calendar day at UTC midnight for pickers that return a date without a time.
export function vietnamCalendarDay(value: Date) {
  const day = new Date(value.getTime() + vietnamOffsetMs);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

export function parseCalendarDate(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return;
  return date;
}

export function formatCalendarDate(value: Date) {
  const [year, month, day] = value.toISOString().slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

export function parseVietnamDeadline(value: string) {
  const day = parseCalendarDate(value);
  // A date-only deadline closes at the end of that day in Vietnam.
  return day ? `${day.toISOString().slice(0, 10)}T16:59:59.999Z` : undefined;
}

export function registrationClosed(deadline?: string | null) {
  return !!deadline && Date.parse(deadline) <= Date.now();
}

export function deadlineWithTime(value: string) {
  const local = new Date(Date.parse(value) + vietnamOffsetMs);
  return `${local.toISOString().slice(11, 16)} ngày ${deadlineLabel(value)}`;
}

export function deadlineLabel(value: string) {
  return formatCalendarDate(vietnamCalendarDay(new Date(value)));
}
