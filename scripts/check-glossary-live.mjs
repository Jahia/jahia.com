// Read-only Docker/preproduction audit. Credentials are supplied through the process environment.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { performance } from "node:perf_hooks";
import { readRelatedLinks } from "./glossary-audit-links.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const origin = new URL(arg("--base-url", "http://localhost:8081"));
const site = arg("--site", "mySite");
const workspace = arg("--workspace", "default");
const limit = Number(arg("--limit", "0"));
const budgetMs = Number(arg("--budget-ms", "15000"));
if (
  !/^[\w-]+$/.test(site) ||
  !["default", "live"].includes(workspace) ||
  !["http:", "https:"].includes(origin.protocol) ||
  !Number.isInteger(limit) ||
  limit < 0 ||
  !Number.isFinite(budgetMs) ||
  budgetMs <= 0
)
  throw Error("Invalid audit parameters");
if (origin.username || origin.password)
  throw Error("Pass credentials through environment variables, not the URL");
if (origin.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
  throw Error("HTTPS is required outside localhost before sending credentials");
const authorization =
  process.env.JAHIA_AUTHORIZATION ||
  (process.env.JAHIA_USER ? "Basic " + Buffer.from(process.env.JAHIA_USER).toString("base64") : "");
if (!authorization) throw Error("Set JAHIA_AUTHORIZATION or JAHIA_USER in this process");
const output = arg("--out", join(tmpdir(), `jahia-glossary-audit-${Date.now()}.json`));
const headers = { Authorization: authorization, Origin: origin.origin };
const request = (url, options = {}) =>
  fetch(url, {
    ...options,
    headers: { ...headers, ...options.headers },
    redirect: "error",
    signal: AbortSignal.timeout(60000),
  });
const folder = `/sites/${site}/contents/glossary`;
const languages = ["fr", "en"];
// These properties are shared. A localized lookup can fail when that translation is absent.
const query = `{jcr${workspace === "live" ? "(workspace:LIVE)" : ""}{nodeByPath(path:${JSON.stringify(folder)}){children{nodes{name path translationLanguages(isActiveOnly:false) properties(names:["mergedInto","j:published","j:invalidLanguages","resources"]){name value values}}}}}}`;
const response = await request(new URL("/modules/graphql", origin), {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ query }),
});
if (!response.ok) throw Error(`Inventory HTTP ${response.status}`);
const inventory = await response.json();
if (inventory.errors) console.error(JSON.stringify(inventory.errors.map((e) => e.message)));
if (inventory.errors || !inventory.data?.jcr?.nodeByPath)
  throw Error("Inventory query failed; check site and permissions");
const all = inventory.data.jcr.nodeByPath.children.nodes;
const eligible = all.flatMap(({ name, path, translationLanguages, properties }) => {
  const fields = Object.fromEntries(
    properties.map(({ name, values, value }) => [name, values ?? value]),
  );
  if (fields["j:published"] !== "true" || fields.mergedInto) return [];
  const invalidLanguages = fields["j:invalidLanguages"] ?? [];
  const availableLanguages = languages.filter(
    (language) => translationLanguages.includes(language) && !invalidLanguages.includes(language),
  );
  return availableLanguages.length
    ? [{ name, path, availableLanguages, invalidLanguages, resources: fields.resources }]
    : [];
});
if (!eligible.length)
  throw Error("No eligible glossary entries; audit cannot pass on an empty inventory");
const nodes = limit ? eligible.slice(0, limit) : eligible;
const pairs = nodes.filter((node) => node.availableLanguages.length === languages.length);
const jobs = nodes.flatMap((node) =>
  node.availableLanguages.map((language) => ({ node, language })),
);
const skippedTranslations = nodes.flatMap(({ name, path, availableLanguages, invalidLanguages }) =>
  languages
    .filter((language) => !availableLanguages.includes(language))
    .map((language) => ({
      name,
      path,
      language,
      reason: invalidLanguages.includes(language) ? "invalid-language" : "missing-translation",
    })),
);
const pages = [],
  failures = [];
