/**
 * time.js — pure date/countdown helpers for Spoiler Shield.
 * No DOM access here, so this file is unit-testable in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SpoilerShieldTime = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;

  /** Parse an ISO date string (YYYY-MM-DD) as local midnight. Returns Date or null. */
  function parseISODate(value) {
    if (typeof value !== 'string') return null;
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return null;
    var date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (isNaN(date.getTime())) return null;
    // Guard against overflow dates like 2026-02-31 rolling into March.
    if (date.getFullYear() !== Number(match[1]) ||
        date.getMonth() !== Number(match[2]) - 1 ||
        date.getDate() !== Number(match[3])) return null;
    return date;
  }

  /** Whole days from `from` (default: today) until `dateStr`. Negative if past. */
  function daysUntil(dateStr, from) {
    var target = parseISODate(dateStr);
    if (!target) return null;
    var start = from ? new Date(from) : new Date();
    start.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - start.getTime()) / DAY_MS);
  }

  /** Human countdown label, e.g. "Today!", "Tomorrow", "In 12 days", "3 days ago". */
  function countdownLabel(dateStr, from) {
    var days = daysUntil(dateStr, from);
    if (days === null) return 'Date TBA';
    if (days === 0) return 'Today!';
    if (days === 1) return 'Tomorrow';
    if (days > 1) return 'In ' + days + ' days';
    if (days === -1) return 'Yesterday';
    return Math.abs(days) + ' days ago';
  }

  /** Bucket used for sorting/filtering: 'today' | 'soon' | 'upcoming' | 'released' | 'tba' */
  function releaseBucket(dateStr, from) {
    var days = daysUntil(dateStr, from);
    if (days === null) return 'tba';
    if (days < 0) return 'released';
    if (days === 0) return 'today';
    if (days <= 7) return 'soon';
    return 'upcoming';
  }

  /** Format YYYY-MM-DD as e.g. "19 Dec 2026". Returns input unchanged if invalid. */
  function formatDate(dateStr) {
    var date = parseISODate(dateStr);
    if (!date) return dateStr || 'TBA';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return date.getDate() + ' ' + months[date.getMonth()] + ' ' + date.getFullYear();
  }

  return {
    parseISODate: parseISODate,
    daysUntil: daysUntil,
    countdownLabel: countdownLabel,
    releaseBucket: releaseBucket,
    formatDate: formatDate
  };
});
