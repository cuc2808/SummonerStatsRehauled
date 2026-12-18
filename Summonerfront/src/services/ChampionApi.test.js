import { test } from "node:test";
import assert from "node:assert/strict";
import { getChampionAbilities, abilityIconUrl, DATA_DRAGON_VERSION } from "./ChampionApi.js";

function payload() {
    return {
        championId: "Ahri",
        abilities: ["PASSIVE", "Q", "W", "E", "R"].map((slot, index) => ({
            slot,
            name: `Ability ${slot}`,
            image: { full: `Ahri${slot}.png`, group: index === 0 ? "passive" : "spell" },
        })),
    };
}

test("champion cards consume the persisted abilities endpoint and image fields", async (t) => {
    const data = payload();
    const fetch = t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => data }));
    const signal = new AbortController().signal;
    const abilities = await getChampionAbilities("Ahri", signal);
    assert.equal(fetch.mock.calls[0].arguments[0], "/api/champion/Ahri/abilities");
    assert.equal(fetch.mock.calls[0].arguments[1].signal, signal);
    assert.deepEqual(abilities, data.abilities);
    assert.equal(abilityIconUrl(abilities[0]), `https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/passive/AhriPASSIVE.png`);
    assert.equal(abilityIconUrl(abilities[1]), `https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/spell/AhriQ.png`);
});

test("ability errors do not display broken icons or another champion's spells", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 503 }));
    await assert.rejects(getChampionAbilities("Ahri"), /HTTP 503/);
    const data = payload();
    data.championId = "Annie";
    fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => data }));
    await assert.rejects(getChampionAbilities("Ahri"), /unavailable/);
    data.championId = "Ahri";
    data.abilities.pop();
    await assert.rejects(getChampionAbilities("Ahri"), /unavailable/);
});
