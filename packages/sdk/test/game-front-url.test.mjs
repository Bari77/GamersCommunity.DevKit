import assert from "node:assert/strict";
import { test } from "node:test";
import { toLocalizedFrontUrl, toLocalizedLogoUrl } from "../src/platform/game-front-url.ts";

const FRONT = "https://chess.test/arena";

test("A production page reads the game in the folder of its language", () => {
    const page = "https://gc.test/fr-FR/";
    assert.equal(toLocalizedFrontUrl(FRONT, page), "https://chess.test/arena/fr-FR");
    assert.equal(toLocalizedLogoUrl(`${FRONT}/logo.png`, FRONT, page), "https://chess.test/arena/fr-FR/logo.png");
});

test("A page under ng serve reads the game at its root", () => {
    const page = "http://localhost:4200/";
    assert.equal(toLocalizedFrontUrl(`${FRONT}/`, page), FRONT);
    assert.equal(toLocalizedLogoUrl(`${FRONT}/logo.png`, FRONT, page), `${FRONT}/logo.png`);
});

test("A logo hosted elsewhere is left alone", () => {
    const logo = "https://cdn.test/logo.png";
    assert.equal(toLocalizedLogoUrl(logo, FRONT, "https://gc.test/fr-FR/"), logo);
    assert.equal(toLocalizedLogoUrl(logo, null, "https://gc.test/fr-FR/"), logo);
});
