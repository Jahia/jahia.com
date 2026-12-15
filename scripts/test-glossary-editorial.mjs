import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (name === "@jahia/javascript-modules-library")
      return { url: "glossary-editorial:jahia", shortCircuit: true };
    if (name.endsWith(".js") && ctx.parentURL?.includes("/src/")) {
      const url = new URL(name.replace(/\.js$/, ".ts"), ctx.parentURL);
      if (existsSync(fileURLToPath(url))) return next(url.href, ctx);
    }
    return next(name, ctx);
  },
  load(url, ctx, next) {
    if (url === "glossary-editorial:jahia")
      return {
        format: "module",
        shortCircuit: true,
        source: `export const buildNodeUrl=node=>'/native/'+node.getIdentifier()+'.html';`,
      };
    return next(url, ctx);
  },
});
const { faqBlocks } = await import("../src/contents/GlossaryEntry/faqBlocks.ts");
const { sanitizeHtml } = await import("../src/contents/GlossaryEntry/sanitizeHtml.ts");
const { entrySchemas, faqQuestions } =
  await import("../src/contents/GlossaryEntry/structuredData.ts");
const { manualResources } = await import("../src/contents/GlossaryEntry/manualResources.server.ts");

test("FAQ pairs preserve rich answers, heading wrappers and text before the questions", () => {
  const html =
    '<p>Intro</p><div><h3>Question <em>one</em>?</h3><p>A <strong>rich</strong> answer.</p><ul><li>One</li><li>Two</li></ul><h3>Question two?</h3><p><a href="/resource">Read more</a></p></div>';
  const b = faqBlocks(sanitizeHtml(html));
  assert.equal(b.length, 3);
  assert.equal(b[0].question, undefined);
  assert.equal(b[1].question, "Question one?");
  assert.match(b[1].html, /<strong>rich<\/strong>/);
  assert.match(b[1].html, /<ul><li>One/);
  assert.equal(b[2].question, "Question two?");
  assert.match(b[2].html, /href="\/resource"/);
});
test("FAQ rendering keeps the sanitizer boundary and does not permit injected styles or scripts", () => {
  const b = faqBlocks(
    sanitizeHtml(
      '<h3 onclick="evil()">Safe?</h3><p style="color:red">Answer<script>evil()</script><img src="javascript:evil()" onerror="evil()"></p>',
    ),
  );
  assert.equal(b[0].question, "Safe?");
  assert.doesNotMatch(b[0].html, /evil\(|onerror|style=/);
});
test("DefinedTerm uses index label; WebPage, H1 input and FAQPage remain unchanged", () => {
  const base = {
    url: "https://example.test/agentic-ai",
    title: "What is agentic AI?",
    summary: "A definition.",
    slug: "agentic-ai",
    language: "en",
    faq: "<h3>Question?</h3><p>Answer.</p>",
    breadcrumbs: [],
  };
  const before = entrySchemas(base),
    after = entrySchemas({ ...base, indexLabel: " Agentic AI " });
  assert.equal(after.find((x) => x["@type"] === "DefinedTerm").name, "Agentic AI");
  assert.equal(after.find((x) => x["@type"] === "WebPage").name, base.title);
  assert.deepEqual(
    after.find((x) => x["@type"] === "FAQPage"),
    before.find((x) => x["@type"] === "FAQPage"),
  );
  assert.equal(after.filter((x) => x["@type"] === "FAQPage").length, 1);
  assert.equal(entrySchemas({ ...base, indexLabel: "  " })[0].name, base.title);
  assert.deepEqual(faqQuestions(base.faq), [{ name: "Question?", answer: "Answer." }]);
});
const node = (
  id,
  {
    type = "jnt:page",
    pageType = "generic",
    read = true,
    translated = true,
    published = true,
  } = {},
) => ({
  getIdentifier: () => id,
  getPath: () => "/sites/test/" + id,
  hasPermission: () => read,
  hasI18N: () => translated,
  isNodeType: (t) => t === type,
  hasProperty: (key) => key === "j:published",
  getProperty: (key) => {
    if (key === "j:published") return { getBoolean: () => published };
    throw Error("missing");
  },
  getPropertyAsString: (key) => (key === "jcr:title" ? id : key === "pageType" ? pageType : ""),
  getDisplayableName: () => id,
});
test("manual resources accept blog, customer case and generic page, preserve order and deduplicate", () => {
  const deps = [];
  const main = node("term");
  const blog = node("blog", { type: "jahiacom:blogEntry" }),
    customer = node("case", { pageType: "case-study" }),
    page = node("page");
  const rows = manualResources([page, blog, customer, page], main, {}, (n) =>
    deps.push(n.getIdentifier()),
  );
  assert.deepEqual(
    rows.map((x) => x.id),
    ["page", "blog", "case"],
  );
  assert.deepEqual(
    rows.map((x) => x.kind),
    ["resource", "blog", "customerCase"],
  );
  assert.ok(deps.includes("case"));
});
test("manual resources never expose drafts, unreadable content, missing translations or the current entry", () => {
  const main = node("term");
  const rows = manualResources(
    [
      null,
      node("draft", { published: false }),
      node("private", { read: false }),
      node("english-only", { translated: false }),
      main,
      node("wrong", { type: "jahiacom:glossaryEntry" }),
    ],
    main,
    {},
    () => {},
  );
  assert.deepEqual(rows, []);
});

const { selectedFaqItems } = await import("../src/contents/GlossaryEntry/faqItems.server.ts");
test("structured FAQ uses one schema source, sanitizes answers, and preserves legacy fallback", () => {
  const items = parseFaqData(
    JSON.stringify([
      {
        question: "<script>text</script>?",
        answer:
          '<p onclick="evil()">Safe</p><h3>Answer heading</h3><p>Continued<script>evil()</script></p>',
      },
    ]),
  );
  assert.doesNotMatch(items[0].html, /onclick|evil\(/);
  const base = {
    url: "https://example.test/term",
    title: "Term",
    summary: "Summary",
    slug: "term",
    language: "fr",
    breadcrumbs: [],
    faq: "<h3>Legacy?</h3><p>Old.</p>",
  };
  const schemas = entrySchemas({ ...base, faqItems: items });
  const faq = schemas.filter((x) => x["@type"] === "FAQPage");
  assert.equal(faq.length, 1);
  assert.equal(faq[0].mainEntity.length, 1);
  assert.equal(faq[0].mainEntity[0].name, "<script>text</script>?");
  assert.equal(faq[0].mainEntity[0].acceptedAnswer.text, "Safe Answer heading Continued");
  assert.equal(
    entrySchemas({ ...base, faqItems: [] }).find((x) => x["@type"] === "FAQPage").mainEntity[0]
      .name,
    "Legacy?",
  );
});

hooks.deregister();

const { parseFaqData } = await import("../src/contents/GlossaryEntry/faqItems.ts");
test("inline FAQ data keeps ordered complete pairs, filters active content, and falls back safely", () => {
  const raw = JSON.stringify([
    { question: "Second?", answer: "<p>Two</p>" },
    { question: "First?", answer: '<p onclick="evil()">One<script>evil()</script></p>' },
    { question: "", answer: "Incomplete" },
  ]);
  assert.deepEqual(
    parseFaqData(raw).map((x) => x.question),
    ["Second?", "First?"],
  );
  assert.doesNotMatch(parseFaqData(raw)[1].html, /onclick|evil/);
  for (const value of ["bad", "null", "{}", '[{"question":4,"answer":{}}]'])
    assert.deepEqual(parseFaqData(value), []);
  const entry = {
    hasProperty: (name) => name === "faqData" || name === "faqItems",
    getPropertyAsString: () => raw,
    getProperty: () => assert.fail("Inline FAQ should take precedence over legacy references"),
  };
  assert.equal(selectedFaqItems(entry, { getLanguage: () => "fr" }, () => {}).length, 2);
});

test("FAQ references fall back in the requested language and preserve order and cache dependencies", () => {
  for (const language of ["fr", "en"]) {
    const locale = { getLanguage: () => language };
    const makeQuestion = (id, { readable = true, translated = true, invalid = false } = {}) => {
      const translation = {
        getIdentifier: () => id + "-" + language,
        hasPermission: () => readable,
      };
      return {
        getIdentifier: () => id,
        isNodeType: (type) => type === "jahiacom:glossaryQuestion",
        hasPermission: () => true,
        hasI18N: (resourceLocale) => translated && resourceLocale === locale,
        hasNode: (name) => name === "j:translation_" + language,
        getNode: () => translation,
        hasProperty: (name) => name === "j:invalidLanguages" && invalid,
        getProperty: () => ({ getValues: () => [{ getString: () => language }] }),
        getPropertyAsString: (name) =>
          name === "jcr:title" ? " " + id + " " + language + "? " : '<p onclick="unsafe()">OK</p>',
      };
    };
    const first = makeQuestion("first");
    const second = makeQuestion("second");
    const references = [
      second,
      makeQuestion("private-translation", { readable: false }),
      first,
      makeQuestion("other-language", { translated: false }),
      makeQuestion("invalid-translation", { invalid: true }),
      second,
    ].map((question) => ({ getNode: () => question }));
    references.unshift({
      getNode() {
        throw Error("Deleted question");
      },
    });
    const entry = {
      hasProperty: (name) => name === "faqItems" || name === "faqData",
      getPropertyAsString: () => "invalid inline data",
      getProperty: () => ({ getValues: () => references }),
    };
    const dependencies = new Set();
    const items = selectedFaqItems(entry, locale, (target) =>
      dependencies.add(target.getIdentifier()),
    );
    assert.deepEqual(
      items.map(({ key, question, html }) => [key, question, html]),
      [
        ["second", "second " + language + "?", "<p>OK</p>"],
        ["first", "first " + language + "?", "<p>OK</p>"],
      ],
    );
    assert.ok(dependencies.has("second-" + language));
    assert.ok(dependencies.has("first-" + language));
    assert.ok(dependencies.has("private-translation-" + language));
  }
});

test("existing glossary FAQ sources and references stay editable without offering an empty duplicate", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const manifest = JSON.parse(read("../javascript/apps/jahia.json"));
  const selectors = new Map([["Choicelist", { cmp: () => null }]]);
  runInNewContext(read("../" + manifest.jahia.apps.jahia), {
    window: {
      jahia: {
        i18n: { addResourceBundle() {} },
        uiExtender: {
          registry: {
            add: (kind, name, definition) => {
              if (kind === "selectorType") selectors.set(name, definition);
            },
            get: (_kind, name) => selectors.get(name),
          },
        },
        jcontent: {
          ContentEditorContext: { Consumer: "editor" },
          ContentEditorSectionContext: { Consumer: "sections" },
        },
      },
    },
  });

  const form = JSON.parse(
    read("../settings/content-editor-forms/forms/jahiacom_glossaryEntry.json"),
  );
  const faq = form.sections[0].fieldSets.find((set) => set.name === "glossary-faq");
  const display = faq.fields.find((field) => field.name === "faqView");
  const control = selectors.get(display.selectorType).resolver({}, display);
  const nodeType = form.nodeType;
  const makeField = (propertyName, visible = true) => ({
    propertyName,
    nodeType: faq.name,
    declaringNodeType: nodeType,
    visible,
  });
  const fieldSet = {
    fields: ["faq", "faqItems", "faqData", "indexPage", "mergedInto", "resources"].map((name) =>
      makeField(name),
    ),
  };
  fieldSet.fields.push({ ...makeField("faq"), declaringNodeType: "other:type" });
  const sections = {
    getSections: () => [{ fieldSets: [fieldSet] }],
    onSectionsUpdate() {},
  };
  const component = control.cmp({});
  function render(properties) {
    const element = component.props.children({ nodeData: { properties } }).props.children(sections);
    const observer = new element.type(element.props);
    observer.componentDidMount();
    return fieldSet.fields
      .filter((field) => field.visible && field.declaringNodeType === nodeType)
      .map((field) => field.propertyName);
  }

  assert.deepEqual(render([]), ["faq", "faqItems", "faqData", "resources"]);
  assert.deepEqual(
    render([
      { name: "faqItems", values: ["question-id"] },
      { name: "faqData", value: "[ ]" },
      { name: "indexPage", value: "page-id" },
      { name: "mergedInto", value: "entry-id" },
    ]),
    ["faq", "faqItems", "indexPage", "mergedInto", "resources"],
  );
  assert.deepEqual(render([{ name: "faq", value: "<p>Legacy answer</p>" }]), [
    "faq",
    "faqItems",
    "resources",
  ]);
  assert.deepEqual(render([{ name: "faqData", value: '[{"question":"Q","answer":"A"}]' }]), [
    "faq",
    "faqItems",
    "faqData",
    "resources",
  ]);
  assert.equal(fieldSet.fields.at(-1).visible, true);

  fieldSet.fields = [makeField("faqItems", false), makeField("resources")];
  assert.deepEqual(render([{ name: "faqItems", values: ["question-id"] }]), ["resources"]);
});
