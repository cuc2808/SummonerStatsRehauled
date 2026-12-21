import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

test("admin UI requires exact deletion confirmation and disables self-deletion", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: Confirmation } = await server.ssrLoadModule(
      "/src/components/admin/DeleteUserConfirmation.jsx",
    );
    const target = { id: 2, username: "Player" };
    const button = (confirmation, busy = false) =>
      renderToStaticMarkup(
        React.createElement(Confirmation, { target, confirmation, busy }),
      ).match(/<button[^>]*>\s*(Permanently delete user|Deleting\.\.\.)/)[0];
    assert.match(button("Other"), /disabled/);
    assert.doesNotMatch(button("Player"), /disabled/);
    assert.match(button("Player", true), /disabled/);
    const { default: Table } = await server.ssrLoadModule(
      "/src/components/admin/AdminUsersTable.jsx",
    );
    const html = renderToStaticMarkup(
      React.createElement(Table, {
        users: [
          { id: 1, username: "Admin", roles: ["ADMIN"] },
          { ...target, roles: ["USER"] },
        ],
        currentUsername: "Admin",
        total: 2,
        offset: 0,
        busy: false,
      }),
    );
    assert.match(html, /<button[^>]*disabled[^>]*aria-label="Delete Admin"/);
    assert.doesNotMatch(
      html.match(/<button[^>]*aria-label="Delete Player"/)[0],
      /disabled/,
    );
  } finally {
    await server.close();
  }
});
