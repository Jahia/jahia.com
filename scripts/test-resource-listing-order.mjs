import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { sortResourcePages } from "../src/utils/resourceListingOrder.ts";

const page = (createdAt, updatedAt) => ({
  hasProperty: (name) => name === "resourceUpdatedAt" && updatedAt !== undefined,
  getPropertyAsString: (name) => (name === "resourceUpdatedAt" ? updatedAt : createdAt),
});

test("only an explicit update overrides the resource's creation date", () => {
  const newPage = page("2026-03-03");
  const ordinary = page("2026-02-02", "invalid");
  const old = page("2026-01-01", "2026-04-04");
  const input = [newPage, ordinary, old];

  assert.deepEqual(sortResourcePages(input), [old, newPage, ordinary]);
  assert.deepEqual(input, [newPage, ordinary, old]);
});

test("clearing an update keeps the original query order and ties remain stable", () => {
  const old = page("2026-01-01");
  const newPage = page("2026-02-02");
  const input = [newPage, old];
  assert.equal(sortResourcePages(input), input);

  const revised = page("2026-01-01", "2026-02-02");
  assert.deepEqual(sortResourcePages([newPage, revised]), [newPage, revised]);
});

test("the checkbox stores a date only when checked and clears it when unchecked", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../javascript/apps/jahia.json", import.meta.url)),
  );
  const entry = new URL("../" + manifest.jahia.apps.jahia, import.meta.url);
  const registry = new Map([["selectorType/Checkbox", { cmp: "Checkbox" }]]);
  const now = "2026-04-04T15:00:00.000Z";
  const window = {
    jahia: {
      i18n: { addResourceBundle() {} },
      uiExtender: {
        registry: {
          get: (type, key) => registry.get(type + "/" + key),
          add: (type, key, value) => registry.set(type + "/" + key, value),
        },
      },
    },
  };
  runInNewContext(readFileSync(entry, "utf8"), {
    window,
    Date: class extends Date {
      constructor() {
        super(now);
      }
    },
  });

  const selector = registry.get("selectorType/JahiacomResourceUpdate");
  const changed = [];
  const onChange = (value) => changed.push(value);
  const empty = selector.cmp({ value: null, onChange });
  const marked = selector.cmp({ value: "2026-02-01T10:00:00Z", onChange });
  assert.equal(empty.type, "Checkbox");
  assert.equal(empty.props.value, false);
  assert.equal(marked.props.value, true);
  assert.deepEqual(changed, []);
  empty.props.onChange(true);
  marked.props.onChange(false);
  assert.deepEqual(changed, [now, null]);
});
