/* eslint-disable @eslint-react/no-unnecessary-use-prefix -- React hook doubles retain their native names. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import {
  projectUpperBar,
  upperBarUrl,
  validateUpperBar,
} from "../javascript/navigation/upperBar.js";
import { emptySection, validateSettings } from "../javascript/navigation/model.js";
import { changeLogo } from "../javascript/navigation/upperBarEditor.js";

const transpile = (file, jsx = false) =>
  ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      ...(jsx ? { jsx: ts.JsxEmit.ReactJSX } : {}),
    },
  }).outputText;

const settings = () => ({ version: 1, mode: "automatic", sections: { product: emptySection() } });
const upperBar = (languages = {}) => ({
  items: [
    { key: "search", kind: "search", visible: true, labels: {} },
    { key: "languages", kind: "languages", visible: true, labels: {}, ...languages },
  ],
  buttons: [],
  rss: { url: "", labels: {} },
});

test("the registered authoring app loads the 2.7.0 navigation editor revision", () => {
  const appConfig = JSON.parse(
    readFileSync(new URL("../javascript/apps/jahia.json", import.meta.url), "utf8"),
  );
  const registeredApp = readFileSync(
    new URL(`../${appConfig.jahia.apps.jahia}`, import.meta.url),
    "utf8",
  );
  assert.match(registeredApp, /navigation\/manager\.js\?editor=tabs-2["']/);
});

test("an optional site logo is validated with the rest of the navigation settings", () => {
  const logo = {
    image: "logo-uuid",
    alt: { fr: "CMS Security by Jahia" },
    label: { fr: "Accueil" },
  };
  assert.deepEqual(validateSettings({ ...settings(), logo }).logo, logo);
  assert.equal(validateSettings(settings()).logo, undefined);
  assert.doesNotThrow(() => validateSettings({ ...settings(), logo: { alt: {}, label: {} } }));
  for (const bad of [
    null,
    [],
    { alt: {}, label: {}, image: "../../etc" },
    { alt: {}, label: {}, image: "__proto__" },
    { alt: { fr: 1 }, label: {} },
    { alt: {}, label: { "fr-FR-x": "Accueil" } },
    { alt: {} },
  ])
    assert.throws(() => validateSettings({ ...settings(), logo: bad }), JSON.stringify(bad));
});

test("only the language control accepts a placement, and only upper or main", () => {
  assert.doesNotThrow(() => validateUpperBar(upperBar({ placement: "main" })));
  assert.doesNotThrow(() => validateUpperBar(upperBar({ placement: "upper" })));
  assert.throws(() => validateUpperBar(upperBar({ placement: "footer" })));
  const search = upperBar();
  search.items[0].placement = "main";
  assert.throws(() => validateUpperBar(search));
});

test("the projected controls carry a placement key only for the main bar", () => {
  const page = () => undefined;
  const keys = Object.keys(projectUpperBar(upperBar(), "fr", page).controls);
  assert.deepEqual(keys, ["searchVisible", "searchLabel", "languagesVisible", "languagesLabel"]);
  assert.deepEqual(
    Object.keys(projectUpperBar(upperBar({ placement: "upper" }), "fr", page).controls),
    keys,
  );
  assert.equal(
    projectUpperBar(upperBar({ placement: "main" }), "fr", page).controls.languagesPlacement,
    "main",
  );
  const hidden = upperBar({ placement: "main" });
  hidden.items[1].visible = false;
  assert.equal(projectUpperBar(hidden, "fr", page).controls.languagesPlacement, undefined);
});

test("editing the logo never activates the upper-bar override and removes an empty logo", () => {
  const manager = {
    state: { settings: settings(), snapshot: { upperBar: upperBar() } },
    text: () => ({ dirty: "dirty" }),
    setState(patch) {
      Object.assign(this.state, patch);
    },
  };
  changeLogo(manager, (logo) => {
    logo.label.fr = "CMS Security by Jahia, accueil";
  });
  assert.equal(manager.state.settings.upperBar, undefined);
  assert.equal(manager.state.settings.logo.label.fr, "CMS Security by Jahia, accueil");
  assert.doesNotThrow(() => validateSettings(manager.state.settings));
  changeLogo(manager, (logo) => {
    logo.label.fr = " ";
  });
  assert.equal(manager.state.settings.logo, undefined);
  manager.state.busy = true;
  changeLogo(manager, (logo) => {
    logo.image = "logo-uuid";
  });
  assert.equal(manager.state.settings.logo, undefined);
});

test("the editor preview applies unsaved logo values for the preview language", () => {
  const exports = {};
  runInNewContext(transpile("../src/templates/navigationEditorPreview.ts"), {
    exports,
    require: (name) => {
      if (name.endsWith("upperBar.js")) return { projectUpperBar, upperBarUrl };
      if (name.endsWith("model.js")) return { validateSettings };
      if (name.endsWith("automaticNavigation.js")) return { automaticNavigation: () => [] };
      throw Error(`Unexpected import: ${name}`);
    },
  });
  const { logoEditorPreview } = exports;
  assert.equal(logoEditorPreview(settings(), "fr"), undefined);
  const logo = {
    image: "logo-uuid",
    alt: { fr: " CMS Security by Jahia ", en: "" },
    label: { en: "CMS Security by Jahia, home" },
  };
  assert.deepEqual(
    { ...logoEditorPreview({ ...settings(), logo }, "fr", { "logo-uuid": "/files/logo.svg" }) },
    { src: "/files/logo.svg", custom: true, alt: "CMS Security by Jahia" },
  );
  assert.deepEqual(
    { ...logoEditorPreview({ ...settings(), logo }, "en") },
    {
      label: "CMS Security by Jahia, home",
    },
  );
  assert.equal(
    logoEditorPreview({ ...settings(), logo }, "fr", { "logo-uuid": "javascript:alert(1)" }).src,
    undefined,
  );
});

function renderNavBar(props) {
  let cursor = 0;
  const hooks = [];
  const element = (type, elementProps) => ({ type, props: elementProps || {} });
  const react = {
    useState: (value) => {
      const index = cursor++;
      hooks[index] ??= { value };
      return [hooks[index].value, () => {}];
    },
    useRef: (value) => (hooks[cursor++] ??= { current: value }),
    useId: () => (cursor++, "nav"),
    useMemo: (fn) => (cursor++, fn()),
    useCallback: (fn) => (cursor++, fn),
    useEffect: () => cursor++,
    Fragment: "Fragment",
  };
  const exports = {};
  runInNewContext(transpile("../src/templates/NavBar.client.tsx", true), {
    exports,
    URL,
    require: (name) => {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx: element, jsxs: element };
      if (name.endsWith(".module.css")) return { default: new Proxy({}, { get: (_, key) => key }) };
      if (name.endsWith("hoverIntent.js")) return { createHoverIntent: () => ({ cancel() {} }) };
      if (name.endsWith("automaticNavigationColumns.js"))
        return { automaticNavigationColumns: () => [] };
      if (name.endsWith("/CTA/index.jsx")) return { CTA: "CTA" };
      if (name.endsWith("Search.client.jsx")) return { default: "SearchDialog" };
      throw Error("Unexpected import " + name);
    },
  });
  return exports.default(props);
}
const nodes = (tree) =>
  !tree || typeof tree !== "object"
    ? []
    : [tree, ...[tree.props?.children].flat(Infinity).flatMap(nodes)];
const byClass = (tree, name) => nodes(tree).find((node) => node.props.className === name);
const languageButtons = (tree) =>
  nodes(tree).filter(
    (node) => node.type === "button" && node.props["aria-controls"] === "nav-languages",
  );
const baseProps = (overrides = {}) => ({
  entries: [],
  logo: { href: "/", src: "/jahia.svg", current: true },
  controls: {
    searchVisible: false,
    searchLabel: "Rechercher",
    languagesVisible: true,
    languagesLabel: "Choisir la langue",
  },
  langs: [
    { language: "en", name: "English", href: "/en" },
    { language: "fr", name: "Français", href: "/fr" },
  ],
  language: "fr",
  search: { requested: false, query: "", invalid: false, results: [] },
  ...overrides,
});

test("without settings the logo and the language control keep their markup", () => {
  const tree = renderNavBar(baseProps());
  const link = nodes(byClass(tree, "logo")).find((node) => node.type === "a");
  const image = nodes(link).find((node) => node.type === "img");
  assert.equal(link.props["aria-label"], undefined);
  assert.deepEqual(
    { ...image.props },
    { src: "/jahia.svg", alt: "Jahia", width: "70", height: "32" },
  );
  assert.equal(languageButtons(byClass(tree, "utilityInner")).length, 1);
  assert.equal(byClass(tree, "mainLanguages"), undefined);
  assert.equal(byClass(tree, "utilityBar").props.hidden, false);
});

test("a site logo sets the image, its text alternative and the link name", () => {
  const tree = renderNavBar(
    baseProps({
      logo: {
        href: "/",
        src: "/files/logo.svg",
        current: false,
        custom: true,
        width: "306",
        height: "65",
        alt: "CMS Security by Jahia",
        label: "CMS Security by Jahia, accueil",
      },
    }),
  );
  const link = nodes(byClass(tree, "logo")).find((node) => node.type === "a");
  const image = nodes(link).find((node) => node.type === "img");
  assert.equal(link.props["aria-label"], "CMS Security by Jahia, accueil");
  assert.equal(image.props.alt, "CMS Security by Jahia");
  assert.equal(image.props.width, "306");
  assert.equal(image.props["data-custom-logo"], true);
});

test("the language control moves to the main bar and no longer keeps the upper bar visible", () => {
  const props = baseProps();
  props.controls = { ...props.controls, languagesPlacement: "main" };
  const tree = renderNavBar(props);
  assert.equal(languageButtons(byClass(tree, "utilityInner")).length, 0);
  assert.equal(languageButtons(byClass(tree, "mainLanguages")).length, 1);
  assert.equal(byClass(tree, "utilityBar").props.hidden, true);
  // The mobile menu keeps its language links.
  assert.ok(byClass(tree, "mobileLanguages"));
});

test("a text item and a language name format are validated", () => {
  const text = (fields) => ({
    ...upperBar(),
    items: [{ key: "trust", kind: "text", visible: true, labels: { fr: "ISO 27001" }, ...fields }],
  });
  assert.doesNotThrow(() => validateUpperBar(text({})));
  assert.doesNotThrow(() =>
    validateUpperBar(text({ image: "badge-uuid", url: "https://g2.com/" })),
  );
  assert.doesNotThrow(() => validateUpperBar(text({ url: "" })));
  assert.throws(() => validateUpperBar(text({ image: "../badge" })));
  assert.throws(() => validateUpperBar(text({ url: "javascript:alert(1)" })));
  assert.throws(() => validateUpperBar(text({ nameFormats: { fr: "{code}" } })));
  const twoTexts = text({});
  twoTexts.items.push({ ...twoTexts.items[0], key: "other" });
  assert.doesNotThrow(() => validateUpperBar(twoTexts));
  assert.doesNotThrow(() =>
    validateUpperBar(upperBar({ nameFormats: { fr: "{code}, choisir la langue" } })),
  );
  assert.throws(() => validateUpperBar(upperBar({ nameFormats: { fr: 3 } })));
  const search = upperBar();
  search.items[0].image = "badge-uuid";
  assert.throws(() => validateUpperBar(search));
});

test("text items project in order, with an optional badge and link", () => {
  const bar = upperBar({ nameFormats: { fr: " {code}, choisir la langue ", en: "" } });
  bar.items.unshift(
    { key: "g2", kind: "text", visible: true, labels: { fr: "G2 4,4/5" }, image: "g2-uuid" },
    {
      key: "iso",
      kind: "text",
      visible: true,
      labels: { en: "ISO/IEC 27001:2022" },
      url: "https://example.com/iso",
    },
    { key: "hidden", kind: "text", visible: false, labels: { fr: "Masqué" } },
    { key: "empty", kind: "text", visible: true, labels: {} },
  );
  const images = (id) => (id === "g2-uuid" ? "/files/g2.svg" : undefined);
  const fr = projectUpperBar(bar, "fr", () => undefined, images);
  assert.deepEqual(
    fr.utilityEntries.map((entry) => ({ ...entry })),
    [
      { kind: "text", title: "G2 4,4/5", image: "/files/g2.svg" },
      {
        kind: "text",
        title: "ISO/IEC 27001:2022",
        href: "https://example.com/iso",
        current: false,
      },
      { kind: "search" },
      { kind: "languages" },
    ],
  );
  assert.equal(fr.controls.languagesNameFormat, "{code}, choisir la langue");
  const en = projectUpperBar(bar, "en", () => undefined, images);
  assert.equal(Object.hasOwn(en.controls, "languagesNameFormat"), false);
});

test("the language button name follows the format, or keeps its default", () => {
  const button = (tree) => languageButtons(tree)[0].props["aria-label"];
  assert.equal(button(renderNavBar(baseProps())), "FR · Choisir la langue");
  const props = baseProps();
  props.controls = { ...props.controls, languagesNameFormat: "{code}, choisir la langue" };
  assert.equal(button(renderNavBar(props)), "FR, choisir la langue");
});

test("a text item renders as text, or as a link with an address, and shows the upper bar", () => {
  const props = baseProps({
    utilityEntries: [
      { kind: "text", title: "G2 4,4/5", image: "/files/g2.svg" },
      { kind: "text", title: "ISO/IEC 27001:2022", href: "https://example.com/iso" },
    ],
  });
  props.controls = { ...props.controls, languagesVisible: false };
  const tree = renderNavBar(props);
  const inner = byClass(tree, "utilityInner");
  const plain = nodes(inner).find(
    (node) => node.type === "span" && node.props.className === "utilityText",
  );
  assert.ok(plain);
  const badge = nodes(plain).find((node) => node.type === "img");
  assert.equal(badge.props.alt, "");
  const link = nodes(inner).find((node) => node.type === "a");
  assert.equal(link.props.href, "https://example.com/iso");
  assert.equal(byClass(tree, "utilityBar").props.hidden, false);
});
