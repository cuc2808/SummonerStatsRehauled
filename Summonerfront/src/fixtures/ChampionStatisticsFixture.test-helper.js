import { statisticsFixture } from "./StatisticsFixture.test-helper.js";

// Test-only fixtures; no synthetic statistics are imported by production components.
export function championStatisticsFixture(id = "Ahri", options = {}) {
  const {
    role = "",
    region = "",
    limit = 1000,
    appearances = 40,
    pool = limit,
  } = options;
  const player = statisticsFixture(id, { games: appearances, limit });
  const gamesWithBans = Math.floor(pool * 0.8),
    bannedGames = Math.min(20, gamesWithBans);
  return {
    champion: { id, key: id === "Ahri" ? 103 : 99, name: id },
    sample: {
      scope: "LOCAL_ARCHIVE",
      filters: {
        queueId: 420,
        limit,
        role: role || null,
        region: region ? region.toLowerCase() : null,
      },
      gamesUsed: pool,
      availableGames: pool ? pool + 50 : 0,
      truncated: pool > 0,
      lowSample: appearances < 20,
    },
    statistics: player.statistics,
    totalRelevantGames: pool,
    pickedGames: appearances,
    pickRate: pool ? (appearances / pool) * 100 : null,
    gamesWithBans,
    bannedGames,
    banRate: gamesWithBans ? (bannedGames / gamesWithBans) * 100 : null,
    strongAgainst:
      appearances >= 20
        ? [
            {
              champion: { id: "Lux", key: 99, name: "Lux" },
              gamesPlayed: 20,
              wins: 16,
              winRate: 80,
            },
          ]
        : [],
    weakAgainst:
      appearances >= 20
        ? [
            {
              champion: { id: "Garen", key: 86, name: "Garen" },
              gamesPlayed: 20,
              wins: 6,
              winRate: 30,
            },
          ]
        : [],
    winrateByDuration: player.winrateByDuration,
  };
}
