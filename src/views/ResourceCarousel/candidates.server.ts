import { getNodesByJCRQuery } from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper, JCRSessionWrapper } from "org.jahia.services.content";
import { RESOURCE_MODEL } from "./contentModel.js";

const MAX_CATEGORY_REFERENCES = 64;
const literal = (value: string) => "'" + value.replaceAll("'", "''") + "'";

export function resourceCandidates(session: JCRSessionWrapper, rootPath: string, filter = "") {
  const source = `ISDESCENDANTNODE(${literal(rootPath)})`;
  return [RESOURCE_MODEL.blogNodeType, RESOURCE_MODEL.pageNodeType].flatMap((nodeType) =>
    getNodesByJCRQuery(session, `SELECT * FROM [${nodeType}] WHERE ${source}${filter}`, -1),
  );
}

/**
 * Category references can match an ancestor of the assigned category. Legacy
 * blog type references match directly. The renderer still validates both.
 */
export function topicalResourceCandidates(
  session: JCRSessionWrapper,
  rootPath: string,
  topics: JCRNodeWrapper[],
) {
  if (!topics.length || topics.length > MAX_CATEGORY_REFERENCES) return;
  const categoryPaths = topics
    .filter((topic) => topic.isNodeType("jnt:category"))
    .map((topic) => topic.getPath());
  const descendants = categoryPaths.length
    ? getNodesByJCRQuery(
        session,
        `SELECT * FROM [jnt:category] WHERE ${categoryPaths
          .map((path) => `ISDESCENDANTNODE(${literal(path)})`)
          .join(" OR ")}`,
        MAX_CATEGORY_REFERENCES + 1,
      )
    : [];
  if (descendants.length > MAX_CATEGORY_REFERENCES) return;
  const topicIds = [...new Set(topics.map((node) => node.getIdentifier()))];
  const categoryIds = new Set([...topicIds, ...descendants.map((node) => node.getIdentifier())]);
  if (categoryIds.size > MAX_CATEGORY_REFERENCES) return;
  const { categories, clusters } = RESOURCE_MODEL.properties;
  const predicates = [
    ...Array.from(categoryIds, (id) => `[${categories}] = ${literal(id)}`),
    ...topicIds.map((id) => `[${clusters}] = ${literal(id)}`),
  ];
  return resourceCandidates(session, rootPath, ` AND (${predicates.join(" OR ")})`);
}
