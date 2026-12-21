import { archiveQuery, matchingArchiveFilters } from "../utils/archiveFilters.js";

export const DEFAULT_STATISTICS_FILTERS = { queueId: 420, limit: 20 };

const count = (value) => Number.isSafeInteger(value) && value >= 0;
const measurement = (value) => value === null || (Number.isFinite(value) && value >= 0);
export function validSummary(summary) {
  const fields = [
    "winRate",
    "averageKda",
    "csPerMinute",
    "goldPerMinute",
    "damagePerMinute",
    "killParticipation",
  ];
  return (
    summary &&
    count(summary.gamesPlayed) &&
    count(summary.wins) &&
    count(summary.losses) &&
    summary.wins + summary.losses <= summary.gamesPlayed &&
    fields.every(
      (field) =>
        measurement(summary[field]) &&
        count(summary.metricSamples?.[field]) &&
        summary.metricSamples[field] <= summary.gamesPlayed,
    ) &&
    (summary.winRate === null || summary.winRate <= 100) &&
    (summary.killParticipation === null || summary.killParticipation <= 100)
  );
}

export function validDurationBuckets(buckets) {
  return (
    Array.isArray(buckets) &&
    buckets.every(
      (bucket) =>
        bucket &&
        count(bucket.fromMinutes) &&
        (bucket.toMinutes === null ||
          (count(bucket.toMinutes) && bucket.toMinutes > bucket.fromMinutes)) &&
        count(bucket.gamesPlayed) &&
        count(bucket.resultSamples) &&
        bucket.resultSamples <= bucket.gamesPlayed &&
        measurement(bucket.winRate) &&
        (bucket.winRate === null || bucket.winRate <= 100),
    )
  );
}

function validData(data) {
  return (
    validSummary(data.statistics) &&
    count(data.sample.gamesUsed) &&
    count(data.sample.availableGames) &&
    data.sample.gamesUsed <= data.sample.availableGames &&
    typeof data.sample.lowSample === "boolean" &&
    typeof data.sample.truncated === "boolean" &&
    Array.isArray(data.champions) &&
    data.champions.every(
      (row) =>
        row?.champion &&
        count(row.champion.key) &&
        (row.champion.id === null ||
          (typeof row.champion.id === "string" &&
            /^[A-Za-z0-9]+$/.test(row.champion.id))) &&
        (row.champion.name === null || typeof row.champion.name === "string") &&
        validSummary(row.statistics),
    ) &&
    validDurationBuckets(data.winrateByDuration)
  );
}

export async function getPlayerStatistics(
  puuid,
  filters = DEFAULT_STATISTICS_FILTERS,
  signal,
) {
  filters = { ...DEFAULT_STATISTICS_FILTERS, ...filters };
  const query = archiveQuery(filters);
  const response = await fetch(
    `/api/account/${encodeURIComponent(puuid)}/statistics?${query}`,
    { signal },
  );
  if (!response.ok) {
    let message = `Could not load match statistics (HTTP ${response.status}).`;
    try {
      const body = await response.json();
      if (typeof body.message === "string" && body.message.trim()) message = body.message;
    } catch {
      /* A reverse proxy may return HTML rather than JSON. */
    }
    throw new Error(message);
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Match statistics returned an invalid response.");
  }
  if (
    data?.puuid !== puuid ||
    data?.sample?.scope !== "LOCAL_ARCHIVE" ||
    !matchingArchiveFilters(data.sample.filters, filters) ||
    !validData(data)
  ) {
    throw new Error(
      "Match statistics are missing or do not match this account and sample.",
    );
  }
  return data;
}
