import { accountApiError } from "./apiErrors.js";

export function findAccountApi(summonerName, summonerTag, summonerRegion, signal) {
  const params = new URLSearchParams({
    gameName: summonerName,
    tagLine: summonerTag,
    region: summonerRegion,
  });
  return fetch(`/api/account/find?${params}`, { signal });
}

export async function findAccountIdentity({ gameName, tagLine, region }) {
  const response = await findAccountApi(gameName, tagLine, region);
  if (!response.ok) {
    throw await accountApiError(response);
  }
  const { accountIdentity } = await response.json();
  if (
    !accountIdentity?.puuid ||
    !accountIdentity.gameName ||
    !accountIdentity.tagLine ||
    !accountIdentity.region
  ) {
    throw new Error("The account response is missing identity information.");
  }
  return accountIdentity;
}

export async function refreshAccount(account, expectedPuuid, signal) {
  const response = await fetch("/api/account/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      gameName: account.gameName,
      tagLine: account.tagLine,
      region: account.region,
    }),
    signal,
  });
  if (!response.ok) throw await accountApiError(response);
  const data = await response.json();
  if (!data?.accountIdentity?.puuid || !Array.isArray(data.accountEntries)) {
    throw new Error("The updated account data is unavailable.");
  }
  if (expectedPuuid && data.accountIdentity.puuid !== expectedPuuid) {
    throw new Error("The updated account does not match your saved account.");
  }
  return data;
}
