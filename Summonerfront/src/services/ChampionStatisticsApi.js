import { validSummary, validDurationBuckets } from "./StatisticsApi.js";

const count = value => Number.isSafeInteger(value) && value >= 0;
const rate = value => value === null || (Number.isFinite(value) && value >= 0 && value <= 100);
function validMatchups(rows) {
    return Array.isArray(rows) && rows.every(row => row?.champion && count(row.champion.key)
        && (row.champion.id === null || (typeof row.champion.id === "string" && /^[A-Za-z0-9]+$/.test(row.champion.id)))
        && (row.champion.name === null || typeof row.champion.name === "string")
        && count(row.gamesPlayed) && row.gamesPlayed >= 20 && count(row.wins) && row.wins <= row.gamesPlayed
        && Number.isFinite(row.winRate) && rate(row.winRate));
}

export async function getChampionStatistics(championId, { role = "", region = "", limit = 1000 } = {}, signal) {
    role = role.toUpperCase();
    const query = new URLSearchParams({ queueId: "420", limit: String(limit) });
    if (role) query.set("role", role);
    if (region) query.set("region", region.toLowerCase());
    const response = await fetch(`/api/champion/${encodeURIComponent(championId)}/statistics?${query}`, { signal });
    if (!response.ok) {
        let message = `Could not load champion statistics (HTTP ${response.status}).`;
        try { const body = await response.json(); if (typeof body.message === "string" && body.message.trim()) message = body.message; } catch { /* Proxy error. */ }
        throw new Error(message);
    }
    let data;
    try { data = await response.json(); } catch { throw new Error("Champion statistics returned an invalid response."); }
    const sample = data?.sample;
    if (data?.champion?.id !== championId || sample?.scope !== "LOCAL_ARCHIVE"
        || sample.filters?.queueId !== 420 || sample.filters?.limit !== limit
        || sample.filters?.role !== (role || null) || sample.filters?.region !== (region ? region.toLowerCase() : null)
        || !count(sample.gamesUsed) || !count(sample.availableGames) || sample.gamesUsed > sample.availableGames
        || typeof sample.lowSample !== "boolean" || typeof sample.truncated !== "boolean"
        || !validSummary(data.statistics) || !validDurationBuckets(data.winrateByDuration)
        || !count(data.totalRelevantGames) || data.totalRelevantGames !== sample.gamesUsed
        || !count(data.pickedGames) || data.pickedGames > data.totalRelevantGames || !rate(data.pickRate)
        || !count(data.gamesWithBans) || data.gamesWithBans > data.totalRelevantGames
        || !count(data.bannedGames) || data.bannedGames > data.gamesWithBans || !rate(data.banRate)
        || !validMatchups(data.strongAgainst) || !validMatchups(data.weakAgainst)) {
        throw new Error("Champion statistics do not match this champion and sample, or contain incomplete data.");
    }
    return data;
}
