export const DATA_DRAGON_VERSION = "16.24.1";

export async function getChampionAbilities(championId, signal) {
    const response = await fetch(`/api/champion/${encodeURIComponent(championId)}/abilities`, { signal });
    if (!response.ok) throw new Error(`Could not load abilities (HTTP ${response.status}).`);
    const data = await response.json();
    const slots = ["PASSIVE", "Q", "W", "E", "R"];
    if (!data || data.championId !== championId || !Array.isArray(data.abilities) || data.abilities.length !== slots.length
        || data.abilities.some((ability, index) => !ability || ability.slot !== slots[index]
            || typeof ability.name !== "string" || !ability.name
            || typeof ability.image?.full !== "string" || !ability.image.full
            || ability.image.group !== (index === 0 ? "passive" : "spell"))) {
        throw new Error("Champion ability data is unavailable.");
    }
    return data.abilities;
}

export function abilityIconUrl(ability) {
    return `https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/${ability.image.group}/${encodeURIComponent(ability.image.full)}`;
}
