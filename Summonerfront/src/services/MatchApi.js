import { archiveQuery } from "./ArchiveFilters.js";
import { accountApiError } from "./ApiErrors.js";

async function read(response) {
    if (!response.ok) {
        if (response.status === 429) throw await accountApiError(response);
        let message = `Could not load match data (HTTP ${response.status}).`;
        try { const body = await response.json(); if (typeof body.message === "string") message = body.message; } catch { /* Proxy error. */ }
        throw new Error(message);
    }
    try { return await response.json(); } catch { throw new Error("Match data returned an invalid response."); }
}
export async function getMatchPage(puuid, offset = 0, signal, filters = {}) {
    const query = archiveQuery(filters);
    query.set("offset", offset); query.set("limit", 20);
    if (filters.sort) query.set("sort", filters.sort);
    const data = await read(await fetch(`/api/account/${encodeURIComponent(puuid)}/matches?${query}`, { signal }));
    if (!Array.isArray(data?.matches) || data.offset !== offset || data.limit !== 20 || typeof data.hasMore !== "boolean"
        || data.matches.some(m => typeof m.matchId !== "string" || m.player?.puuid !== puuid)) throw new Error("Match history does not match this player.");
    return data;
}
export async function getMatchDetails(match, signal) {
    const region = match.matchId.split("_")[0].toLowerCase();
    const data = await read(await fetch(`/api/match/${encodeURIComponent(match.matchId)}/details?region=${encodeURIComponent(region)}`, { signal }));
    if (data?.matchId !== match.matchId || !Array.isArray(data.participants) || !Array.isArray(data.teams)) throw new Error("The returned match details are invalid.");
    return data;
}

export async function getMatchTimeline(match, signal) {
    const region = match.matchId.split("_")[0].toLowerCase();
    const data = await read(await fetch(`/api/match/${encodeURIComponent(match.matchId)}/timeline?region=${encodeURIComponent(region)}`, { signal }));
    if (data?.matchId !== match.matchId || !Array.isArray(data.points) || !Array.isArray(data.events) || !Array.isArray(data.participants)
        || data.points.length === 0 || data.points.some(p => !Number.isSafeInteger(p.timestamp) || p.timestamp < 0)
        || data.events.some(e => !Number.isSafeInteger(e.timestamp) || typeof e.type !== "string")
        || data.participants.some(p => !Number.isInteger(p.id) || typeof p.puuid !== "string")) throw new Error("The returned match timeline is invalid.");
    return data;
}
export function orderMatchCards(matches, sort = "newest") {
    const chronological = (a, b) => b.gameCreation - a.gameCreation || b.matchId.localeCompare(a.matchId);
    return [...matches].sort((a, b) => {
        if (sort === "oldest") return -chronological(a, b);
        if (sort === "duration" || sort === "kills") {
            const x = sort === "duration" ? a.gameDuration : a.player?.kills;
            const y = sort === "duration" ? b.gameDuration : b.player?.kills;
            return (x == null) - (y == null) || (y ?? 0) - (x ?? 0) || chronological(a, b);
        }
        return chronological(a, b);
    });
}

/** Local to one history view. Failed requests can be retried; completed matches are immutable. */
export function createMatchLoader(download = getMatchDetails, maximumEntries = 32) {
    const cache = new Map(), pending = new Map();
    return {
        load(match) {
            if (cache.has(match.matchId)) return cache.get(match.matchId);
            const controller = new AbortController(); pending.set(match.matchId, controller);
            const promise = Promise.resolve().then(() => download(match, controller.signal)).catch(error => { cache.delete(match.matchId); throw error; })
                .finally(() => {
                    pending.delete(match.matchId);
                    for (const key of cache.keys()) {
                        if (cache.size <= maximumEntries) break;
                        if (!pending.has(key)) cache.delete(key);
                    }
                });
            cache.set(match.matchId, promise); return promise;
        },
        abortAll() { pending.forEach(controller => controller.abort()); },
    };
}
export function mergeMatchCards(...groups) {
    const byId = new Map();
    for (const group of groups) for (const match of group) byId.set(match.matchId, match);
    return [...byId.values()].sort((a, b) => b.gameCreation - a.gameCreation || b.matchId.localeCompare(a.matchId));
}
export function savedMatchCards(matches, puuid) {
    return (Array.isArray(matches) ? matches : []).filter(m => typeof m?.matchId === "string").map(m => ({ ...m, region: m.matchId.split("_")[0].toLowerCase(),
        player: { puuid, championId: m.championId, championName: m.championId, win: m.win, kills: m.kills, deaths: m.deaths, assists: m.assists } }));
}
export function matchMode(match) {
    if (match.gameMode === "CHERRY") return "Arena";
    return ({ 420: "Ranked Solo/Duo", 440: "Ranked Flex", 450: "ARAM", 710: "Ranked 5s", 400: "Normal Draft", 480: "Swiftplay", 490: "Quickplay" })[match.queueId] || match.gameMode || "Mode unavailable";
}
export function matchDuration(seconds) {
    return Number.isFinite(seconds) && seconds >= 0 ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "—";
}
export function matchDate(timestamp) { return Number.isFinite(timestamp) && timestamp > 0 ? new Date(timestamp).toLocaleString() : "Date unavailable"; }
export function teamName(id) { return id === 100 ? "Blue team" : id === 200 ? "Red team" : `Team ${id ?? "?"}`; }
