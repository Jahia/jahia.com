import { parseFragment, serialize, serializeOuter, type DefaultTreeAdapterMap } from "parse5";
import { navigationUrl } from "../../../templates/navigationUrl.js";
import { parseHubspotEmbed } from "../../../views/Authors/hubspotEmbed.js";
import { sanitizeBlogCss } from "./blogCss.js";

type Child = DefaultTreeAdapterMap["childNode"];
type Element = DefaultTreeAdapterMap["element"];
type Parent = DefaultTreeAdapterMap["parentNode"];
type Text = DefaultTreeAdapterMap["textNode"];

const tags = new Set(
  "a abbr article b blockquote br button caption center cite code col colgroup dd del details div dl dt em figure figcaption footer h1 h2 h3 h4 h5 h6 hr i img input li mark ol p pre q s section small span strong sub summary sup table tbody td tfoot th thead time tr u ul wistia-player".split(
    " ",
  ),
);
const discard = new Set([
  "base",
  "form",
  "iframe",
  "link",
  "math",
  "meta",
  "noembed",
  "noframes",
  "noscript",
  "object",
  "plaintext",
  "svg",
  "template",
  "textarea",
  "title",
  "xmp",
]);
const globalAttributes = new Set(
  "class id title lang dir role style tabindex data-image-id data-height data-width data-list-item-id data-column data-label data-gallery data-toggle".split(
    " ",
  ),
);
const attributes: Record<string, string[]> = {
  "a": ["href", "rel", "target", "name", "data-href", "data-cke-saved-href"],
  "button": ["type", "href"],
  "col": ["width", "span"],
  "colgroup": ["span"],
  "details": ["open"],
  "div": ["align"],
  "embed": ["src", "type", "width", "height"],
  "img": ["src", "alt", "width", "height", "loading", "decoding"],
  "input": ["type", "checked", "disabled"],
  "ol": ["start", "reversed", "type"],
  "p": ["align"],
  "table": ["border", "cellpadding", "cellspacing", "width"],
  "td": ["colspan", "rowspan", "width"],
  "th": ["scope", "colspan", "rowspan", "width"],
  "time": ["datetime"],
  "wistia-player": ["media-id", "aspect"],
};
const mediaId = /^[a-z\d]{10}$/;
const wistia =
  /^https:\/\/fast\.wistia\.com\/(?:player\.js|embed\/[a-z\d]{10}\.js|embed\/medias\/[a-z\d]{10}\.jsonp|assets\/external\/E-v1\.js)$/;
const hubspot = /^https:\/\/js(?:-eu1)?\.hsforms\.net\/forms\/embed\/v2\.js$/;

const attr = (node: Element, name: string) =>
  node.attrs.find((attribute) => attribute.name === name)?.value;
const scriptText = (node: Element) =>
  node.childNodes
    .filter((child): child is Text => child.nodeName === "#text")
    .map(({ value }) => value)
    .join("");
const safeJson = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c");

function safeUrl(value: string, links: boolean): boolean {
  const url = navigationUrl(value);
  return Boolean(url && (links || !/^(?:mailto|tel):/i.test(url)));
}

function replaceText(node: Element, value: string) {
  node.childNodes = [{ nodeName: "#text", value, parentNode: node }];
}

export function blogHeadingText(html: string): string {
  const content = (node: Child): string => {
    if (node.nodeName === "#text") return (node as Text).value;
    if (!("tagName" in node) || ["script", "style", "template"].includes(node.tagName)) return "";
    return node.tagName === "br" ? " " : node.childNodes.map(content).join("");
  };
  return parseFragment(html).childNodes.map(content).join("").replaceAll(/\s+/g, " ").trim();
}

