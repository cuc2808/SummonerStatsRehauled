import { accountApiError } from "./ApiErrors.js";

export async function refreshAccount(account, expectedPuuid, signal) {
    const response = await fetch("/api/account/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameName: account.gameName, tagLine: account.tagLine, region: account.region }),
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
