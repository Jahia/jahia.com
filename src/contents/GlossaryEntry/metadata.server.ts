import {
  buildNodeUrl,
  getChildNodes,
  server,
  useJCRQuery,
  useServerContext,
} from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";
import { selectedFaqItems } from "./faqItems.server.js";
import { resolveGlossaryIndex } from "./indexPage.js";
import { entrySchemas, hubSchemas, mergeSchemas } from "./structuredData.js";
import { glossaryEntries, readGlossaryEntry } from "../../views/Glossary/entries.server.js";

import { breadcrumbItems, readBreadcrumbSettings } from "../../templates/breadcrumbModel.js";

interface VanityService {
  getVanityUrlForWorkspaceAndLocale(
    node: JCRNodeWrapper,
    workspace: string,
    locale: unknown,
    site: string,
  ): { isActive(): boolean; getUrl(): string } | null;
}
let vanityService: VanityService | undefined;

/** Use Jahia's own default mapping selection, independent of the requested alias/edit URL. */
function publicUrl(node: JCRNodeWrapper): string | undefined {
  const { currentResource, renderContext } = useServerContext();
  const locale = currentResource.getLocale();
  const language = locale.getLanguage();
  const vanityPath = readGlossaryEntry(node, language, "resolve vanity URL", () => {
    server.render.addCacheDependency({ path: node.getPath() }, renderContext);
    if (node.hasNode("vanityUrlMapping")) {
      const mappings = node.getNode("vanityUrlMapping");
      server.render.addCacheDependency({ path: mappings.getPath() }, renderContext);
      for (const mapping of getChildNodes(mappings, -1, 0)) {
        server.render.addCacheDependency({ path: mapping.getPath() }, renderContext);
      }
    }
    if (!vanityService) {
      // Resolve Java only during rendering, never while initializing a pooled JS engine.
      // @ts-expect-error Java runtime class, absent from the library's declarations.
      const spring = Java.type("org.jahia.services.SpringContextSingleton");
      vanityService = spring.getBean(
        "org.jahia.services.seo.jcr.VanityUrlService",
      ) as VanityService;
    }
    const vanity = vanityService.getVanityUrlForWorkspaceAndLocale(
      node,
      currentResource.getWorkspace(),
      locale,
      renderContext.getSite().getSiteKey(),
    );
    return vanity?.isActive() ? vanity.getUrl() : undefined;
  });
  const path =
    vanityPath ||
    readGlossaryEntry(node, language, "resolve native URL", () =>
      buildNodeUrl(node, { mode: "live" }),
    );
  if (!path) return undefined;
  const origin = renderContext.getURLGenerator().getServer();
  return /^https?:\/\//i.test(path)
    ? path
    : `${origin.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

/** A nested child page's glossary must not turn its ancestor into a glossary hub. */
function hubComponent(page: JCRNodeWrapper) {
  if (!page.isNodeType("jnt:page")) return undefined;
  const path = "'" + page.getPath().replace(/'/g, "''") + "'";
  return useJCRQuery({
    query: `SELECT * FROM [jahiacom:glossary] AS g WHERE ISDESCENDANTNODE(g, ${path})`,
  }).find((node) => {
    let parent = node.getParent() as JCRNodeWrapper;
    while (!parent.isNodeType("jnt:page") && parent.getPath() !== "/")
      parent = parent.getParent() as JCRNodeWrapper;
    return parent.getIdentifier() === page.getIdentifier() && node.hasPermission("jcr:read");
  });
}

interface GlossaryMetadataProps {
  "jcr:title": string;
  "htmlTitle"?: string;
  "jcr:description"?: string;
  "openGraphImage"?: JCRNodeWrapper;
  "jsonLd"?: string[];
}

export function glossaryMetadata(props: GlossaryMetadataProps, homeLabel: string) {
  const context = useServerContext();
  const language = context.currentResource.getLocale().getLanguage();
  return readGlossaryEntry(context.mainNode, language, "build metadata", () =>
    buildGlossaryMetadata(context, props, homeLabel),
  );
}

function buildGlossaryMetadata(
  { mainNode, currentResource, renderContext }: ReturnType<typeof useServerContext>,
  props: GlossaryMetadataProps,
  homeLabel: string,
) {
  const isEntry = mainNode.isNodeType("jahiacom:glossaryEntry");
  const hub = isEntry ? undefined : hubComponent(mainNode);
  if (!isEntry && !hub) return undefined;
  const depend = (node: JCRNodeWrapper) =>
    server.render.addCacheDependency({ path: node.getPath() }, renderContext);
  const language = currentResource.getLocale().getLanguage();
  const home = renderContext.getSite().getHome();
  depend(renderContext.getSite());
  depend(mainNode);
  const url = publicUrl(mainNode);
  if (!url) return undefined;
  const read = (node: JCRNodeWrapper, key: string) =>
    node.hasProperty(key) ? node.getPropertyAsString(key) : undefined;
  const reference = (node: JCRNodeWrapper, key: string) => {
    if (!node.hasProperty(key)) return undefined;
    try {
      const target = node.getProperty(key).getNode() as JCRNodeWrapper | null;
      return target?.hasPermission("jcr:read") ? target : undefined;
    } catch {
      // Optional weak references can point at deleted or inaccessible content.
      return undefined;
    }
  };
  const index = isEntry ? resolveGlossaryIndex(mainNode, depend) : mainNode;
  const indexUrl = isEntry ? (index ? publicUrl(index) : undefined) : url;
  let image = props.openGraphImage;
  if (!image && index) image = reference(index, "openGraphImage");
  if (image) depend(image);
  const breadcrumbSettings = readBreadcrumbSettings(renderContext.getSite(), depend);
  const breadcrumbs = breadcrumbItems(mainNode, home, {
    settings: breadcrumbSettings,
    language,
    homeLabel,
    title: props["jcr:title"],
    index: isEntry ? index : undefined,
    cache: depend,
    url: (node) => publicUrl(node) ?? "",
    available: (node) => {
      try {
        depend(node);
        if (!node.hasPermission("jcr:read") || !node.hasI18N(currentResource.getLocale()))
          return false;
        const translation = "j:translation_" + language;
        if (node.hasNode(translation)) depend(node.getNode(translation));
        return (
          !node.hasProperty("j:invalidLanguages") ||
          !Array.from(node.getProperty("j:invalidLanguages").getValues()).some(
            (value) => value.getString() === language,
          )
        );
      } catch {
        return false;
      }
    },
    resolve: (id) => {
      try {
        const target = home.getSession().getNodeByIdentifier(id);
        return target.getPath().startsWith(renderContext.getSite().getPath() + "/")
          ? target
          : undefined;
      } catch {
        return undefined;
      }
    },
  })
    .filter((item, position, items) => position === items.length - 1 || item.href)
    .map((item) => ({ name: item.label, ...(item.href ? { url: item.href } : {}) }));
  let generated: unknown[];
  if (isEntry) {
    const translation = `j:translation_${language}`;
    const translatedNode = mainNode.hasNode(translation)
      ? mainNode.getNode(translation)
      : undefined;
    if (translatedNode) depend(translatedNode);
    generated = entrySchemas({
      url,
      indexUrl,
      language,
      title: props["jcr:title"],
      indexLabel: read(mainNode, "indexLabel"),
      htmlTitle: props.htmlTitle,
      summary: read(mainNode, "summary") || "",
      slug: mainNode.getName(),
      aliases: mainNode.hasProperty("aliases")
        ? Array.from(mainNode.getProperty("aliases").getValues(), (value) => value.getString())
        : [],
      editorialDate: read(mainNode, "editorialDate"),
      modified: translatedNode ? read(translatedNode, "jcr:lastModified") : undefined,
      faq: read(mainNode, "faq"),
      faqItems: selectedFaqItems(mainNode),
      breadcrumbs,
    });
  } else {
    depend(hub!);
    const parent = reference(hub!, "entriesFolder") || hub!;
    generated = hubSchemas({
      url,
      language,
      title: props.htmlTitle || props["jcr:title"],
      description: props["jcr:description"],
      entries: glossaryEntries(parent).flatMap(
        (node) =>
          readGlossaryEntry(node, language, "build term metadata", () => {
            const termUrl = publicUrl(node);
            const title = read(node, "indexLabel") || read(node, "jcr:title") || node.getName();
            return termUrl ? [{ title, url: termUrl }] : [];
          }) ?? [],
      ),
      breadcrumbs,
    });
  }
  return {
    url,
    image,
    isHub: Boolean(hub),
    type: isEntry ? "article" : "website",
    locale:
      language === "fr"
        ? "fr_FR"
        : language === "en"
          ? "en_US"
          : currentResource.getLocale().toString(),
    jsonLd: mergeSchemas(props.jsonLd, generated),
  };
}
