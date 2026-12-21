// Synthetic test data. Not imported by the application.
export function timelineFixture() {
  return {
    matchId: "EUN1_1",
    participants: [
      { id: 1, puuid: "player-1", teamId: 100, champion: "Ahri" },
      { id: 6, puuid: "player-6", teamId: 200, champion: "Garen" },
    ],
    points: [
      {
        timestamp: 0,
        blueGold: 2500,
        redGold: 2500,
        goldDifference: 0,
        blueXp: 0,
        redXp: 0,
        xpDifference: 0,
        blueKills: 0,
        redKills: 0,
      },
      {
        timestamp: 60000,
        blueGold: 3200,
        redGold: 3000,
        goldDifference: 200,
        blueXp: 550,
        redXp: 500,
        xpDifference: 50,
        blueKills: 1,
        redKills: 0,
      },
      {
        timestamp: 120000,
        blueGold: null,
        redGold: 3500,
        goldDifference: null,
        blueXp: 1100,
        redXp: 1000,
        xpDifference: 100,
        blueKills: 1,
        redKills: 0,
      },
    ],
    events: [
      { timestamp: 10000, type: "ITEM_PURCHASED", actorId: 1, itemId: 1001, detail: "" },
      {
        timestamp: 11000,
        type: "ITEM_UNDO",
        actorId: 1,
        beforeId: 1001,
        afterId: 0,
        detail: "",
      },
      {
        timestamp: 21000,
        type: "SKILL_LEVEL_UP",
        actorId: 1,
        skillSlot: 1,
        detail: "NORMAL",
      },
      {
        timestamp: 30000,
        type: "CHAMPION_KILL",
        actorId: 1,
        victimId: 6,
        teamId: 100,
        detail: "",
      },
      {
        timestamp: 80000,
        type: "ELITE_MONSTER_KILL",
        actorId: 6,
        teamId: 200,
        detail: "DRAGON",
      },
    ],
    firstBlood: { timestamp: 30000, actorId: 1 },
  };
}
