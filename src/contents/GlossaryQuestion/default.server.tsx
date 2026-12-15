import { jahiaComponent } from "@jahia/javascript-modules-library";
import type { Props } from "./types.js";
import { sanitizeHtml } from "../GlossaryEntry/sanitizeHtml.js";

jahiaComponent(
  { componentType: "view", nodeType: "jahiacom:glossaryQuestion" },
  ({ "jcr:title": question, answer }: Props) => (
    <div>
      <h3>{question}</h3>
      <div className="_richtext" dangerouslySetInnerHTML={{ __html: sanitizeHtml(answer || "") }} />
    </div>
  ),
);
