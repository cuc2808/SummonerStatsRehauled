import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import { championText, rankValues, championStats } from "../utils/championDetails.js";

test("champion descriptions preserve text and rank values preserve zero costs", () => {
  assert.equal(
    championText("<b>Fox &amp; Fire</b><br>Costs &#48; Mana."),
    "Fox & Fire\nCosts 0 Mana.",
  );
  assert.equal(rankValues([0, 0, 0], " Mana"), "0 Mana");
  assert.equal(rankValues([7, 6, 5], " s"), "7 / 6 / 5 s");
  assert.equal(rankValues([]), null);
  const stats = championStats({ hp: 590, hpperlevel: 104, crit: 0, critperlevel: 0 });
  assert.equal(stats.find((stat) => stat.key === "crit").value, 0);
  assert.equal(stats.find((stat) => stat.key === "hp").growth, 104);
  assert.equal(stats.length, 2);
});

test("champion pages show the stored story, kit, stats, tips and original skin", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: ChampionProfile } = await server.ssrLoadModule(
      "/src/components/champions/ChampionProfile.jsx",
    );
    const { default: AbilityDetails } = await server.ssrLoadModule(
      "/src/components/champions/AbilityDetails.jsx",
    );
    const champion = {
      id: "Ahri",
      name: "Ahri",
      title: "the Nine-Tailed Fox",
      partype: "Mana",
      blurb: "Short introduction.",
      lore: "A longer champion story.",
      tags: ["Mage", "Assassin"],
      info: { attack: 3, defense: 4, magic: 8, difficulty: 5 },
      stats: { hp: 590, hpperlevel: 104, crit: 0, critperlevel: 0 },
      allytips: ["Friendly advice."],
      enemytips: ["Counterplay advice."],
      skins: [
        { id: "103001", name: "Test skin", num: 1 },
        { id: "103000", name: "Ahri", num: 0 },
      ],
    };
    const abilities = ["PASSIVE", "Q", "W", "E", "R"].map((slot, index) => ({
      slot,
      name: `Ability ${slot}`,
      description: "<b>Formatted</b> ability description.",
      image: { full: `Ahri${slot}.png`, group: index ? "spell" : "passive" },
      cooldown: [],
      cost: [],
      range: [],
    }));
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ChampionProfile, { champion, abilities }),
      ),
    );
    for (const text of [
      "Ahri",
      "A longer champion story.",
      "Friendly advice.",
      "Counterplay advice.",
      "590",
      "Original Ahri",
      "Ability PASSIVE",
    ]) {
      assert.ok(html.includes(text), `Missing ${text}`);
    }
    assert.match(html, /href="\/champions"/);
    assert.match(html, /alt="Original Ahri splash art"/);
    assert.match(html, /Ahri_0\.jpg/);
    assert.equal((html.match(/aria-pressed="false"/g) || []).length, 5);
    assert.match(html, /aria-label="Choose a skin"/);
    assert.match(html, /aria-label="Original Ahri"/);
    assert.doesNotMatch(html, /type="range"/);
    const active = renderToStaticMarkup(
      React.createElement(AbilityDetails, {
        ability: { ...abilities[1], cost: [0, 0, 0], cooldown: [7, 6, 5], range: [900] },
        resource: "Mana",
      }),
    );
    assert.match(active, /0 Mana/);
    assert.match(active, /7 \/ 6 \/ 5 s/);
    assert.doesNotMatch(active, /<b>/);
  } finally {
    await server.close();
  }
});
