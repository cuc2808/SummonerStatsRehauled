export function matchMode(match) {
  if (match.gameMode === "CHERRY") return "Arena";
  return (
    {
      420: "Ranked Solo/Duo",
      440: "Ranked Flex",
      450: "ARAM",
      710: "Ranked 5s",
      400: "Normal Draft",
      480: "Swiftplay",
      490: "Quickplay",
    }[match.queueId] ||
    match.gameMode ||
    "Mode unavailable"
  );
}

export function matchDuration(seconds) {
  return Number.isFinite(seconds) && seconds >= 0
    ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
    : "—";
}

export function matchDate(timestamp) {
  return Number.isFinite(timestamp) && timestamp > 0
    ? new Date(timestamp).toLocaleString()
    : "Date unavailable";
}

export function teamName(id) {
  return id === 100 ? "Blue team" : id === 200 ? "Red team" : `Team ${id ?? "?"}`;
}
