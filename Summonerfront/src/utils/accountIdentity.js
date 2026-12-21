export function riotSearchValues(riotId, region) {
  const parts = riotId.split("#");
  const gameName = parts[0]?.trim();
  const tagLine = parts[1]?.trim();
  if (parts.length !== 2 || !gameName || !tagLine) {
    throw new Error("Enter a Riot ID in the format name#tag.");
  }
  return { gameName, tagLine, region };
}

export function accountKey(account) {
  return JSON.stringify(
    [account.gameName, account.tagLine, account.region].map((value) =>
      value.toLowerCase(),
    ),
  );
}

/** Load the existing account response once, then its read-only archived statistics. */
