import { findAccountApi } from "./accountApi.js";
import { accountApiError } from "./apiErrors.js";
import { getPlayerStatistics, DEFAULT_STATISTICS_FILTERS } from "./statisticsApi.js";
import { accountKey } from "../utils/accountIdentity.js";

export async function loadOverviewAccount({ account, expectedPuuid }, signal) {
  const response = await findAccountApi(
    account.gameName,
    account.tagLine,
    account.region,
    signal,
  );
  if (!response.ok) throw await accountApiError(response);
  const details = await response.json();
  if (!details?.accountIdentity?.puuid || !Array.isArray(details.accountEntries))
    throw new Error("Account details are unavailable.");
  if (expectedPuuid && details.accountIdentity.puuid !== expectedPuuid)
    throw new Error("The returned account does not match your main account.");
  try {
    const statistics = await getPlayerStatistics(
      details.accountIdentity.puuid,
      DEFAULT_STATISTICS_FILTERS,
      signal,
    );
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
  await Promise.all(
    Array.from({ length: Math.min(2, unique.length) }, async () => {
      while (!signal.aborted && next < unique.length) {
        const descriptor = unique[next++];
        let result;
        try {
          result = await loadOverviewAccount(descriptor, signal);
        } catch (error) {
          result = { error: error.message };
        }
        if (!signal.aborted) onResult(accountKey(descriptor.account), result);
      }
    }),
  );
}
