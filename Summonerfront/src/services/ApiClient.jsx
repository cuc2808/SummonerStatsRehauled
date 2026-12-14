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

export function getChampions(signal) {
    return fetch("http://localhost:7070/champion", { signal });
}