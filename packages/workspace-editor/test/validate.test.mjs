import assert from "node:assert/strict";
import { test } from "node:test";
import { hasErrors, validateWorkspaceLayout } from "../dist/index.js";

const CATALOG = [
    { type: "items", label: "Items", cols: 6, rows: 4, unique: true },
    {
        type: "links",
        label: "Links",
        cols: 6,
        rows: 3,
        fields: [
            { key: "limit", type: "number", label: "Limit" },
            {
                key: "links",
                type: "list",
                label: "Links",
                itemFields: [{ key: "url", type: "url", label: "Address" }],
            },
        ],
    },
];
const widget = (overrides = {}) => ({ id: "w", type: "items", x: 0, y: 0, cols: 6, rows: 4, ...overrides });
const layout = (widgets, page = {}) => ({ version: 2, pages: [{ id: "home", title: "Home", widgets, ...page }] });
const validate = (value) => validateWorkspaceLayout(value, CATALOG, 12, [{ value: "public", label: "Public" }]);
const errorPaths = (value) =>
    validate(value)
        .filter((issue) => issue.severity === "error")
        .map((issue) => issue.path);

test("A correct layout has no issue", () => {
    const links = widget({ type: "links", x: 6, settings: { limit: 3, links: [{ url: "https://example.com" }] } });

    assert.deepEqual(validate(layout([widget(), links], { visibility: "public" })), []);
});

const INVALID = {
    "not an object": [null, "layout"],
    "an old version": [{ ...layout([]), version: 1 }, "version"],
    "no page": [{ version: 2, pages: [] }, "pages"],
    "a blank page title": [layout([], { title: " " }), "pages[0].title"],
    "an unknown visibility": [layout([], { visibility: "secret" }), "pages[0].visibility"],
    "a page without widgets": [layout(undefined), "pages[0].widgets"],
    "a widget without type": [layout([widget({ type: "" })]), "pages[0].widgets[0].type"],
    "an unknown widget": [layout([widget({ type: "nope" })]), "pages[0].widgets[0].type"],
    "a size that is not a number": [layout([widget({ cols: "6" })]), "pages[0].widgets[0].cols"],
    "a widget out of the grid": [layout([widget({ x: 7 })]), "pages[0].widgets[0]"],
    "a unique widget used twice": [layout([widget(), widget({ x: 6 })]), "pages"],
    "a list that is not an array": [
        layout([widget({ type: "links", settings: { links: {} } })]),
        "pages[0].widgets[0].settings.links",
    ],
    "a number field with text": [
        layout([widget({ type: "links", settings: { limit: "many" } })]),
        "pages[0].widgets[0].settings.limit",
    ],
};

for (const [name, [value, path]] of Object.entries(INVALID)) {
    test(`Refuses ${name}`, () => {
        assert.ok(errorPaths(value).includes(path), JSON.stringify(validate(value)));
    });
}

test("A widget that ends on the last column fits", () => {
    assert.deepEqual(errorPaths(layout([widget({ x: 6 })])), []);
});

test("An unexpected setting is only a warning", () => {
    const issues = validate(layout([widget({ type: "links", settings: { color: "red" } })]));

    assert.deepEqual(
        issues.map((issue) => [issue.path, issue.severity]),
        [["pages[0].widgets[0].settings.color", "warning"]],
    );
    assert.equal(hasErrors(issues), false);
});
