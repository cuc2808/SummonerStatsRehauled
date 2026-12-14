async function profileRequest(token, options = {}, path = "") {
    const response = await fetch(`http://localhost:7070/user/me${path}`, {
        ...options,
        headers: {
            Authorization: `Bearer ${token}`,
            ...(options.body ? { "Content-Type": "application/json" } : {})
        }
    });
    if (!response.ok) {
        throw new Error(`Could not load or save your profile (HTTP ${response.status}).`);
    }
    return response.json();
}

export function getUserProfile(token, signal) {
    return profileRequest(token, { signal });
}

export function updateUserProfile(token, displayName, profilePicId) {
    return profileRequest(token, {
        method: "PUT",
        body: JSON.stringify({ displayName, profilePicId })
    });
}

export function setMainAccount(token, puuid) {
    return profileRequest(token, {
        method: "PUT",
        body: JSON.stringify({ puuid })
    }, "/main-account");
}

export function trackAccount(token, account) {
    return profileRequest(token, {
        method: "POST",
        body: JSON.stringify(account)
    }, "/tracked-accounts");
}
