import { jahiaComponent } from "@jahia/javascript-modules-library";
import { sanitizeCodeHtml } from "./sanitizeCodeHtml.js";

jahiaComponent(
  {
    componentType: "view",
    nodeType: "jahiacom:codeFile",
    name: "edit",
  },
  ({ contents }: { contents: string }, { currentNode }) => (
    <div style={{ background: "#fff", padding: "1rem" }}>
      <h4>File: {currentNode.getName()}</h4>
      <div className="_richtext" dangerouslySetInnerHTML={{ __html: sanitizeCodeHtml(contents) }} />
    </div>
  ),
);
