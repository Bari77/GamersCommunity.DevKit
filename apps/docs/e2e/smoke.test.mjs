// Opens the production build of the docs in a real browser: every page runs the real gc-ui and gc-widgets components.
// A dependency that still compiles but no longer boots, renders or sanitizes fails here.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { after, before, test } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const ROOT = join(import.meta.dirname, "../dist/browser");
const RICH_HTML_UTILS = join(import.meta.dirname, "../../../packages/ui/src/rich-text/rich-html.utils.ts");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

let server, browser, origin;

before(async () => {
    server = createServer(async (request, response) => {
        const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
        const file = extname(path) ? path : "index.html";
        try {
            const body = await readFile(join(ROOT, file));
            response.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream" }).end(body);
        } catch {
            response.writeHead(404).end();
        }
    });
    await new Promise((resolve) => server.listen(0, "localhost", resolve));
    origin = `http://localhost:${server.address().port}`;
    browser = await chromium.launch({
        executablePath: process.env.CHROME_BIN,
        // Nothing but this test answers: images and players hosted elsewhere must not decide the result.
        args: ["--no-sandbox", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"],
    });
});

after(async () => {
    await browser?.close();
    server?.close();
});

async function open(t, path) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    page.setDefaultTimeout(20_000);
    t.after(() => page.close());
    page.errors = [];
    page.on("pageerror", (error) => page.errors.push(error.message));
    page.on("console", (message) => {
        if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
            page.errors.push(message.text());
        }
    });
    page.on("response", (response) => {
        if (response.url().startsWith(origin) && response.status() >= 400) {
            page.errors.push(`${response.status()} ${response.url()}`);
        }
    });
    await page.goto(`${origin}/${path}`);
    await page.locator(".page__title").waitFor();
    return page;
}

test("Every page of the menu renders", async (t) => {
    const page = await open(t, "");
    const paths = await page
        .locator("nav a[href^='/']")
        .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))]);
    assert.ok(paths.length > 20, `Only ${paths.length} pages in the menu`);

    for (const path of paths) {
        await page.locator(`nav a[href='${path}']`).first().click();
        await page.waitForURL(`${origin}${path}`);
        await page.locator(".page__title").waitFor();

        assert.deepEqual(page.errors, [], path);
    }
});

test("The rich editor formats the text it receives and publishes the HTML", async (t) => {
    const page = await open(t, "ui/rich-text");
    const editor = page.locator("gc-rich-editor").first();
    const rendered = page.locator("gc-rich-content").first();

    await editor.locator(".ProseMirror").click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Hello team");
    await page.keyboard.press("Control+a");
    await editor.getByRole("button", { name: "B", exact: true }).click();
    await editor.getByRole("button", { name: "H2" }).click();

    await rendered.locator("h2 strong", { hasText: "Hello team" }).waitFor();
    await editor.locator(".gc-rich-editor__counter", { hasText: /^\s*10\b/ }).waitFor();
    assert.deepEqual(page.errors, []);
});

test("The rich editor stops at its maximum length", async (t) => {
    const page = await open(t, "ui/rich-text");
    const surface = page.locator("gc-rich-editor").nth(1).locator(".ProseMirror");

    await surface.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("a".repeat(130));

    assert.equal(await surface.innerText(), "a".repeat(120));
});

test("DOMPurify still removes what rich content must not render", async (t) => {
    const { outputFiles } = await build({
        stdin: {
            contents: `export { default as purify } from "dompurify"; export * from ${JSON.stringify(RICH_HTML_UTILS)};`,
            resolveDir: import.meta.dirname,
        },
        bundle: true,
        format: "iife",
        globalName: "gc",
        write: false,
    });
    const page = await open(t, "ui/rich-text");
    await page.evaluate(outputFiles[0].text + ";window.gc = gc;");

    const clean = (html) =>
        page.evaluate((value) => window.gc.purify.sanitize(value, window.gc.RICH_HTML_PURIFY_CONFIG), html);

    assert.equal(await clean("<p>Hi<script>alert(1)</script></p>"), "<p>Hi</p>");
    assert.equal(await clean('<p onclick="alert(1)" data-x="1">Hi</p>'), "<p>Hi</p>");
    assert.equal(await clean('<a href="javascript:alert(1)">Hi</a>'), "<a>Hi</a>");
    assert.equal(await clean('<img src="x" onerror="alert(1)"><iframe src="https://example.com"></iframe>'), "");
    assert.equal(
        await clean('<h2><span style="color: #00d68f">Hi</span></h2>'),
        '<h2><span style="color: #00d68f">Hi</span></h2>',
    );
});

