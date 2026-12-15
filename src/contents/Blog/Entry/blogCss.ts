import type { CssNode } from "css-tree";
import generate from "css-tree/generator";
import parse from "css-tree/parser";
import walk from "css-tree/walker";

const article = ":where([data-blog-html])";
const swatch = /^https:\/\/fast\.wistia\.com\/embed\/medias\/[a-z\d]{10}\/swatch$/;
const functions = new Set(
  "blur calc clamp cubic-bezier fit-content hsl hsla linear-gradient max min minmax rect repeat rgb rgba rotate scale translate translatex translatey var".split(
    " ",
  ),
);

function safeDeclarations(nodes: CssNode[], allowSwatches = false): string {
  return nodes
    .filter((node) => {
      if (node.type !== "Declaration" || /^(?:behavior|-moz-binding)$/i.test(node.property))
        return false;
      let safe = true;
      walk(node.value, (value) => {
        if (
          value.type === "Raw" ||
          (value.type === "Function" && !functions.has(value.name.toLowerCase())) ||
          (value.type === "Url" &&
            (!allowSwatches ||
              !/^(?:background|background-image)$/i.test(node.property) ||
              !swatch.test(value.value)))
        )
          safe = false;
      });
      return safe;
    })
    .map((node) => generate(node))
    .join(";");
}

function safeRules(nodes: CssNode[]): string {
  return nodes
    .map((node) => {
      if (
        node.type === "Atrule" &&
        node.name.toLowerCase() === "media" &&
        node.prelude &&
        node.block
      ) {
        const rules = safeRules(node.block.children.toArray());
        return rules ? `@media ${generate(node.prelude)}{${rules}}` : "";
      }
      if (node.type !== "Rule" || node.prelude.type !== "SelectorList") return "";
      const selectors = node.prelude.children.toArray().map((selector) => generate(selector));
      const declarations = safeDeclarations(
        node.block.children.toArray(),
        selectors.every((selector) =>
          /^wistia-player\[media-id=["'][a-z\d]{10}["']\]:not\(:defined\)$/.test(selector),
        ),
      );
      if (!declarations) return "";
      const scoped = selectors.map((selector) =>
        selector === ":root" ? article : `${article} ${selector}`,
      );
      return `${scoped.join(",")}{${declarations}}`;
    })
    .join("");
}

export function sanitizeBlogCss(source: string, context: "stylesheet" | "declarationList"): string {
  if (/[<\\]/.test(source.replaceAll(/\/\*[\s\S]*?\*\//g, ""))) return "";
  try {
    const node = parse(source, { context, parseCustomProperty: true });
    if (node.type === "StyleSheet") return safeRules(node.children.toArray());
    if (node.type === "DeclarationList") return safeDeclarations(node.children.toArray());
  } catch {
    // Drop a malformed block without losing the surrounding article.
  }
  return "";
}
