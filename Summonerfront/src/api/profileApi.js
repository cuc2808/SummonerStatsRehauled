async function profileRequest(token, options = {}, path = "", description = "profile") {
  const response = await fetch(`/api/user/me${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!response.ok) {
    throw new Error(
      `Could not load or save your ${description} (HTTP ${response.status}).`,
    );
  }
  return response.json();
}

export function getUserProfile(token, signal) {
  return profileRequest(token, { signal });
}

export function updateUserProfile(token, displayName, profilePicId) {
  return profileRequest(token, {
    method: "PUT",
    body: JSON.stringify({ displayName, profilePicId }),
  });
}

export function setMainAccount(token, puuid) {
  return profileRequest(
    token,
    {
      method: "PUT",
      body: JSON.stringify({ puuid }),
    },
    "/main-account",
  );
}

export function removeMainAccount(token) {
  return profileRequest(token, { method: "DELETE" }, "/main-account");
}

export function trackAccount(token, account) {
  return profileRequest(
    token,
    {
      method: "POST",
      body: JSON.stringify(account),
    },
    "/tracked-accounts",
  );
}

function validateSplashPreference(preference) {
  if (!preference || typeof preference !== "object" || !("skin" in preference)) {
    throw new Error("The splash art response is invalid.");
  }
  const skin = preference.skin;
  if (
    skin !== null &&
    (!skin ||
      typeof skin.id !== "string" ||
      typeof skin.name !== "string" ||
      typeof skin.championId !== "string" ||
      !Number.isInteger(skin.num))
  ) {
    throw new Error("The splash art response is invalid.");
  }
  return preference;
}

export async function getSplashPreference(token, signal) {
  return validateSplashPreference(
    await profileRequest(token, { signal }, "/splash", "splash art"),
  );
}

export async function setSplashPreference(token, skinId) {
  const preference = validateSplashPreference(
    await profileRequest(
      token,
      {
        method: "PUT",
        body: JSON.stringify({ skinId }),
      },
      "/splash",
      "splash art",
    ),
  );
  if (preference.skin?.id !== skinId)
    throw new Error("The selected splash art was not saved.");
  return preference;
}

export async function getMainAccountSplash(token, signal) {
  return validateSplashPreference(
    await profileRequest(
      token,
      { signal },
      "/main-account/splash",
      "main account splash art",
    ),
  );
}

export async function setMainAccountSplash(token, skinId) {
  const preference = validateSplashPreference(
    await profileRequest(
      token,
      {
        method: "PUT",
        body: JSON.stringify({ skinId }),
      },
      "/main-account/splash",
      "main account splash art",
    ),
  );
  if (preference.skin?.id !== skinId)
    throw new Error("The selected splash art was not saved.");
  return preference;
}
