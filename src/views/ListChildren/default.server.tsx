import {
  Island,
  jahiaComponent,
  Render,
  server,
  useJCRQuery,
} from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";
import { useTranslation } from "react-i18next";
import Filter from "./Filter.client.jsx";
import classes from "./styles.module.css";
import { sortResourcePages } from "../../utils/resourceListingOrder.js";
import { availableCategories, contentCategories } from "../../utils/contentCategories.js";

interface Props {
  parent?: JCRNodeWrapper;
  nodeType?: string;
  categoryFilters?: Array<JCRNodeWrapper | null>;
  emptyState?: string;
  clearButtonLabel?: string;
}

interface FilterConfig {
  name: string;
  title: string;
  options: Array<{ node: JCRNodeWrapper; parentId: string }>;
}

const pageAncestor = (node: JCRNodeWrapper): JCRNodeWrapper | undefined => {
  let current: JCRNodeWrapper | undefined = node;
  while (!current.isNodeType("jnt:page")) {
    if (current.getPath() === "/") return undefined;
    current = current.getParent() as JCRNodeWrapper;
  }
  return current;
};

const isInBranch = (category: JCRNodeWrapper, branch: JCRNodeWrapper) =>
  category.getPath() === branch.getPath() || category.getPath().startsWith(`${branch.getPath()}/`);

jahiaComponent(
  {
    componentType: "view",
    nodeType: "jahiacom:listChildren",
  },
  (
    { parent, nodeType = "jnt:page", categoryFilters, emptyState, clearButtonLabel }: Props,
    { currentNode, currentResource, renderContext },
  ) => {
    const { t } = useTranslation();
    const source = parent ?? pageAncestor(currentNode);
    if (!source) return null;
    const sourcePath = source.getPath();
    const isResourceLibrary = sourcePath.includes("/home/resources/livres-blancs-videos-autres");

    const children = useJCRQuery({
      query: `SELECT * FROM [${nodeType}]
              WHERE ISDESCENDANTNODE(${JSON.stringify(sourcePath)})
              ORDER BY [jcr:created] DESC`,
    });
    const locale = currentResource.getLocale();
    const language = locale.getLanguage();
    const visibleChildren = children.filter((child) => {
      server.render.addCacheDependency({ path: child.getPath() }, renderContext);
      if (!isResourceLibrary || !child.isNodeType("jnt:page")) return true;
      if (!child.hasI18N(locale, false)) return false;

      const translation = child.getI18N(locale, false);
      server.render.addCacheDependency({ path: translation.getPath() }, renderContext);
      return (
        !child.hasProperty("j:invalidLanguages") ||
        !Array.from(child.getProperty("j:invalidLanguages").getValues(), (value) =>
          value.getString(),
        ).includes(language)
      );
    });
    const childrenAndCategories = sortResourcePages(visibleChildren).map((child) => ({
      child,
      categories: contentCategories(child),
    }));

    const configuredRoots = (categoryFilters || [])
      .filter((root): root is JCRNodeWrapper => root !== null)
      .slice(0, 2);
    const fallbackPaths = sourcePath.includes("/home/customer-stories")
      ? ["/sites/systemsite/categories/industry", "/sites/systemsite/categories/topics"]
      : isResourceLibrary
        ? ["/sites/systemsite/categories/resourcestypes", "/sites/systemsite/categories/topics"]
        : [];
    const roots =
      configuredRoots.length > 0 ? configuredRoots : availableCategories(source, fallbackPaths);
    const descendants = roots.flatMap((root) =>
      useJCRQuery({
        query: `SELECT * FROM [jnt:category]
                WHERE ISDESCENDANTNODE(${JSON.stringify(root.getPath())})`,
      }),
    );
    const uniqueDescendants = [
      ...new Map(descendants.map((node) => [node.getIdentifier(), node])).values(),
    ];
    const optionIsUsed = (option: JCRNodeWrapper) =>
      childrenAndCategories.some(({ categories }) =>
        categories.some((category) => isInBranch(category, option)),
      );
    const hierarchy = roots.length === 1;
    const filters = (
      hierarchy
        ? Array.from({ length: 2 }, (_, index) => {
            const root = roots[0];
            if (!root) return null;
            const nodes =
              index === 0
                ? uniqueDescendants.filter(
                    (node) =>
                      node.getParent().isNodeType("jnt:category") &&
                      node.getParent().getIdentifier() === root.getIdentifier(),
                  )
                : uniqueDescendants;
            const options = nodes
              .filter(optionIsUsed)
              .map((node) => ({
                node,
                parentId:
                  index === 0 || !node.getParent().isNodeType("jnt:category")
                    ? ""
                    : node.getParent().getIdentifier(),
              }))
              .sort((a, b) =>
                a.node.getDisplayableName().localeCompare(b.node.getDisplayableName()),
              );
            return options.length > 0
              ? { name: `filter${index + 1}`, title: root.getDisplayableName(), options }
              : null;
          })
        : roots.map((root, index) => {
            const options = uniqueDescendants
              .filter((node) => isInBranch(node, root) && optionIsUsed(node))
              .map((node) => ({ node, parentId: "" }))
              .sort((a, b) =>
                a.node.getDisplayableName().localeCompare(b.node.getDisplayableName()),
              );
            return options.length > 0
              ? { name: `filter${index + 1}`, title: root.getDisplayableName(), options }
              : null;
          })
    ).filter((filter): filter is FilterConfig => filter !== null);

    for (const node of [...roots, ...uniqueDescendants])
      server.render.addCacheDependency({ path: node.getPath() }, renderContext);

    return (
      <Island
        component={Filter}
        props={{
          stateId: currentNode.getIdentifier(),
          className: isResourceLibrary ? classes.resourceLibrary : undefined,
        }}
      >
        {filters.length > 0 && (
          <div className={classes.filterPanel}>
            <div className={classes.filterFields} data-count={filters.length}>
              {filters.map(({ name, title, options }, index) => (
                <label
                  key={name}
                  data-hierarchy-level={hierarchy ? index : undefined}
                  hidden={hierarchy && index > 0}
                >
                  <span data-category-title={hierarchy && index > 0 ? "" : undefined}>{title}</span>
                  <select name={name} defaultValue="">
                    <option value="">
                      {!hierarchy || index === 0 ? t("advancedListChildren.selectOption") : title}
                    </option>
                    {options.map(({ node, parentId }) => (
                      <option
                        key={node.getIdentifier()}
                        value={node.getIdentifier()}
                        data-parent-id={parentId}
                      >
                        {node.getDisplayableName()}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <button type="reset">{clearButtonLabel || t("advancedListChildren.reset")}</button>
          </div>
        )}

        <div className={classes.grid}>
          {childrenAndCategories.map(({ child, categories }) => {
            const values = filters.flatMap(({ name, options }) =>
              options
                .filter(({ node }) => categories.some((category) => isInBranch(category, node)))
                .map(({ node }) => `${name}=${node.getIdentifier()}`),
            );
            return (
              <div key={child.getIdentifier()} data-filter-values={values.join("|")}>
                <Render node={child} />
              </div>
            );
          })}
        </div>

        <div className={classes.emptyState}>
          {emptyState && (
            <div className="_richtext" dangerouslySetInnerHTML={{ __html: emptyState }} />
          )}
        </div>
      </Island>
    );
  },
);