/** Render editorial HTML with the supported video and form integrations. */
export function sanitizeBlogHtml(html: string): string {
  const fragment = parseFragment(html);
  let hubspotLoader: Element | undefined;

  function sanitizeScript(node: Element): boolean {
    const type = attr(node, "type")?.trim().toLowerCase();
    const raw = attr(node, "src");
    const url = raw?.startsWith("//") ? "https:" + raw : raw;
    if (url && (wistia.test(url) || hubspot.test(url))) {
      node.attrs = [
        { name: "src", value: url },
        ...node.attrs.filter(
          ({ name, value }) =>
            name === "async" || (name === "type" && /^(?:module|text\/javascript)$/.test(value)),
        ),
      ];
      node.childNodes = [];
      if (hubspot.test(url)) hubspotLoader = node;
      return true;
    }
    if (raw !== undefined) return false;
    if (type === "application/ld+json") {
      try {
        const value: unknown = JSON.parse(scriptText(node));
        if (!value || typeof value !== "object") return false;
        node.attrs = [{ name: "type", value: "application/ld+json" }];
        replaceText(node, safeJson(value));
        return true;
      } catch {
        return false;
      }
    }
    if (!hubspotLoader || (type && type !== "text/javascript")) return false;
    const options = parseHubspotEmbed(serializeOuter(hubspotLoader) + serializeOuter(node));
    if (!options || options.format !== "legacy") return false;
    const { portalId, formId, region } = options;
    node.attrs = [];
    replaceText(node, `hbspt.forms.create(${safeJson({ portalId, formId, region })});`);
    return true;
  }

  function sanitize(children: Child[], parent: Parent): Child[] {
    const result = children.flatMap((node): Child[] => {
      if (node.nodeName === "#text") return [node];
      if (
        !("tagName" in node) ||
        discard.has(node.tagName) ||
        node.namespaceURI !== "http://www.w3.org/1999/xhtml"
      )
        return [];
      const { tagName } = node;
      if (tagName === "script") return sanitizeScript(node) ? [node] : [];
      if (tagName === "style") {
        const css = sanitizeBlogCss(scriptText(node), "stylesheet");
        if (!css) return [];
        node.attrs = [];
        replaceText(node, css);
        return [node];
      }
      if (tagName === "input" && attr(node, "type") !== "checkbox") return [];
      if (tagName === "embed") {
        const src = attr(node, "src")?.trim();
        if (
          !src ||
          !/^\/(?!\/)[^?#]+\.pdf(?:[?#].*)?$/i.test(src) ||
          attr(node, "type") !== "application/pdf"
        )
          return [];
      } else if (!tags.has(tagName)) {
        return sanitize(node.childNodes, parent);
      }
      if (tagName === "wistia-player" && !mediaId.test(attr(node, "media-id") ?? "")) return [];
      node.attrs = node.attrs.flatMap((attribute) => {
        const { name, value } = attribute;
        if (
          !globalAttributes.has(name) &&
          !/^aria-[a-z-]+$/.test(name) &&
          !attributes[tagName]?.includes(name)
        )
          return [];
        if (
          ["href", "src", "data-href", "data-cke-saved-href"].includes(name) &&
          !safeUrl(value, name !== "src")
        )
          return [];
        if (name === "style") {
          const css = sanitizeBlogCss(value, "declarationList");
          return css ? [{ ...attribute, value: css }] : [];
        }
        return [attribute];
      });
      if (tagName === "button") {
        node.attrs = node.attrs.filter(({ name }) => name !== "type");
        node.attrs.push({ name: "type", value: "button" });
      }
      if (tagName === "a" && attr(node, "target")?.toLowerCase() === "_blank") {
        const rel = new Set(attr(node, "rel")?.split(/\s+/).filter(Boolean));
        for (const token of rel) if (token.toLowerCase() === "opener") rel.delete(token);
        rel.add("noopener");
        rel.add("noreferrer");
        node.attrs = node.attrs.filter(({ name }) => name !== "rel");
        node.attrs.push({ name: "rel", value: [...rel].join(" ") });
      }
      node.childNodes = sanitize(node.childNodes, node);
      return [node];
    });
    for (const child of result) child.parentNode = parent;
    return result;
  }

  fragment.childNodes = sanitize(fragment.childNodes, fragment);
  return serialize(fragment);
}
