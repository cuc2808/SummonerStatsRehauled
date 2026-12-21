export function orderMatchCards(matches, sort = "newest") {
  const chronological = (a, b) =>
    b.gameCreation - a.gameCreation || b.matchId.localeCompare(a.matchId);
  return [...matches].sort((a, b) => {
    if (sort === "oldest") return -chronological(a, b);
    if (sort === "duration" || sort === "kills") {
      const x = sort === "duration" ? a.gameDuration : a.player?.kills;
      const y = sort === "duration" ? b.gameDuration : b.player?.kills;
      return (x == null) - (y == null) || (y ?? 0) - (x ?? 0) || chronological(a, b);
    }
    return chronological(a, b);
  });
}

/** Local to one history view. Failed requests can be retried; completed matches are immutable. */

export function mergeMatchCards(...groups) {
  const byId = new Map();
  for (const group of groups) for (const match of group) byId.set(match.matchId, match);
  return [...byId.values()].sort(
    (a, b) => b.gameCreation - a.gameCreation || b.matchId.localeCompare(a.matchId),
  );
}

export function savedMatchCards(matches, puuid) {
  return (Array.isArray(matches) ? matches : [])
    .filter((m) => typeof m?.matchId === "string")
    .map((m) => ({
      ...m,
      region: m.matchId.split("_")[0].toLowerCase(),
      player: {
        puuid,
        championId: m.championId,
        championName: m.championId,
        win: m.win,
        kills: m.kills,
        deaths: m.deaths,
        assists: m.assists,
      },
    }));
}
