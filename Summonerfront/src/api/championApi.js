export const DATA_DRAGON_VERSION = "16.24.1";

export async function getChampionDetails(championId, signal) {
  const response = await fetch(`/api/champion/${encodeURIComponent(championId)}`, {
    signal,
  });
  if (response.status === 404) throw new Error("Champion not found.");
  if (!response.ok) throw new Error(`Could not load champion (HTTP ${response.status}).`);
  const data = await response.json();
  if (!data || data.id !== championId || typeof data.name !== "string" || !data.name) {
    throw new Error("Champion details are unavailable.");
  }
  return data;
}

export async function getChampionAbilities(championId, signal) {
  const response = await fetch(
    `/api/champion/${encodeURIComponent(championId)}/abilities`,
    { signal },
  );
  if (response.status === 404) throw new Error("Champion not found.");
  if (!response.ok)
    throw new Error(`Could not load abilities (HTTP ${response.status}).`);
  const data = await response.json();
  const slots = ["PASSIVE", "Q", "W", "E", "R"];
  if (
    !data ||
    data.championId !== championId ||
    !Array.isArray(data.abilities) ||
    data.abilities.length !== slots.length ||
    data.abilities.some(
      (ability, index) =>
        !ability ||
        ability.slot !== slots[index] ||
        typeof ability.name !== "string" ||
        !ability.name ||
        typeof ability.image?.full !== "string" ||
        !ability.image.full ||
        ability.image.group !== (index === 0 ? "passive" : "spell"),
    )
  ) {
    throw new Error("Champion ability data is unavailable.");
  }
  return data.abilities;
}

export function abilityIconUrl(ability) {
  return `https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/${ability.image.group}/${encodeURIComponent(ability.image.full)}`;
}

export function getChampions(signal) {
  return fetch("/api/champion", { signal });
}

export async function getChampionSkins(championId, signal) {
  const response = await fetch(`/api/champion/${encodeURIComponent(championId)}/skins`, {
    signal,
  });
  if (!response.ok) throw new Error(`Could not load skins (HTTP ${response.status}).`);
  const skins = await response.json();
  if (!Array.isArray(skins)) throw new Error("The skin catalog is invalid.");
  return skins;
}
