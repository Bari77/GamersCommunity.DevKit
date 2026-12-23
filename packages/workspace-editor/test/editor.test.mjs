// Opens the editor on a minimal game, as `gc-workspace edit` does for a real one, in a real browser.
// Vite, the Angular plugin and the Angular compiler must agree on every bump: this is where they would not.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { basename, dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

const PACKAGE = join(import.meta.dirname, "..");
const CLI = join(PACKAGE, "bin/gc-workspace.mjs");
// At the root, so that the game, its widgets and the editor all find the same Angular in the node_modules next to it.
const GAME = join(PACKAGE, "../../.gc-workspace/test-game");
const LAYOUT = join(GAME, "config/player/workspace.default.json");

let editor, browser, port;
let output = "";

before(async () => {
    rmSync(GAME, { recursive: true, force: true });
    cpSync(join(import.meta.dirname, "game"), GAME, { recursive: true });
    for (const name of ["sdk", "theme", "ui", "widgets"]) {
        cpSync(join(PACKAGE, "..", name), join(GAME, "node_modules/@gamerscommunity-dev", `gc-${name}`), {
            recursive: true,
            filter: (source) => !["node_modules", "dist"].includes(basename(source)),
        });
    }

    const localize = dirname(createRequire(import.meta.url).resolve("@angular/localize/package.json"));
    cpSync(localize, join(GAME, "node_modules/@angular/localize"), { recursive: true });

    port = await freePort();
    editor = spawn(process.execPath, [CLI, "edit", "--root", GAME, "--port", String(port)], {
        // Its own group, to stop Vite with it.
        detached: process.platform !== "win32",
    });
    for (const stream of [editor.stdout, editor.stderr]) stream.on("data", (chunk) => (output += chunk));
    browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
});

after(async () => {
    await browser?.close();
    if (editor?.pid && editor.exitCode === null) {
        if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(editor.pid), "/t", "/f"]);
        else process.kill(-editor.pid, "SIGKILL");
    }
    rmSync(GAME, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test("The command line validates the layout of a game", () => {
    const valid = validate();
    assert.equal(valid.status, 0, valid.stderr);
    assert.match(valid.stdout, /No issues found/);

    const saved = readFileSync(LAYOUT, "utf8");
    writeFileSync(LAYOUT, saved.replace('"type": "items"', '"type": "nope"'));
    const invalid = validate();
    writeFileSync(LAYOUT, saved);
    assert.equal(invalid.status, 1);
    assert.match(invalid.stdout, /Unknown widget type "nope"/);
});

test("The editor shows the widgets of the game and saves the layout", async () => {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
        // The editor has no favicon.
        if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
            errors.push(message.text());
        }
    });

    try {
        await waitForEditor();
        await page.goto(`http://localhost:${port}`);
        await page.getByText("Preview sword").waitFor({ timeout: 60_000 });
        await page.getByText("Be nice").waitFor();

        await page.getByRole("button", { name: "Remove widget" }).first().click();
        const saved = page.waitForResponse((response) => response.request().method() === "PUT");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        assert.equal((await saved).status(), 200);
    } catch (error) {
        const body = await page.innerText("body").catch(() => "");
        throw new Error([error.message, body, ...errors, output].join("\n"), { cause: error });
    }

    const layout = JSON.parse(readFileSync(LAYOUT, "utf8"));
    assert.equal(layout.version, 2);
    assert.equal(layout.pages[0].widgets.length, 1);
    assert.deepEqual(errors, []);
});

function validate() {
    return spawnSync(process.execPath, [CLI, "validate", "--all", "--root", GAME], { encoding: "utf8" });
}

async function waitForEditor() {
    for (let attempt = 0; attempt < 120; attempt++) {
        if (editor.exitCode !== null) throw new Error("The editor stopped");
        const ready = await fetch(`http://localhost:${port}`).then(
            (response) => response.ok,
            () => false,
        );
        if (ready) return;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error("The editor did not start");
}

/** A free port whose next one, taken by the save API, is free too. */
async function freePort() {
    const listen = (wanted) =>
        new Promise((resolve) => {
            const probe = createServer();
            probe.once("error", () => resolve(null));
            probe.listen(wanted, () => {
                const { port: free } = probe.address();
                probe.close(() => resolve(free));
            });
        });
    for (;;) {
        const first = await listen(0);
        if (first < 65_535 && (await listen(first + 1))) return first;
    }
}
