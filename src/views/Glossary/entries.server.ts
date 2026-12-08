import { getChildNodes, server, useServerContext } from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";

export function readGlossaryEntry<T>(
  node: JCRNodeWrapper,
  language: string,
  operation: string,
  read: () => T,
): T | undefined {
  try {
    return read();
  } catch (error) {
    let path = "(path unavailable)";
    try {
      path = node.getPath();
    } catch {
      // A stale node may no longer expose a path.
    }
    console.warn(
      "Glossary " + operation + " failed for " + path + " (" + language + "): " + String(error),
    );
    return undefined;
  }
}

/** One eligibility rule for the visible directory and its structured data. */
export function glossaryEntries(parent: JCRNodeWrapper) {
  const { currentResource, renderContext } = useServerContext();
  const locale = currentResource.getLocale();
  const language = locale.getLanguage();
  const depend = (node: JCRNodeWrapper) =>
    server.render.addCacheDependency({ path: node.getPath() }, renderContext);
  const children = readGlossaryEntry(parent, language, "read entry folder", () => {
    depend(parent);
    return getChildNodes(parent, -1, 0);
  });
  return (children ?? []).filter(
    (node) =>
      readGlossaryEntry(node, language, "check entry translation", () => {
        if (!node.isNodeType("jahiacom:glossaryEntry")) return false;
        depend(node);
        const translation = "j:translation_" + language;
        if (node.hasNode(translation)) depend(node.getNode(translation));
        return (
          !node.hasProperty("mergedInto") &&
          node.hasI18N(locale) &&
          node.hasPermission("jcr:read") &&
          (!node.hasProperty("j:invalidLanguages") ||
            !Array.from(node.getProperty("j:invalidLanguages").getValues(), (value) =>
              value.getString(),
            ).includes(language))
        );
      }) === true,
  );
}
