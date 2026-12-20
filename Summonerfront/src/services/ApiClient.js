import { accountApiError } from "./ApiErrors.js";

async function authenticate(path, username, password) {
    const response = await fetch(`/api/auth/${path}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
    });
    if (response.ok && response.status !== 226) {
        const user = await response.clone().json();
        if (!user.token || !user.username) throw new Error("Login response is incomplete. Please try logging in.");
        localStorage.setItem("user", JSON.stringify(user));
    }
    return response;
}
export function RegisterApi(username, password) { return authenticate("register", username, password); }
export function LoginApi(username, password) { return authenticate("login", username, password); }

export function findAccountApi(summonerName, summonerTag, summonerRegion, signal) {
    const params = new URLSearchParams({ gameName: summonerName, tagLine: summonerTag, region: summonerRegion });
    return fetch(`/api/account/find?${params}`, { signal });
}

export function riotSearchValues(riotId, region) {
    const parts = riotId.split("#");
    const gameName = parts[0]?.trim();
    const tagLine = parts[1]?.trim();
    if (parts.length !== 2 || !gameName || !tagLine) {
        throw new Error("Enter a Riot ID in the format name#tag.");
    }
    return { gameName, tagLine, region };
}

export async function findAccountIdentity({ gameName, tagLine, region }) {
    const response = await findAccountApi(gameName, tagLine, region);
    if (!response.ok) {
        throw await accountApiError(response);
    }
    const { accountIdentity } = await response.json();
    if (!accountIdentity?.puuid || !accountIdentity.gameName || !accountIdentity.tagLine || !accountIdentity.region) {
        throw new Error("The account response is missing identity information.");
    }
    return accountIdentity;
}

export function getChampions(signal) {
    return fetch("/api/champion", { signal });
}
