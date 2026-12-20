import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import { matchMode } from "../services/MatchApi.js";

test("runes omit unused slots, roles have names and unfinished pages offer working navigation", async () => {
    const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom" });
    try {
        const { default: Equipment } = await server.ssrLoadModule("/src/components/MatchEquipment.jsx");
        const html = renderToStaticMarkup(React.createElement(Equipment, { player: { runes: [8005, 0, null] }, assets: { runes: { 8005: { name: "Press the Attack", image: "/rune.png" } } } }));
        assert.match(html, /Press the Attack/); assert.doesNotMatch(html, /Empty slot|Runes unavailable/);
        assert.equal((html.match(/<img /g) || []).length, 1);
        const { default: Role } = await server.ssrLoadModule("/src/components/MatchRole.jsx");
        assert.match(renderToStaticMarkup(React.createElement(Role, { role: "UTILITY" })), /Support/);
        const { default: Page } = await server.ssrLoadModule("/src/pages/Community.jsx");
        const page = renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Page)));
        assert.match(page, /COMING SOON/); assert.match(page, /href="\/champions"/);
        assert.equal(matchMode({ queueId: 710, gameMode: "CLASSIC" }), "Ranked 5s");
    } finally { await server.close(); }
});
