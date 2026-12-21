export function getSoloQueueSummary(entries) {
  const solo = entries.find((entry) => entry.queueType === "RANKED_SOLO_5x5");
  if (!solo) return null;

  const { tier, rank, leaguePoints, wins, losses } = solo;
  const hasRecord = Number.isFinite(wins) && Number.isFinite(losses);
  const games = hasRecord ? wins + losses : 0;
  return {
    rank: [tier, rank].filter(Boolean).join(" ") || "Rank unavailable",
    leaguePoints,
    wins,
    losses,
    winRate: games > 0 ? ((wins / games) * 100).toFixed(2) : null,
    hasRecord,
  };
}
