import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("tracked accounts link to their own encoded account pages", async () => {
    const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: { getItem: () => null },
    });
    const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom" });
    try {
        const { default: UserOverview } = await server.ssrLoadModule("/src/pages/UserOverview.jsx");
        const { ProfileContext } = await server.ssrLoadModule("/src/components/ProfileContext.js");
        const render = (trackedAccounts) => renderToStaticMarkup(
            React.createElement(MemoryRouter, null,
                React.createElement(ProfileContext.Provider, {
                    value: { profile: { trackedAccounts }, loading: false, error: "" },
                }, React.createElement(UserOverview)))
        );
        const html = render([
            { gameName: "A B", tagLine: "C#D", region: "eun1" },
            { gameName: "A B", tagLine: "C#D", region: "euw1" },
        ]);
        assert.match(html, /href="\/account\/A%20B\/C%23D\/eun1"/);
        assert.match(html, /href="\/account\/A%20B\/C%23D\/euw1"/);
        assert.equal((html.match(/>View Account<\/a>/g) || []).length, 2);
        assert.doesNotMatch(render([]), />View Account<\/a>/);
    } finally {
        await server.close();
        if (previousStorage) Object.defineProperty(globalThis, "localStorage", previousStorage);
        else delete globalThis.localStorage;
    }
});