test("The grid places the widgets side by side", async (t) => {
    const page = await open(t, "widgets/workspace");
    const widgets = page.locator("gc-widget-workspace gridster-item");
    await page.getByText("Ma chaîne").first().waitFor();

    const [notes, links, twitch] = await Promise.all([0, 1, 2].map((index) => widgets.nth(index).boundingBox()));

    // Columns 0 to 5 and 6 to 11, on the same row, then one right below.
    assert.equal(notes.y, links.y);
    assert.ok(links.x >= notes.x + notes.width, "The second widget is not on the right of the first one");
    assert.ok(Math.abs(notes.width - links.width) < 1, "Two widgets of 6 columns do not have the same width");
    assert.ok(notes.height > links.height, "5 rows are not higher than 3");
    assert.ok(twitch.y >= links.y + links.height, "The third widget is not below the second one");
});

test("A workspace is edited, saved and kept", async (t) => {
    const page = await open(t, "widgets/workspace");
    const workspace = page.locator("gc-widget-workspace").first();
    const widgets = workspace.locator("gridster-item");

    await workspace.getByText("À propos").waitFor();
    assert.equal(await widgets.count(), 5);

    await workspace.getByRole("button", { name: "Modifier", exact: true }).click();
    await workspace.getByRole("button", { name: "Ajouter un widget" }).click();
    await page.locator("gc-widget-picker").getByText("Un bloc de texte libre.").click();
    await widgets.nth(5).waitFor();
    await workspace.getByRole("button", { name: "Enregistrer", exact: true }).click();

    await workspace.getByRole("button", { name: "Modifier", exact: true }).waitFor();
    await workspace.getByText("Un mot sur moi.").waitFor();
    assert.equal(await widgets.count(), 6);
    assert.deepEqual(page.errors, []);
});

test("Leaving the edition drops the changes", async (t) => {
    const page = await open(t, "widgets/workspace");
    const workspace = page.locator("gc-widget-workspace").first();
    const widgets = workspace.locator("gridster-item");

    await workspace.getByRole("button", { name: "Modifier", exact: true }).click();
    await workspace.getByRole("button", { name: "Retirer le widget" }).first().click();
    await page.waitForFunction(() => document.querySelectorAll("gridster-item").length === 4);
    await workspace.getByRole("button", { name: "Annuler", exact: true }).click();

    await page.waitForFunction(() => document.querySelectorAll("gridster-item").length === 5);
    assert.equal(await widgets.count(), 5);
});

test("A video of another site loads after a click, and the choice to always load it can be taken back", async (t) => {
    const page = await open(t, "widgets/built-in");
    const video = page.locator("gc-external-player").first();
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));

    await video.getByRole("button", { name: "Play the video" }).waitFor();
    assert.equal(await page.locator("iframe").count(), 0);

    await video.getByRole("checkbox").check();
    await video.getByRole("button", { name: "Play the video" }).click();
    await video.locator("iframe").waitFor();
    assert.ok(requests.some((url) => url.startsWith("https://www.youtube-nocookie.com/embed/")));

    await page.reload();
    await video.locator("iframe").waitFor();
    await video.getByRole("button", { name: "Ask again before loading YouTube" }).click();
    await video.getByRole("button", { name: "Play the video" }).waitFor();
    assert.equal(await video.locator("iframe").count(), 0);
});

test("The conduct dialog wants a rule, and an explanation before a removal", async (t) => {
    const page = await open(t, "ui/conduct-dialog");
    const dialog = page.getByRole("dialog");

    await page.getByRole("button", { name: "Supprimer", exact: true }).click();
    const submit = dialog.getByRole("button", { name: "Delete and tell the author" });
    await dialog.getByRole("radio", { name: "Private information" }).check();
    assert.ok(await submit.isDisabled());
    await dialog.getByRole("textbox").fill("Phone number of another player");
    await submit.click();
    await page.locator(".gcd-state", { hasText: "privacy Phone number of another player" }).waitFor();

    await page.getByRole("button", { name: "Signaler", exact: true }).click();
    const send = dialog.getByRole("button", { name: "Send the report" });
    assert.ok(await send.isDisabled());
    await dialog.getByRole("radio", { name: "Private information" }).check();
    await send.click();
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(page.errors, []);
});
