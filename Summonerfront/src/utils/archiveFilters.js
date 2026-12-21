export const ARCHIVE_FIELDS = [
  "queueId",
  "limit",
  "role",
  "region",
  "patch",
  "gameMode",
  "champion",
  "from",
  "to",
];
export function archiveFilters(filters) {
  return Object.fromEntries(
    ARCHIVE_FIELDS.flatMap((key) => {
      let value = filters[key];
      if (value == null || value === "") return [];
      if (key === "region") value = value.toLowerCase();
      if (["role", "gameMode"].includes(key)) value = value.toUpperCase();
      return [[key, value]];
    }),
  );
}
export function archiveQuery(filters) {
  return new URLSearchParams(archiveFilters(filters));
}
export function matchingArchiveFilters(actual, requested) {
  if (!actual) return false;
  const normalized = archiveFilters(requested);
  return ARCHIVE_FIELDS.every((key) => {
    let expected = normalized[key] ?? null;
    if (["from", "to"].includes(key) && expected !== null)
      expected = Date.parse(expected);
    return (actual[key] ?? null) === expected;
  });
}
export function filterDates(from, through) {
  for (const date of [from, through]) {
    if (!date) continue;
    const parsed = Date.parse(date + "T00:00:00Z");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsed) ||
      new Date(parsed).toISOString().slice(0, 10) !== date
    )
      throw new Error("Enter a valid date in YYYY-MM-DD format.");
  }
  const start = from ? Date.parse(from + "T00:00:00Z") : null;
  const end = through ? Date.parse(through + "T00:00:00Z") + 86400000 : null;
  if (
    (start !== null && !Number.isFinite(start)) ||
    (end !== null && !Number.isFinite(end)) ||
    (start !== null && end !== null && start >= end)
  )
    throw new Error("Choose a valid date range.");
  return {
    from: start === null ? "" : new Date(start).toISOString(),
    to: end === null ? "" : new Date(end).toISOString(),
  };
}
export function sortChampionRows(rows, sort) {
  const field = { games: "gamesPlayed", winRate: "winRate", kda: "averageKda" }[sort];
  return [...rows].sort((a, b) => {
    if (sort === "name")
      return (
        (a.champion.name || "").localeCompare(b.champion.name || "") ||
        a.champion.key - b.champion.key
      );
    const x = a.statistics[field],
      y = b.statistics[field];
    return (
      (x == null) - (y == null) || (y ?? 0) - (x ?? 0) || a.champion.key - b.champion.key
    );
  });
}
