import assert from "node:assert/strict";
import { test } from "node:test";
import { moderatesGame } from "../src/platform/moderates-game.ts";

const CHESS = "/chess-arena";

test("Staff of the site moderates every game", () => {
    assert.equal(moderatesGame({ siteRoles: ["admin"] }, CHESS), true);
    assert.equal(moderatesGame({ siteRoles: ["Moderator"] }, CHESS), true);
});

test("Staff of a game moderates that game only", () => {
    const session = { siteRoles: ["member"], gameRoles: [{ gameUrlValue: CHESS, code: "moderator" }] };
    assert.equal(moderatesGame(session, CHESS), true);
    assert.equal(moderatesGame(session, "/other-game"), false);
});

test("Players and visitors moderate nothing", () => {
    assert.equal(moderatesGame({ gameRoles: [{ gameUrlValue: CHESS, code: "member" }] }, CHESS), false);
    assert.equal(moderatesGame({}, CHESS), false);
    assert.equal(moderatesGame(null, CHESS), false);
});
