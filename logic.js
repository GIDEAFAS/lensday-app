// Pure date and schedule logic without DOM access, shared by the app and the tests.

export const LENSES = Object.freeze(['L', 'R']);
export const REASONS = Object.freeze(['start', 'replaced', 'broken', 'lost', 'other']);
export const LANGS = Object.freeze(['auto', 'en', 'nl']);
export const DEFAULT_SETTINGS = Object.freeze({ lifespanDays: 30, reminderTime: '08:00', lang: 'auto' });
export const MAX_LIFESPAN_DAYS = 365;
export const SOON_DAYS = 3;
export const REMINDER_DURATION_MINUTES = 15;

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isISODate(value) {
  const match = typeof value === 'string' ? ISO_DATE.exec(value) : null;
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isTime(value) {
  return typeof value === 'string' && TIME.test(value);
}

export function isLifespan(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_LIFESPAN_DAYS;
}

// Calendar days are counted on UTC day numbers so daylight saving time can never shift a date.
function toDayNumber(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

function fromDayNumber(dayNumber) {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(iso, days) {
  return fromDayNumber(toDayNumber(iso) + days);
}

export function daysBetween(fromIso, toIso) {
  return toDayNumber(toIso) - toDayNumber(fromIso);
}

export function localISODate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Returns the lenses in a fixed order (left, right) without duplicates or unknown values. */
export function sortLenses(lenses) {
  return LENSES.filter((lens) => lenses.includes(lens));
}

/** The current lens of an eye is the one from the most recent history entry for that eye. */
export function lensStart(history, lens) {
  let latest = null;
  for (const entry of history) {
    if (entry.lenses.includes(lens) && (latest === null || entry.date > latest)) latest = entry.date;
  }
  return latest;
}

export function lensStatus(history, lens, settings, today) {
  const start = lensStart(history, lens);
  if (!start) return null;
  const due = addDays(start, settings.lifespanDays);
  const daysLeft = daysBetween(today, due);
  let level = 'ok';
  if (daysLeft < 0) level = 'overdue';
  else if (daysLeft === 0) level = 'due';
  else if (daysLeft <= SOON_DAYS) level = 'soon';
  const remaining = Math.min(1, Math.max(0, daysLeft / settings.lifespanDays));
  return { lens, start, due, daysLeft, level, remaining };
}

/** Groups the lenses that have to be replaced on the same day, earliest day first. */
export function changeGroups(statuses) {
  const byDate = new Map();
  for (const status of statuses) {
    if (!status) continue;
    byDate.set(status.due, [...(byDate.get(status.due) ?? []), status.lens]);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, lenses]) => ({ date, lenses: sortLenses(lenses) }));
}

/**
 * Compares the planned lens changes with the reminders the user put in their calendar.
 * `upcoming`: future changes, flagged when a calendar reminder already covers them.
 * `outdated`: future calendar reminders that (partly) no longer match a planned change;
 * `stillDue` lists the lenses for which the reminder is still correct. A reminder for today
 * is never outdated: it did its job, even if the lenses were already replaced.
 */
export function reminderOverview(groups, reminders, today) {
  const upcoming = groups
    .filter((group) => group.date > today)
    .map((group) => ({
      ...group,
      added: reminders.some(
        (reminder) => reminder.date === group.date && group.lenses.every((lens) => reminder.lenses.includes(lens)),
      ),
    }));
  const dueByLens = new Map(groups.flatMap((group) => group.lenses.map((lens) => [lens, group.date])));
  const outdated = reminders
    .filter((reminder) => reminder.date > today)
    .map((reminder) => ({ ...reminder, stillDue: reminder.lenses.filter((lens) => dueByLens.get(lens) === reminder.date) }))
    .filter((reminder) => reminder.stillDue.length < reminder.lenses.length);
  return { upcoming, outdated };
}

export function addReminder(reminders, date, lenses) {
  const existing = reminders.find((reminder) => reminder.date === date);
  const merged = sortLenses([...(existing?.lenses ?? []), ...lenses]);
  return [...reminders.filter((reminder) => reminder !== existing), { date, lenses: merged }];
}

/** After the user saw an outdated reminder, keep it only for the lenses it is still correct for. */
export function acknowledgeReminder(reminders, date, stillDue) {
  return reminders
    .map((reminder) => (reminder.date === date ? { date, lenses: sortLenses(stillDue) } : reminder))
    .filter((reminder) => reminder.lenses.length > 0);
}

export function pruneReminders(reminders, today) {
  return reminders.filter((reminder) => reminder.date >= today);
}

export function sortHistory(history) {
  return [...history].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

function calendarStamp(isoDate, totalMinutes) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${isoDate.replaceAll('-', '')}T${pad(Math.floor(totalMinutes / 60))}${pad(totalMinutes % 60)}00`;
}

/** Start and end of the reminder event as local times (Google Calendar `dates` format). */
export function reminderTimes(date, time, durationMinutes = REMINDER_DURATION_MINUTES) {
  const [hours, minutes] = time.split(':').map(Number);
  const startMinutes = hours * 60 + minutes;
  const endTotal = startMinutes + durationMinutes;
  return {
    start: calendarStamp(date, startMinutes),
    end: calendarStamp(addDays(date, Math.floor(endTotal / MINUTES_PER_DAY)), endTotal % MINUTES_PER_DAY),
  };
}

/**
 * Link that opens Google Calendar with a prefilled event. The `render` form is used because it
 * is the one that reaches the event editor in the Google Calendar app on Android.
 */
export function googleCalendarUrl({ title, details, date, time, timeZone }) {
  const { start, end } = reminderTimes(date, time);
  const params = [
    ['action', 'TEMPLATE'],
    ['text', title],
    ['details', details],
    ['crm', 'AVAILABLE'],
  ];
  if (timeZone) params.push(['ctz', timeZone]);
  const query = params.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&');
  return `https://calendar.google.com/calendar/render?${query}&dates=${start}/${end}`;
}

function isLensList(lenses) {
  return Array.isArray(lenses) && lenses.length > 0 && lenses.every((lens) => LENSES.includes(lens));
}

function isEntry(entry) {
  return (
    entry !== null &&
    typeof entry === 'object' &&
    typeof entry.id === 'string' &&
    isISODate(entry.date) &&
    isLensList(entry.lenses) &&
    REASONS.includes(entry.reason)
  );
}

export function createEntry({ date, lenses, reason }, { id, createdAt }) {
  return { id, date, lenses: sortLenses(lenses), reason, createdAt };
}

/** Turns whatever was stored (possibly old or corrupt data) into a valid state object. */
export function sanitizeState(raw) {
  const state = { version: 1, settings: { ...DEFAULT_SETTINGS }, history: [], reminders: [] };
  if (!raw || typeof raw !== 'object') return state;

  const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  if (isLifespan(settings.lifespanDays)) state.settings.lifespanDays = settings.lifespanDays;
  if (isTime(settings.reminderTime)) state.settings.reminderTime = settings.reminderTime;
  if (LANGS.includes(settings.lang)) state.settings.lang = settings.lang;

  if (Array.isArray(raw.history)) {
    state.history = raw.history.filter(isEntry).map((entry) => ({
      id: entry.id,
      date: entry.date,
      lenses: sortLenses(entry.lenses),
      reason: entry.reason,
      createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : '',
    }));
  }

  if (Array.isArray(raw.reminders)) {
    state.reminders = raw.reminders
      .filter((reminder) => reminder && isISODate(reminder.date) && isLensList(reminder.lenses))
      .map((reminder) => ({ date: reminder.date, lenses: sortLenses(reminder.lenses) }));
  }
  return state;
}
