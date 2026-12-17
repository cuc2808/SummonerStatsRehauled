export async function accountApiError(response) {
    if (response.status === 429) {
        const header = response.headers?.get?.("Retry-After");
        const seconds = header && /^\d+$/.test(header) ? Number(header) : null;
        return new Error(Number.isSafeInteger(seconds) && seconds > 0
            ? `Riot's API limit has been reached. Try again in ${seconds} seconds.`
            : "Riot's API limit has been reached. Please wait before trying again.");
    }
    if (response.status === 404) return new Error("Account not found.");
    try {
        const body = await response.json();
        if (typeof body.message === "string" && body.message.trim()) return new Error(body.message);
    } catch {
        // A proxy can return an HTML error rather than JSON.
    }
    return new Error(`Could not fetch the account (HTTP ${response.status}).`);
}