let cursor = 0,
  done = 0;
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (cursor < jobs.length) {
      const { node, language } = jobs[cursor++];
      const url = new URL(`/cms/render/${workspace}/${language}${node.path}.html`, origin);
      const started = performance.now();
      try {
        const r = await request(url);
        const html = await r.text();
        const ms = Math.round(performance.now() - started);
        const links = readRelatedLinks(html, url);
        const targets = links.map((link) => link.pathname.replace(/^.*?\/sites\//, "/sites/"));
        const issues = [];
        if (r.status !== 200 || !html.includes('id="definition"')) issues.push("render-error");
        if (targets.length) issues.push("synchronous-related-terms-visible");
        const manual = /\bdata-glossary-manual-resources(?:=|\s|>)/.test(html);
        if (manual && !node.resources?.length) issues.push("unexpected-manual-resources");
        const deferred = /data-deferred-resources=|\.suggestions\.html/.test(html);
        if (deferred) issues.push("automatic-suggestions-visible");
        const page = {
          deferred,
          name: node.name,
          path: node.path,
          language,
          status: r.status,
          ms,
          count: targets.length,
          targets,
          issues,
        };
        pages.push(page);
        if (issues.length) failures.push(page);
      } catch (error) {
        const page = {
          name: node.name,
          path: node.path,
          language,
          status: 0,
          ms: Math.round(performance.now() - started),
          targets: [],
          issues: [error.name === "TimeoutError" ? "timeout" : "request-failed"],
        };
        pages.push(page);
        failures.push(page);
      }
      if (++done % 20 === 0) console.log(`${done}/${jobs.length} pages checked`);
    }
  }),
);
for (const node of pairs) {
  const pair = pages.filter((p) => p.path === node.path);
  if (pair.length !== 2 || JSON.stringify(pair[0].targets) !== JSON.stringify(pair[1].targets))
    failures.push({ name: node.name, issues: ["fr-en-mismatch"] });
}
const times = pages.map((p) => p.ms).sort((a, b) => a - b);
const percentile = (p) => times[Math.min(times.length - 1, Math.floor(times.length * p))] || 0;
const timing = { medianMs: percentile(0.5), p95Ms: percentile(0.95), maxMs: times.at(-1) || 0 };
const warnings = [];
if (timing.p95Ms > budgetMs) warnings.push(`HTTP p95 exceeds budget (${budgetMs} ms)`);
const baselinePath = arg("--baseline", null);
if (baselinePath) {
  const before = JSON.parse(await readFile(baselinePath, "utf8"));
  if (
    before.origin !== origin.origin ||
    before.site !== site ||
    before.workspace !== workspace ||
    JSON.stringify(before.pages.map((p) => p.path + ":" + p.language).sort()) !==
      JSON.stringify(pages.map((p) => p.path + ":" + p.language).sort())
  )
    throw Error("Baseline must use the same origin, site, workspace and pages");
  if (timing.p95Ms > before.timing.p95Ms * 1.5 + 100)
    warnings.push("HTTP p95 regression: more than 50% + 100 ms above baseline");
}
const report = {
  at: new Date().toISOString(),
  origin: origin.origin,
  site,
  workspace,
  scope: limit ? "sample" : "full",
  entries: nodes.length,
  pairs: pairs.length,
  pageCount: pages.length,
  skippedTranslations,
  timing,
  warnings,
  failures,
  pages,
};
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2));
console.log(
  JSON.stringify({
    report: output,
    entries: report.entries,
    pairs: report.pairs,
    pages: pages.length,
    skippedTranslations: skippedTranslations.length,
    failures: failures.length,
    timing,
    warnings,
  }),
);
process.exitCode = failures.length || warnings.length ? 1 : 0;
