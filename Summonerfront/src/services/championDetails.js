const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

// Render the catalog's formatted descriptions as text, never executable HTML.
export function championText(value) {
    if (typeof value !== "string") return "";
    return value.replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]*>/g, "")
        .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (original, entity) => {
            if (!entity.startsWith("#")) return entities[entity.toLowerCase()] ?? original;
            const number = entity[1].toLowerCase() === "x"
                ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
            return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : original;
        }).trim();
}

export function rankValues(values, suffix = "") {
    if (!Array.isArray(values)) return null;
    const numbers = values.filter(Number.isFinite);
    if (!numbers.length) return null;
    const distinct = new Set(numbers);
    return `${(distinct.size === 1 ? [numbers[0]] : numbers).join(" / ")}${suffix}`;
}

const statFields = [
    ["hp", "Health", "hpperlevel"], ["mp", "Resource", "mpperlevel"],
    ["attackdamage", "Attack damage", "attackdamageperlevel"],
    ["attackspeed", "Attack speed", "attackspeedperlevel", "%"],
    ["armor", "Armor", "armorperlevel"], ["spellblock", "Magic resistance", "spellblockperlevel"],
    ["movespeed", "Move speed"], ["attackrange", "Attack range"],
    ["hpregen", "Health regeneration", "hpregenperlevel"],
    ["mpregen", "Resource regeneration", "mpregenperlevel"],
    ["crit", "Critical strike chance", "critperlevel"],
];

export function championStats(stats = {}) {
    return statFields.filter(([key]) => Number.isFinite(stats?.[key])).map(([key, label, growthKey, growthUnit = ""]) => ({
        key, label, value: stats[key],
        growth: Number.isFinite(stats[growthKey]) ? stats[growthKey] : null,
        growthUnit,
    }));
}

export function skinName(skin, championName) {
    return skin.num === 0 || skin.name === "default" ? `Original ${championName}` : skin.name;
}

export function championArt(championId, skinNum = 0, type = "splash") {
    return `https://ddragon.leagueoflegends.com/cdn/img/champion/${type}/${encodeURIComponent(championId)}_${skinNum}.jpg`;
}
