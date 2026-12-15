import { jahiaComponent } from "@jahia/javascript-modules-library";
import { sanitizeCodeHtml } from "./sanitizeCodeHtml.js";

jahiaComponent(
  {
    componentType: "view",
    nodeType: "jahiacom:codeFile",
  },
  ({ contents }: { contents: string }) => (
    <div className="_richtext" dangerouslySetInnerHTML={{ __html: sanitizeCodeHtml(contents) }} />
  ),
);
