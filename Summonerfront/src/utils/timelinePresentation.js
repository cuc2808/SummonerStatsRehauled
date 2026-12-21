import { teamName } from "./matchFormatting.js";

export const skill = (slot) =>
  ({ 1: "Q", 2: "W", 3: "E", 4: "R" })[slot] || `Slot ${slot ?? "?"}`;
export function playerName(data, id) {
  const player = data.participants.find((p) => p.id === id);
  if (!player) return id ? `Player ${id}` : "Environment / unavailable";
  const name =
    player.gameName && player.tagLine
      ? `${player.gameName}#${player.tagLine}`
      : `Player ${id}`;
  return `${player.champion || "Champion unavailable"} · ${name}`;
}
export function eventLabel(event, data, assets) {
  const actor = playerName(data, event.actorId);
  const item = (id) => assets?.items?.[id]?.name || `Item ${id ?? "?"}`;
  if (event.type === "CHAMPION_KILL")
    return `${actor} → ${playerName(data, event.victimId)}`;
  if (event.type === "ITEM_PURCHASED") return `${actor} purchased ${item(event.itemId)}`;
  if (event.type === "ITEM_SOLD") return `${actor} sold ${item(event.itemId)}`;
  if (event.type === "ITEM_UNDO")
    return `${actor} undid item change (${item(event.beforeId)} → ${item(event.afterId)})`;
  if (event.type === "SKILL_LEVEL_UP")
    return `${actor} levelled ${skill(event.skillSlot)} (${event.detail || "level up"})`;
  return `${event.teamId ? teamName(event.teamId) + " · " : ""}${actor} · ${event.detail || event.type}`;
}
