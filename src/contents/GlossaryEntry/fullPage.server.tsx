import { buildNodeUrl, jahiaComponent, server } from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";
import type { Props } from "./types.js";
import { linkedEditorialContent } from "./inlineTerms.server.js";
import { manualResources } from "./manualResources.server.js";
import { selectedFaqItems } from "./faqItems.server.js";
import Entry from "./Entry.jsx";
import { resolveGlossaryIndex } from "./indexPage.js";

jahiaComponent(
  { componentType: "view", nodeType: "jahiacom:glossaryEntry", name: "fullPage" },
  ({ "jcr:title": title, ...props }: Props, { currentNode, currentResource, renderContext }) => {
    const depend = (node: JCRNodeWrapper) =>
      server.render.addCacheDependency({ path: node.getPath() }, renderContext);
    const locale = currentResource.getLocale();
    const index = resolveGlossaryIndex(currentNode, depend);
    const editorialTimestamp = currentNode.hasProperty("editorialDate")
      ? Date.parse(currentNode.getPropertyAsString("editorialDate"))
      : 0;
    const editorialDateLabel = editorialTimestamp
      ? new Intl.DateTimeFormat(locale.getLanguage(), {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(editorialTimestamp))
      : undefined;
    const linked = linkedEditorialContent(props);
    const selected = manualResources(props.resources, currentNode, locale, depend);
    return (
      <Entry
        {...linked}
        faqItems={selectedFaqItems(currentNode, locale, depend)}
        faqView={props.faqView}
        editorialDateLabel={editorialDateLabel}
        title={title || currentNode.getDisplayableName()}
        summary={props.summary || ""}
        indexUrl={index ? buildNodeUrl(index) : undefined}
        isEditMode={renderContext.isEditMode()}
        resources={selected}
      />
    );
  },
);
