import xss from "xss";

const { FilterXSS } = xss as unknown as typeof import("xss");

const filter = new FilterXSS({
  whiteList: {
    p: [],
    br: [],
    em: [],
    strong: [],
    b: [],
    i: [],
    pre: ["class"],
    code: ["class"],
    span: ["class"],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style", "iframe", "object", "embed", "svg", "math", "template"],
  allowCommentTag: false,
  css: false,
});

export function sanitizeCodeHtml(contents: string): string {
  return filter.process(contents);
}
