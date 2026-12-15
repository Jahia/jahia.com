import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const jsx = (type, props) => ({ type, props });
const payloadFrom = (tree) =>
  JSON.parse(tree.props.children[1].props.children.props["data-glossary-resources"]);

const load = (file, imports, globals = {}) => {
  const exports = {};
  const output = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  vm.runInNewContext(output, {
    exports,
    ...globals,
    require(name) {
      assert.ok(Object.hasOwn(imports, name), `Unexpected runtime dependency: ${name}`);
      return imports[name];
    },
  });
  return exports;
};

test("the historical FAQ fields stay editable in Content Editor", () => {
  const config = (kind) =>
    JSON.parse(
      readFileSync(
        new URL(
          `../settings/content-editor-forms/${kind}/jahiacom_glossaryEntry.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
  const fieldset = config("fieldsets");
  const form = config("forms");
  const fields = form.sections
    .flatMap((section) => section.fieldSets ?? [])
    .flatMap((group) => group.fields ?? []);

  for (const name of ["faq", "faqItems"]) {
    const field = fields.find((entry) => entry.name === name);
    const overrides = fieldset.fields.find((entry) => entry.name === name);
    assert.ok(field, name);
    assert.notEqual(field.hide, true);
    assert.notEqual(field.readOnly, true);
    assert.notEqual(overrides?.hide, true);
    assert.notEqual(overrides?.readOnly, true);
  }
});

test("the legacy suggestions URL returns no results even with automatic settings enabled", () => {
  let view;
  let template;
  const headers = [];
  load("../src/contents/GlossaryEntry/suggestions.server.tsx", {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@jahia/javascript-modules-library": {
      jahiaComponent: (configuration, component) => {
        template = configuration;
        view = component;
      },
    },
  });
  const context = {
    renderContext: {
      getResponse: () => ({ setHeader: (...args) => headers.push(args) }),
    },
  };
  assert.equal(template.componentType, "template");
  assert.equal(template.nodeType, "jahiacom:glossaryEntry");
  assert.equal(template.name, "suggestions");
  const rendered = view({ autoLinks: true, resourceDisplayCount: "9" }, context);
  assert.equal(rendered.props.children[0].props.children.props.content, "noindex");
  assert.deepEqual(payloadFrom(rendered), { resources: [], terms: [] });
  assert.deepEqual(headers[0], ["X-Robots-Tag", "noindex"]);
});
