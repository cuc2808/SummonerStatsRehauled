async function profileRequest(token, options = {}) {
    const response = await fetch("http://localhost:7070/user/me", {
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
