import type { JCRNodeWrapper } from "org.jahia.services.content";

/** Use the editorial update date where recorded. Preserve the JCR order for equal dates. */
export function sortResourcePages(children: JCRNodeWrapper[]): JCRNodeWrapper[] {
  if (!children.some((child) => child.hasProperty("resourceUpdatedAt"))) return children;

  return children
    .map((child) => {
      const updatedAt = Date.parse(child.getPropertyAsString("resourceUpdatedAt"));
      const createdAt = Date.parse(child.getPropertyAsString("jcr:created"));
      return { child, date: Number.isFinite(updatedAt) ? updatedAt : createdAt || 0 };
    })
    .sort((first, second) => second.date - first.date)
    .map(({ child }) => child);
}
