import { archiveQuery, matchingArchiveFilters } from "./ArchiveFilters.js";
import { findAccountApi } from "./ApiClient.js";
import { accountApiError } from "./ApiErrors.js";

export const DEFAULT_STATISTICS_FILTERS = { queueId: 420, limit: 20 };

const count = value => Number.isSafeInteger(value) && value >= 0;
const measurement = value => value === null || (Number.isFinite(value) && value >= 0);
export function validSummary(summary) {
    const fields = ["winRate", "averageKda", "csPerMinute", "goldPerMinute", "damagePerMinute", "killParticipation"];
    return summary && count(summary.gamesPlayed) && count(summary.wins) && count(summary.losses)
        && summary.wins + summary.losses <= summary.gamesPlayed
        && fields.every(field => measurement(summary[field]) && count(summary.metricSamples?.[field])
            && summary.metricSamples[field] <= summary.gamesPlayed)
        && (summary.winRate === null || summary.winRate <= 100)
        && (summary.killParticipation === null || summary.killParticipation <= 100);
}

export function validDurationBuckets(buckets) {
    return Array.isArray(buckets) && buckets.every(bucket => bucket
        && count(bucket.fromMinutes) && (bucket.toMinutes === null || (count(bucket.toMinutes) && bucket.toMinutes > bucket.fromMinutes))
        && count(bucket.gamesPlayed) && count(bucket.resultSamples) && bucket.resultSamples <= bucket.gamesPlayed
        && measurement(bucket.winRate) && (bucket.winRate === null || bucket.winRate <= 100));
}

function validData(data) {
    return validSummary(data.statistics) && count(data.sample.gamesUsed) && count(data.sample.availableGames)
        && data.sample.gamesUsed <= data.sample.availableGames
        && typeof data.sample.lowSample === "boolean" && typeof data.sample.truncated === "boolean"
        && Array.isArray(data.champions) && data.champions.every(row => row?.champion && count(row.champion.key)
            && (row.champion.id === null || (typeof row.champion.id === "string" && /^[A-Za-z0-9]+$/.test(row.champion.id)))
            && (row.champion.name === null || typeof row.champion.name === "string") && validSummary(row.statistics))
        && validDurationBuckets(data.winrateByDuration);
}

export async function getPlayerStatistics(puuid, filters = DEFAULT_STATISTICS_FILTERS, signal) {
    filters = { ...DEFAULT_STATISTICS_FILTERS, ...filters };
    const query = archiveQuery(filters);
    const response = await fetch(`/api/account/${encodeURIComponent(puuid)}/statistics?${query}`, { signal });
    if (!response.ok) {
        let message = `Could not load match statistics (HTTP ${response.status}).`;
        try {
            const body = await response.json();
            if (typeof body.message === "string" && body.message.trim()) message = body.message;
        } catch { /* A reverse proxy may return HTML rather than JSON. */ }
        throw new Error(message);
    }
    let data;
    try { data = await response.json(); }
    catch { throw new Error("Match statistics returned an invalid response."); }
    if (data?.puuid !== puuid || data?.sample?.scope !== "LOCAL_ARCHIVE"
        || !matchingArchiveFilters(data.sample.filters, filters)
        || !validData(data)) {
        throw new Error("Match statistics are missing or do not match this account and sample.");
    }
    return data;
}

export function accountKey(account) {
    return JSON.stringify([account.gameName, account.tagLine, account.region].map(value => value.toLowerCase()));
}

/** Load the existing account response once, then its read-only archived statistics. */
export async function loadOverviewAccount({ account, expectedPuuid }, signal) {
    const response = await findAccountApi(account.gameName, account.tagLine, account.region, signal);
    if (!response.ok) throw await accountApiError(response);
    const details = await response.json();
    if (!details?.accountIdentity?.puuid || !Array.isArray(details.accountEntries)) throw new Error("Account details are unavailable.");
    if (expectedPuuid && details.accountIdentity.puuid !== expectedPuuid) throw new Error("The returned account does not match your main account.");
    try {
        const statistics = await getPlayerStatistics(details.accountIdentity.puuid, DEFAULT_STATISTICS_FILTERS, signal);
        return { details, statistics, statisticsError: "" };
    } catch (error) {
        if (signal?.aborted) throw error;
        return { details, statistics: null, statisticsError: error.message };
    }
}

/** Bounded workers; filtering and sorting use already loaded results. */
export async function loadAccountCollection(descriptors, onResult, signal) {
    const accounts = new Map();
    for (const item of descriptors) {
        const key = accountKey(item.account);
        if (!accounts.has(key) || item.expectedPuuid) accounts.set(key, item);
    }
    const unique = [...accounts.values()];
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(2, unique.length) }, async () => {
        while (!signal.aborted && next < unique.length) {
            const descriptor = unique[next++];
            let result;
            try { result = await loadOverviewAccount(descriptor, signal); }
            catch (error) { result = { error: error.message }; }
            if (!signal.aborted) onResult(accountKey(descriptor.account), result);
        }
    }));
}

export function formatStatistic(value, suffix = "", decimals = 2) {
    return Number.isFinite(value) ? `${value.toFixed(decimals)}${suffix}` : "—";
}
