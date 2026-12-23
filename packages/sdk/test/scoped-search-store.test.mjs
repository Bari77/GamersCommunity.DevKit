import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { build } from "esbuild";
import { of, Subject } from "rxjs";

// Bundled first: Node does not resolve the extensionless imports of the sources.
const { outputFiles } = await build({
    entryPoints: [join(import.meta.dirname, "../src/search/scoped-search.store.ts")],
    bundle: true,
    format: "esm",
    write: false,
});
const { ScopedSearchStore } = await import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`
);

const result = (publicId) => ({ publicId, creationDate: new Date("2026-01-02T03:04:05Z") });

/** A chess game searching its clubs and its players. */
class ChessSearchStore extends ScopedSearchStore {
    requests = [];
    answer = () => of({ items: [], hasMore: false });

    clubs = this.source("clubs", (criteria, page) => this.ask("clubs", criteria, page));
    players = this.source("players", (criteria, page) => this.ask("players", criteria, page));

    constructor() {
        super({ query: "", scope: "all" });
    }

    ask(scope, criteria, page) {
        this.requests.push({ scope, query: criteria.query, ...page });
        return this.answer(scope, criteria, page);
    }
}

test("The overview reads every type and never pages", async () => {
    const store = new ChessSearchStore();
    store.answer = (scope) => of({ items: [result(`${scope}-1`)], hasMore: true });
    await store.search({ query: "a", scope: "all" });

    assert.deepEqual(store.requests, [
        { scope: "clubs", query: "a", take: 20 },
        { scope: "players", query: "a", take: 20 },
    ]);
    assert.equal(store.hasMore(), false);
    assert.equal(store.isEmpty(), false);
    assert.equal(store.loading(), false);
});

test("A tab reads its type only and empties the other", async () => {
    const store = new ChessSearchStore();
    store.answer = (scope) => of({ items: [result(`${scope}-1`)], hasMore: true });
    await store.search({ query: "", scope: "all" });
    await store.search({ query: "", scope: "players" });

    assert.deepEqual(store.clubs(), []);
    assert.equal(store.players().length, 1);
    assert.equal(store.hasMore(), true);
});

test("The next page starts after the last result and drops the ones already shown", async () => {
    const store = new ChessSearchStore();
    store.answer = () => of({ items: [result("p1"), result("p2")], hasMore: true });
    await store.search({ query: "", scope: "players" });
    store.answer = () => of({ items: [result("p2"), result("p3")], hasMore: false });
    await store.loadMore();

    assert.deepEqual(store.requests.at(-1), {
        scope: "players",
        query: "",
        take: 20,
        beforeCreationDate: "2026-01-02T03:04:05.000Z",
        beforePublicId: "p2",
    });
    assert.deepEqual(
        store.players().map((player) => player.publicId),
        ["p1", "p2", "p3"],
    );
    assert.equal(store.hasMore(), false);
});

test("A late answer never replaces the results of a newer search", async () => {
    const store = new ChessSearchStore();
    const slow = new Subject();
    store.answer = (_scope, criteria) =>
        criteria.query === "old" ? slow : of({ items: [result("new")], hasMore: false });
    const old = store.search({ query: "old", scope: "players" });
    await store.search({ query: "new", scope: "players" });
    slow.next({ items: [result("old")], hasMore: true });
    slow.complete();
    await old;

    assert.equal(store.players()[0].publicId, "new");
    assert.equal(store.hasMore(), false);
});
