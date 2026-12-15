import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { readRelatedLinks } from "./glossary-audit-links.mjs";
import { fileURLToPath } from "node:url";

const base =
  "http://localhost:8081/cms/render/default/fr/sites/mySite/contents/glossary/portal.html";
const auditScript = fileURLToPath(new URL("./check-glossary-live.mjs", import.meta.url));

test("remote HTTP audit targets are refused before credentials can be sent", () => {
  for (const origin of ["http://example.org", "http://localhost.example.org", "http://192.0.2.1"]) {
    const result = spawnSync(process.execPath, [auditScript, "--base-url", origin], {
      encoding: "utf8",
      env: { PATH: process.env.PATH, JAHIA_AUTHORIZATION: "Basic test-only" },
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /HTTPS is required outside localhost/);
  }
});

test("audits available translations and reports missing and invalid translations", async (t) => {
  const folder = "/sites/mySite/contents/glossary";
  const entries = [
    { name: "bilingual", translations: ["fr", "en"], invalid: [] },
    { name: "french-only", translations: ["fr"], invalid: [] },
    { name: "french-invalid", translations: ["fr", "en"], invalid: ["fr"] },
  ].map(({ name, translations, invalid }) => ({
    name,
    path: `${folder}/${name}`,
    translationLanguages: translations,
    properties: [
      { name: "j:published", value: "true" },
      { name: "j:invalidLanguages", values: invalid },
      ...(name === "french-only" ? [{ name: "resources", values: ["manual-resource"] }] : []),
    ],
  }));
  const requests = [];
  const server = createServer(async (request, response) => {
    if (request.method === "POST" && request.url === "/modules/graphql") {
      let body = "";
      for await (const chunk of request) body += chunk;
      const { query } = JSON.parse(body);
      if (!query.includes("translationLanguages") || /properties\([^)]*language\s*:/.test(query)) {
        response.writeHead(400).end("Inventory must request translation availability separately");
        return;
      }
      response.setHeader("Content-Type", "application/json");
      response.end(
        JSON.stringify({ data: { jcr: { nodeByPath: { children: { nodes: entries } } } } }),
      );
      return;
    }
    requests.push(request.url);
    const manual = request.url.endsWith("/french-only.html")
      ? "<section data-glossary-manual-resources></section>"
      : "";
    response.end(`<h2 id="definition">Definition</h2>${manual}`);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const directory = await mkdtemp(join(tmpdir(), "jahia-glossary-test-"));
  const output = join(directory, "audit.json");
  t.after(async () => {
    await rm(output, { force: true });
    await rmdir(directory);
  });

  await promisify(execFile)(
    process.execPath,
    [
      auditScript,
      "--base-url",
      `http://127.0.0.1:${server.address().port}`,
      "--workspace",
      "live",
      "--out",
      output,
    ],
    { env: { ...process.env, JAHIA_AUTHORIZATION: "Basic test-only" }, timeout: 10000 },
  );
  const report = JSON.parse(await readFile(output, "utf8"));
  assert.equal(report.entries, 3);
  assert.equal(report.pairs, 1);
  assert.equal(report.pageCount, 4);
  assert.deepEqual(report.failures, []);
  assert.deepEqual(report.skippedTranslations, [
    {
      name: "french-only",
      path: `${folder}/french-only`,
      language: "en",
      reason: "missing-translation",
    },
    {
      name: "french-invalid",
      path: `${folder}/french-invalid`,
      language: "fr",
      reason: "invalid-language",
    },
  ]);
  assert.deepEqual(requests.sort(), [
    `/cms/render/live/en${folder}/bilingual.html`,
    `/cms/render/live/en${folder}/french-invalid.html`,
    `/cms/render/live/fr${folder}/bilingual.html`,
    `/cms/render/live/fr${folder}/french-only.html`,
  ]);
});

test("counts related terms in the current combined CTA without counting resource or editorial links", () => {
  const html = `<article>
    <a href="/inline.html">Inline term</a>
    <section aria-labelledby="topic-cta">
      <a data-element-location="glossary" data-element-name="topic-resource" href="/resource.html">Resource</a>
      <ul><li><a data-element-location="glossary" data-element-name="related-term" href="/term.html">Term</a></li></ul>
    </section>
    <a data-element-location="footer" data-element-name="related-term" href="/other.html">Other</a>
  </article>`;
  assert.deepEqual(
    readRelatedLinks(html, base).map((url) => url.pathname),
    ["/term.html"],
  );
});

test("handles attribute order, single quotes and encoded query parameters", () => {
  const html = `<a href='next.html?a=1&amp;b=2' data-element-name='related-term' class='cta' data-element-location='glossary'>Next</a>`;
  assert.equal(readRelatedLinks(html, base)[0].href, new URL("next.html?a=1&b=2", base).href);
});

test("returns no links when related CTAs are absent and retains duplicates for audit validation", () => {
  assert.deepEqual(readRelatedLinks("<section aria-labelledby='topic-cta'></section>", base), []);
  const link = `<a href='/term.html' data-element-location='glossary' data-element-name='related-term'>Term</a>`;
  assert.equal(readRelatedLinks(link + link, base).length, 2);
});
