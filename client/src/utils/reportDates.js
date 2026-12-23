// Builds UTC date ranges for report requests and export filenames.
export function dateString(date) {
  return date.toISOString().slice(0, 10);
}

export function getRecentDateRange(days) {
  const to = new Date();
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - days + 1);
  return { from: dateString(from), to: dateString(to) };
}
