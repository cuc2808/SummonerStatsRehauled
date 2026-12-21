import { archiveQuery } from "../utils/archiveFilters.js";
import { accountApiError } from "./apiErrors.js";

async function read(response) {
  if (!response.ok) {
    if (response.status === 429) throw await accountApiError(response);
    let message = `Could not load match data (HTTP ${response.status}).`;
    try {
      const body = await response.json();
      if (typeof body.message === "string") message = body.message;
    } catch {
      /* Proxy error. */
    }
    throw new Error(message);
  }
  try {
    return await response.json();
  } catch {
    throw new Error("Match data returned an invalid response.");
  }
}
export async function getMatchPage(puuid, offset = 0, signal, filters = {}) {
  const query = archiveQuery(filters);
  query.set("offset", offset);
  query.set("limit", 20);
  if (filters.sort) query.set("sort", filters.sort);
  const data = await read(
    await fetch(`/api/account/${encodeURIComponent(puuid)}/matches?${query}`, { signal }),
  );
  if (
    !Array.isArray(data?.matches) ||
    data.offset !== offset ||
    data.limit !== 20 ||
    typeof data.hasMore !== "boolean" ||
    data.matches.some((m) => typeof m.matchId !== "string" || m.player?.puuid !== puuid)
  )
    throw new Error("Match history does not match this player.");
  return data;
}
export async function getMatchDetails(match, signal) {
  const region = match.matchId.split("_")[0].toLowerCase();
  const data = await read(
    await fetch(
      `/api/match/${encodeURIComponent(match.matchId)}/details?region=${encodeURIComponent(region)}`,
      { signal },
    ),
  );
  if (
    data?.matchId !== match.matchId ||
    !Array.isArray(data.participants) ||
    !Array.isArray(data.teams)
  )
    throw new Error("The returned match details are invalid.");
  return data;
}

export async function getMatchTimeline(match, signal) {
  const region = match.matchId.split("_")[0].toLowerCase();
  const data = await read(
    await fetch(
      `/api/match/${encodeURIComponent(match.matchId)}/timeline?region=${encodeURIComponent(region)}`,
      { signal },
    ),
  );
  if (
    data?.matchId !== match.matchId ||
    !Array.isArray(data.points) ||
    !Array.isArray(data.events) ||
    !Array.isArray(data.participants) ||
    data.points.length === 0 ||
    data.points.some((p) => !Number.isSafeInteger(p.timestamp) || p.timestamp < 0) ||
    data.events.some(
      (e) => !Number.isSafeInteger(e.timestamp) || typeof e.type !== "string",
    ) ||
    data.participants.some((p) => !Number.isInteger(p.id) || typeof p.puuid !== "string")
  )
    throw new Error("The returned match timeline is invalid.");
  return data;
}
