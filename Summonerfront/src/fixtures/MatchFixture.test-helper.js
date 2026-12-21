// Synthetic test data, never imported by the application.
export function matchFixture(number = 1) {
  return {
    matchId: `EUN1_${number}`,
    region: "eun1",
    queueId: 420,
    gameMode: "CLASSIC",
    patch: "16.24",
    gameCreation: 1797500000000 + number * 1000,
    gameDuration: 1800,
    participants: Array.from({ length: 10 }, (_, index) => ({
      puuid: `player-${index + 1}`,
      gameName: `Player ${index + 1}`,
      tagLine: "TAG",
      championId: index ? "Garen" : "Ahri",
      championName: index ? "Garen" : "Ahri",
      championLevel: 16,
      role: ["MIDDLE", "TOP", "JUNGLE", "BOTTOM", "UTILITY"][index % 5],
      teamId: index < 5 ? 100 : 200,
      win: index < 5,
      kills: 7,
      deaths: 2,
      assists: 8,
      kda: 7.5,
      cs: 200,
      csPerMinute: 6.67,
      gold: 12000,
      goldPerMinute: 400,
      damage: 25000 - index * 1000,
      damageTaken: 21000,
      damagePerMinute: 833.33,
      killParticipation: 42.86,
      visionScore: 23,
      wardsPlaced: 10,
      wardsDestroyed: 3,
      items: [1001, 3089, 0, 0, 0, 0, 3340],
      spells: [4, 14],
      runes: [8005, 9111, 9104, 8014, 8234, 8236],
    })),
    teams: [100, 200].map((teamId) => ({
      teamId,
      win: teamId === 100,
      kills: 35,
      gold: 60000,
      firstBlood: teamId === 100,
      objectives: {
        tower: teamId === 100 ? 9 : 3,
        dragon: 3,
        baron: 1,
        riftHerald: 1,
        horde: 6,
        inhibitor: 2,
      },
    })),
  };
}
export function matchCard(number = 1) {
  const { participants, teams: _teams, ...metadata } = matchFixture(number);
  void _teams;
  return { ...metadata, player: participants[0] };
}
