import {
  buildNodeUrl,
  getNodesByJCRQuery,
  Island,
  server,
  useServerContext,
} from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";
import { useTranslation } from "react-i18next";
import { resolveGlossaryIndex } from "../contents/GlossaryEntry/indexPage.js";
import { authorDirectoryPage } from "../views/Authors/folder.server.js";
import classes from "./Breadcrumb.module.css";
import ResourceUrl from "../components/ResourceUrl.client.jsx";

import { breadcrumbItems, readBreadcrumbSettings } from "./breadcrumbModel.js";

const RESOURCE_LIBRARY_PATH =
  /\/(?:livres-blancs-videos-autres|whitepapers-videos-(?:and-)?others?)$/i;

const findResourceLibrary = (
  node: JCRNodeWrapper,
  home: JCRNodeWrapper,
): JCRNodeWrapper | undefined => {
  const homePath = home.getPath();
  let current: JCRNodeWrapper | undefined = node;

  while (
    current &&
    (current.getPath() === homePath || current.getPath().startsWith(`${homePath}/`))
  ) {
    if (
      (current.hasProperty("pageType") &&
        current.getPropertyAsString("pageType") === "resource_library") ||
      RESOURCE_LIBRARY_PATH.test(current.getPath())
    )
      return current;
    if (current.getIdentifier() === home.getIdentifier()) break;
    current = current.getParent() as JCRNodeWrapper;
  }

  return undefined;
};

export default function Breadcrumb({ pageType, title }: { pageType?: string; title: string }) {
  const { mainNode, renderContext, currentResource } = useServerContext();
  const { t } = useTranslation();
  const home = renderContext.getSite().getHome();
  const homePath = home.getPath();
  const resourcesPath = homePath + "/resources";
  const blogPath = resourcesPath + "/blog";
  const mainPath = mainNode.getPath();
  const isAuthor = mainNode.isNodeType("jahiacom:blogAuthor");
  const isBlog =
    pageType === "blog_post" || mainPath === blogPath || mainPath.startsWith(blogPath + "/");
  const resourceLibrary = findResourceLibrary(mainNode, home);
  const cache = (node: JCRNodeWrapper) =>
    server.render.addCacheDependency({ path: node.getPath() }, renderContext);
  const settings = readBreadcrumbSettings(renderContext.getSite(), cache);
  const locale = currentResource.getLocale(),
    language = locale.getLanguage();
  const available = (node: JCRNodeWrapper) => {
    try {
      cache(node);
      // The rendered author can use shared fields without a translation node.
      const isCurrentAuthor = isAuthor && node === mainNode;
      if (!node.hasPermission("jcr:read") || (!isCurrentAuthor && !node.hasI18N(locale)))
        return false;
      const translation = "j:translation_" + language;
      if (node.hasNode(translation)) cache(node.getNode(translation));
      return (
        !node.hasProperty("j:invalidLanguages") ||
        !Array.from(node.getProperty("j:invalidLanguages").getValues()).some(
          (value) => value.getString() === language,
        )
      );
    } catch {
      return false;
    }
  };
  const findBlogIndex = () => {
    server.render.addCacheDependency(
      { flushOnPathMatchingRegexp: "\\Q" + homePath + "\\E/(?:.*/)?blog(?:/.*)?" },
      renderContext,
    );
    return getNodesByJCRQuery(
      mainNode.getSession(),
      `
        SELECT * FROM [jnt:page]
        WHERE ISDESCENDANTNODE('${homePath.replaceAll("'", "''")}')
        AND NAME() = 'blog'
      `,
      -1,
    ).find(available);
  };
  let index: JCRNodeWrapper | undefined;
  if (mainNode.isNodeType("jahiacom:glossaryEntry")) index = resolveGlossaryIndex(mainNode, cache);
  else if (isAuthor) {
    const directory = authorDirectoryPage(mainNode, cache);
    index = directory && available(directory) ? directory : (findBlogIndex() ?? home);
  } else if (pageType === "blog_post") index = findBlogIndex();
  const items = breadcrumbItems(mainNode, home, {
    settings,
    language,
    title,
    homeLabel: t("breadcrumb.home"),
    index,
    omitAncestorPath: isBlog || isAuthor ? resourcesPath : undefined,
    cache,
    available,
    url: (node) => buildNodeUrl(node),
    resolve: (id) => {
      try {
        const node = home.getSession().getNodeByIdentifier(id);
        return node.getPath().startsWith(renderContext.getSite().getPath() + "/")
          ? node
          : undefined;
      } catch {
        return undefined;
      }
    },
  });

  if (items.length < 2) return null;

  return (
    <nav
      className={classes.breadcrumb}
      data-glossary={mainNode.isNodeType("jahiacom:glossaryEntry") || undefined}
      aria-label={t("breadcrumb.label")}
    >
      {(pageType === "blog_post" || pageType === "resource_library" || resourceLibrary) && (
        <Island component={ResourceUrl} />
      )}
      <ol>
        {items.map((item, index) => {
          const current = index === items.length - 1;

          return (
            <li key={item.id} aria-current={current ? "page" : undefined}>
              {!current && item.href ? <a href={item.href}>{item.label}</a> : item.label}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
