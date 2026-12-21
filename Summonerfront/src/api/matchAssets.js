const CDN = "https://ddragon.leagueoflegends.com/";
let versions;
const patches = new Map();
async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Static match icons are unavailable.");
  return response.json();
}
/** One set of static catalogs per patch, shared by cards. No Riot key or match requests. */
export function getMatchAssets(patch) {
  if (!patch || !/^\d+\.\d+$/.test(patch)) return Promise.resolve(null);
  if (patches.has(patch)) return patches.get(patch);
  const request = (async () => {
    if (!versions)
      versions = json(CDN + "api/versions.json").catch((error) => {
        versions = null;
        throw error;
      });
    const version = (await versions).find((value) => value.startsWith(patch + "."));
    if (!version) return null;
    const [items, spells, styles] = await Promise.all([
      json(`${CDN}cdn/${version}/data/en_US/item.json`),
      json(`${CDN}cdn/${version}/data/en_US/summoner.json`),
      json(`${CDN}cdn/${version}/data/en_US/runesReforged.json`),
    ]);
    const runes = {};
    for (const [id, name, file] of [
      [5001, "Health", "StatModsHealthScalingIcon.png"],
      [5002, "Armor", "StatModsArmorIcon.png"],
      [5003, "Magic resist", "StatModsMagicResIcon.png"],
      [5005, "Attack speed", "StatModsAttackSpeedIcon.png"],
      [5007, "Ability haste", "StatModsCDRScalingIcon.png"],
      [5008, "Adaptive force", "StatModsAdaptiveForceIcon.png"],
    ])
      runes[id] = { name, image: `${CDN}cdn/img/perk-images/StatMods/${file}` };
    for (const style of styles)
      runes[style.id] = { name: style.name, image: `${CDN}cdn/img/${style.icon}` };
    for (const style of styles)
      for (const slot of style.slots)
        for (const rune of slot.runes)
          runes[rune.id] = { name: rune.name, image: `${CDN}cdn/img/${rune.icon}` };
    return {
      version,
      items: Object.fromEntries(
        Object.entries(items.data).map(([id, item]) => [
          id,
          { name: item.name, image: `${CDN}cdn/${version}/img/item/${id}.png` },
        ]),
      ),
      spells: Object.fromEntries(
        Object.values(spells.data).map((spell) => [
          spell.key,
          {
            name: spell.name,
            image: `${CDN}cdn/${version}/img/spell/${spell.image.full}`,
          },
        ]),
      ),
      runes,
    };
  })().catch((error) => {
    patches.delete(patch);
    throw error;
  });
  patches.set(patch, request);
  while (patches.size > 4) patches.delete(patches.keys().next().value);
  return request;
}
