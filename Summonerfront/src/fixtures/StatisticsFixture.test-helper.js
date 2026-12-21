// Synthetic test data. Never imported by the application or its production bundle.
export function statisticsFixture(puuid = "player-1", options = {}) {
  const { games = 20, queueId = 420, limit = 20, rate = 60 } = options;
  function summary(count) {
    const wins = Math.round((count * rate) / 100);
    return {
      gamesPlayed: count,
      wins,
      losses: count - wins,
      winRate: count ? (wins / count) * 100 : null,
      averageKda: count ? 3.25 : null,
      csPerMinute: count ? 7.1 : null,
      goldPerMinute: count ? 420 : null,
      damagePerMinute: count ? 680 : null,
      killParticipation: count ? 55 : null,
      metricSamples: Object.fromEntries(
        [
          "winRate",
          "averageKda",
          "csPerMinute",
          "goldPerMinute",
          "damagePerMinute",
          "killParticipation",
        ].map((key) => [key, count]),
      ),
    };
  }
  const starts = [0, 20, 25, 30, 35, 40];
  return {
    puuid,
    sample: {
      scope: "LOCAL_ARCHIVE",
      filters: { queueId, limit },
      gamesUsed: games,
      availableGames: games,
      truncated: false,
      lowSample: games < 20,
    },
    statistics: summary(games),
    champions: games
      ? [{ champion: { id: "Ahri", key: 103, name: "Ahri" }, statistics: summary(games) }]
      : [],
    winrateByDuration: starts.map((fromMinutes, index) => ({
      fromMinutes,
      toMinutes: starts[index + 1] ?? null,
      gamesPlayed: index === 3 ? games : 0,
      wins: index === 3 ? Math.round((games * rate) / 100) : 0,
      resultSamples: index === 3 ? games : 0,
      winRate:
        index === 3 && games ? (Math.round((games * rate) / 100) / games) * 100 : null,
    })),
  };
}
