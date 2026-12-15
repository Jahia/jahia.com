import { test } from "node:test";
import assert from "node:assert/strict";
import { isDirectAccessLanding } from "../src/templates/directAccessLanding.ts";

function fixture(selected = "landing") {
  const parent = {
    isNodeType: (type) => type === "jnt:navMenuText",
    hasProperty: (name) => name === "navLandingPage",
    getProperty: () => ({
      getValue: () => ({ getNode: () => ({ getIdentifier: () => selected }) }),
    }),
  };
  return {
    parent,
    page: {
      isNodeType: (type) => type === "jnt:page",
      getParent: () => parent,
      getIdentifier: () => "landing",
    },
  };
}

test("identifies only the configured section landing, independently of URL and name", () => {
  const { page, parent } = fixture();
  const dependencies = [];
  assert.equal(
    isDirectAccessLanding(page, (node) => dependencies.push(node)),
    true,
  );
  assert.deepEqual(dependencies, [parent]);
  assert.equal(isDirectAccessLanding(fixture("different-page").page), false);
});

test("ordinary pages and non-page resources keep their discovery links", () => {
  const { page } = fixture();
  assert.equal(isDirectAccessLanding({ ...page, isNodeType: () => false }), false);
  assert.equal(
    isDirectAccessLanding({ ...page, getParent: () => ({ isNodeType: () => false }) }),
    false,
  );
});

test("an absent or stale optional reference does not suppress unrelated content", () => {
  const { page, parent } = fixture();
  assert.equal(
    isDirectAccessLanding({ ...page, getParent: () => ({ ...parent, hasProperty: () => false }) }),
    false,
  );
  assert.equal(
    isDirectAccessLanding({
      ...page,
      getParent: () => {
        throw Error("Unavailable ancestor");
      },
    }),
    false,
  );
});
