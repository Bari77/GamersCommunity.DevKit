import assert from "node:assert/strict";
import { test } from "node:test";
import { SearchParamUtils } from "../src/search/search-param.utils.ts";

test("A missing, blank or invalid number is no filter", () => {
    for (const value of [null, "", "  ", "abc", "Infinity"]) {
        assert.equal(SearchParamUtils.number(value), null);
        assert.equal(SearchParamUtils.positive(value), null);
    }
});

test("Zero is an id but not a minimum", () => {
    assert.equal(SearchParamUtils.number("0"), 0);
    assert.equal(SearchParamUtils.positive("0"), null);
    assert.equal(SearchParamUtils.positive(-3), null);
    assert.equal(SearchParamUtils.positive(Number.NaN), null);
});

test("Fields give numbers, addresses give text", () => {
    assert.equal(SearchParamUtils.positive(12), 12);
    assert.equal(SearchParamUtils.positive("12"), 12);
});
