'use strict';

/**
 * Get today's date as YYYY-MM-DD in UTC.
 */
function todayUTC() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Get yesterday's date as YYYY-MM-DD in UTC.
 */
function yesterdayUTC() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Get current UTC hour (0-23).
 */
function currentHourUTC() {
  return new Date().getUTCHours();
}

/**
 * Format date to YYYY-MM-DD.
 */
function formatDate(date) {
  if (typeof date === 'string') return date.slice(0, 10);
  return date.toISOString().slice(0, 10);
}

/**
 * Get start of day (UTC midnight).
 */
function startOfDay(dateStr) {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/**
 * Get end of day (UTC 23:59:59.999).
 */
function endOfDay(dateStr) {
  return new Date(`${dateStr}T23:59:59.999Z`);
}

/**
 * Generate an array of date strings between dateFrom and dateTo (inclusive).
 */
function getDateRange(dateFrom, dateTo) {
  const dates = [];
  const start = new Date(dateFrom);
  const end = new Date(dateTo);

  const current = new Date(start);
  while (current <= end) {
    dates.push(formatDate(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

/**
 * Get the ISO week number for a date.
 */
function getWeekNumber(dateStr) {
  const d = new Date(dateStr);
  const oneJan = new Date(d.getUTCFullYear(), 0, 1);
  const days = Math.floor((d - oneJan) / (24 * 60 * 60 * 1000));
  return Math.ceil((days + oneJan.getUTCDay() + 1) / 7);
}

/**
 * Get N days ago as YYYY-MM-DD.
 */
function daysAgo(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return formatDate(d);
}

module.exports = {
  todayUTC,
  yesterdayUTC,
  currentHourUTC,
  formatDate,
  startOfDay,
  endOfDay,
  getDateRange,
  getWeekNumber,
  daysAgo,
};
