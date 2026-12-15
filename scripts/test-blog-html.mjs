import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { parseFragment } from "parse5";

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (
      specifier.startsWith(".") &&
      specifier.endsWith(".js") &&
      context.parentURL?.endsWith(".ts")
    )
      return next(specifier.replace(/\.js$/, ".ts"), context);
    return next(specifier, context);
  },
});
const { blogHeadingText, sanitizeBlogHtml } =
  await import("../src/contents/Blog/Entry/blogHtml.ts");
hooks.deregister();

test("keeps editorial links, headings and styles scoped to the article", () => {
  const html = sanitizeBlogHtml(`
    <style>:root{--accent:#567}.comparison-table td{color:var(--accent)}
      .sr-only{clip:rect(0,0,0,0)!important}.row{grid-template-columns:minmax(8rem,42%) 1fr}
      @media(max-width:600px){table{width:100%}}</style>
    <h2 id="resume">Résumé &amp; contenu</h2>
    <a target="_blank" rel="nofollow" href="/fr/blog">Lire l’article</a>
    <table class="comparison-table"><tr><td style="padding: 10px; text-align: center">A</td></tr></table>
    <details><summary>FAQ</summary><p>Réponse</p></details>
  `);
  assert.match(html, /:where\(\[data-blog-html\]\)\{--accent:#567\}/);
  assert.match(html, /:where\(\[data-blog-html\]\) \.comparison-table td\{color:var\(--accent\)\}/);
  assert.match(html, /\.sr-only\{clip:rect\(0,0,0,0\)!important\}/);
  assert.match(html, /\.row\{grid-template-columns:minmax\(8rem,42%\) 1fr\}/);
  assert.match(
    html,
    /@media \(max-width:600px\)\{:where\(\[data-blog-html\]\) table\{width:100%\}\}/,
  );
  assert.match(html, /<h2 id="resume">Résumé &amp; contenu<\/h2>/);
  assert.match(html, /rel="nofollow noopener noreferrer"/);
  assert.match(html, /<td style="padding:10px;text-align:center">A<\/td>/);
  assert.match(html, /<details><summary>FAQ<\/summary><p>Réponse<\/p><\/details>/);
  assert.equal(blogHeadingText("<strong>Résumé</strong> &amp; contenu"), "Résumé & contenu");
});

test("keeps official Wistia loaders, their player, a HubSpot form and JSON-LD", () => {
  const id = "abcd123456";
  const formId = "11111111-2222-3333-4444-555555555555";
  const html = sanitizeBlogHtml(`
    <script src="https://fast.wistia.com/player.js" async></script>
    <script type="module" src="https://fast.wistia.com/embed/${id}.js" async></script>
    <style>wistia-player[media-id="${id}"]:not(:defined) {
      background: center / contain no-repeat url("https://fast.wistia.com/embed/medias/${id}/swatch");
      display: block; padding-top: 56.25%;
    }</style>
    <wistia-player media-id="${id}" aspect="1.7778"></wistia-player>
    <div class="wistia_embed wistia_async_${id}"></div>
    <script src="https://fast.wistia.com/embed/medias/${id}.jsonp" async></script>
    <script src="https://fast.wistia.com/assets/external/E-v1.js" async></script>
    <script src="//js-eu1.hsforms.net/forms/embed/v2.js"></script>
    <script>hbspt.forms.create({ portalId: "12345", formId: "${formId}", region: "eu1" });</script>
    <script type="application/ld+json">{"@type":"FAQPage","name":"Questions & réponses"}</script>
  `);
  assert.match(html, new RegExp(`<wistia-player media-id="${id}" aspect="1.7778">`));
  assert.ok(html.includes(`fast.wistia.com/embed/${id}.js`));
  assert.ok(html.includes(`fast.wistia.com/embed/medias/${id}.jsonp`));
  assert.ok(html.includes("fast.wistia.com/assets/external/E-v1.js"));
  assert.ok(html.includes(`fast.wistia.com/embed/medias/${id}/swatch`));
  assert.ok(html.includes('src="https://js-eu1.hsforms.net/forms/embed/v2.js"'));
  assert.ok(
    html.includes(`hbspt.forms.create({"portalId":"12345","formId":"${formId}","region":"eu1"});`),
  );
  const schema = parseFragment(html).childNodes.find(
    (node) =>
      node.tagName === "script" && node.attrs.some(({ value }) => value === "application/ld+json"),
  );
  assert.deepEqual(JSON.parse(schema.childNodes[0].value), {
    "@type": "FAQPage",
    "name": "Questions & réponses",
  });
});

test("drops unsupported active elements, event attributes and external CSS", () => {
  const html = sanitizeBlogHtml(`
    <script src="https://unrelated.invalid/widget.js"></script>
    <script>unregisteredWidget()</script>
    <iframe src="https://unrelated.invalid/frame"></iframe>
    <p onmouseover="unregisteredWidget()" style="color: navy; background-image:url(https://unrelated.invalid/image)">
      Texte conservé
    </p>
    <style>@import "https://unrelated.invalid/new.css"; p { color: red }</style>
    <a href="javascript:placeholder">Libellé conservé</a>
    <input type="file"><input type="checkbox">
  `);
  assert.doesNotMatch(
    html,
    /unregisteredWidget|unrelated\.invalid|onmouseover|<iframe|javascript:|type="file"/,
  );
  assert.match(html, /style="color:navy"/);
  assert.match(html, /:where\(\[data-blog-html\]\) p\{color:red\}/);
  assert.match(html, /<a>Libellé conservé<\/a>/);
  assert.match(html, /<input type="checkbox">/);
});
