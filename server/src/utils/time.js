const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Current date ("YYYY-MM-DD") and time ("HH:mm") in the salon's time zone.
 * Dates and slots are stored as zero-padded strings, so plain string
 * comparison orders them correctly.
 */
function nowInSalon() {
  // Required lazily so models can import the regexes without loading env
  const { salonTz } = require('../config/env');
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: salonTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** Is (date, slot) strictly in the future? */
function isFutureSlot(date, slot) {
  const now = nowInSalon();
  return date > now.date || (date === now.date && slot > now.time);
}

/** Mongo filter matching appointments whose start is in the future */
function upcomingFilter() {
  const now = nowInSalon();
  return { $or: [{ date: { $gt: now.date } }, { date: now.date, slot: { $gt: now.time } }] };
}

/** Mongo filter matching appointments whose start is now or in the past */
function pastFilter() {
  const now = nowInSalon();
  return { $or: [{ date: { $lt: now.date } }, { date: now.date, slot: { $lte: now.time } }] };
}

/** Checks a "YYYY-MM-DD" string is a real calendar date (rejects 2025-02-30) */
function isRealDate(str) {
  if (!DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

module.exports = { DATE_RE, TIME_RE, nowInSalon, isFutureSlot, upcomingFilter, pastFilter, isRealDate };
