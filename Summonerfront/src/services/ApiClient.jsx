export async function RegisterApi(username, password) {
    const response = await fetch("http://localhost:7070/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "text/plain"
                },
                body: JSON.stringify({ username, password })
            });
    return response;
}

export async function LoginApi(username, password) {
    const response = await fetch("http://localhost:7070/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "text/plain"
                },
                body: JSON.stringify({ username, password })
            });
        const userdata = await response.json();
        localStorage.setItem("user", JSON.stringify(userdata));
    return response;
}

export function findAccountApi(summonerName, summonerTag, summonerRegion, signal) {
    const params = new URLSearchParams({
        gameName: summonerName,
        tagLine: summonerTag,
        region: summonerRegion
    });

    return fetch(`http://localhost:7070/account/find?${params}`, { signal });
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
        throw new Error(response.status === 404 ? "Account not found." : `Could not find the account (HTTP ${response.status}).`);
    }
    const { accountIdentity } = await response.json();
    if (!accountIdentity?.puuid || !accountIdentity.gameName || !accountIdentity.tagLine || !accountIdentity.region) {
        throw new Error("The account response is missing identity information.");
    }
    return accountIdentity;
}

export function getChampions(signal) {
    return fetch("http://localhost:7070/champion", { signal });
}