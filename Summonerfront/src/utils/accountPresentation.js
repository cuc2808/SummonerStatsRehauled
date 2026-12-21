export const winrateLabels = [
  ["soloDuoWinrate", "Solo/Duo", "RANKED_SOLO_5x5"],
  ["flexWinrate", "Flex", "RANKED_FLEX_SR"],
  ["ranked5Winrate", "Ranked 5s", "RANKED_PREMADE_5x5"],
  ["normalWinrate", "Normal", "NORMAL"],
  ["overallWinrate", "Overall", null],
];

export function formatDate(timestamp) {
  if (!Number.isFinite(timestamp) || Number.isNaN(new Date(timestamp).getTime())) {
    return "Not available";
  }
  return new Date(timestamp).toLocaleString();
}

export function formatWinrate(value) {
  return Number.isFinite(value) ? `${value.toFixed(2)}%` : "Not available";
}

export function formatFlag(value) {
  return typeof value === "boolean" ? (value ? "Yes" : "No") : "Not available";
}

export function mostPlayedChampion(matchHistory) {
  const counts = {};

  for (const match of matchHistory ?? []) {
    if (match.championId) {
      counts[match.championId] = (counts[match.championId] ?? 0) + 1;
    }
  }

  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Heimerdinger";
}
