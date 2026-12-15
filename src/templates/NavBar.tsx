import { projectUpperBar } from "../../javascript/navigation/upperBar.js";
import cmsIcon from "../../static/icons/navigation/cms.png?no-inline";
import dxpIcon from "../../static/icons/navigation/dxp.png?no-inline";
import aiIcon from "../../static/icons/navigation/ai.svg?no-inline";
import {
  buildModuleFileUrl,
  buildNodeUrl,
  getChildNodes,
  getNodesByJCRQuery,
  getSiteLocales,
  Island,
  server,
  useServerContext,
} from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";
import type { JCRSiteNode } from "org.jahia.services.content.decorator";
import jahia from "../../static/logos/jahia.svg?no-inline";
import frenchFlag from "../../static/icons/navigation/languages/fr.svg?no-inline";
import englishFlag from "../../static/icons/navigation/languages/en-uk-us.svg?no-inline";
import NavBarClient from "./NavBar.client.jsx";
import type {
  Entry,
  HomeNavbarButtonFields,
  NavbarButton,
  NavbarLogo,
  NavigationItemFields,
  NavigationPanel,
  NavigationPanelFields,
  Page,
  UtilityControls,
  UtilityEntry,
} from "./NavBar.types.js";
import { navigationUrl } from "./navigationUrl.js";
import { referenceLink } from "./referenceLink.js";
import { isDirectAccessLanding } from "./directAccessLanding.js";
import { useTranslation } from "react-i18next";
import { automaticNavigation } from "./automaticNavigation.js";
import { safeSettings } from "../../javascript/navigation/model.js";

const text = (
  node: JCRNodeWrapper,
  property: keyof NavigationItemFields | keyof NavigationPanelFields | keyof HomeNavbarButtonFields,
) => (node.hasProperty(property) ? node.getPropertyAsString(property) : undefined);
const itemContent = (node: JCRNodeWrapper) => {
  const image = referenceLink(
    () => node.hasProperty("navIconImage") && node.getProperty("navIconImage").getValue().getNode(),
    (image) => {
      server.render.addCacheDependency({ path: image.getPath() }, useServerContext().renderContext);
      return buildNodeUrl(image);
    },
  );
  return {
    icon:
      image?.href ||
      (text(node, "navIcon") &&
      Object.hasOwn({ cms: cmsIcon, dxp: dxpIcon, ai: aiIcon }, text(node, "navIcon")!)
        ? buildModuleFileUrl(
            { cms: cmsIcon, dxp: dxpIcon, ai: aiIcon }[
              text(node, "navIcon") as "cms" | "dxp" | "ai"
            ],
          )
        : undefined),
  };
};

const itemLabel = (node: JCRNodeWrapper) =>
  text(node, "navLabel")?.trim() || node.getDisplayableName().trim();

const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

const searchTerms = (value: string) => {
  const normalized = [...value.normalize("NFKC")]
    .map((character) => {
      const code = character.codePointAt(0) || 0;
      return code <= 31 ||
        (code >= 127 && code <= 159) ||
        (code >= 8234 && code <= 8238) ||
        (code >= 8294 && code <= 8297)
        ? " "
        : character;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  const terms = normalized.match(/[\p{L}\p{N}]+/gu) || [];
  const valid =
    normalized.length >= 2 &&
    normalized.length <= 120 &&
    terms.length > 0 &&
    terms.length <= 12 &&
    terms.every((term) => term.length <= 40);
  return { normalized, terms: valid ? terms : [], valid };
};

const getEntries = (
  root: JCRNodeWrapper,
  current: string,
  panel: (node: JCRNodeWrapper) => NavigationPanel,
  cache: (node: JCRNodeWrapper) => void,
): Entry[] =>
  getChildNodes(
    root,
    -1,
    0,
    (node) =>
      node.isNodeType("jnt:page") ||
      node.isNodeType("jnt:navMenuText") ||
      node.isNodeType("jnt:nodeLink") ||
      node.isNodeType("jnt:externalLink"),
  )
    .map((node) => {
      try {
        if (!node.hasPermission("jcr:read")) return null;
        cache(node);
        // If the node is a menu entry, recursively get its children
        if (node.isNodeType("jnt:navMenuText")) {
          return {
            title: node.getDisplayableName(),
            children: getEntries(node, current, panel, cache),
            panel: panel(node),
          };
        }

        if (node.isNodeType("jnt:externalLink")) {
          const href = navigationUrl(
            node.hasProperty("j:url") ? node.getPropertyAsString("j:url") : undefined,
          );
          if (!href) return null;
          return {
            title: itemLabel(node),
            href,
            current: false,
            ...itemContent(node),
          };
        }

        // The node may be a page or a link to another node
        const target = node.isNodeType("jnt:nodeLink")
          ? node.hasProperty("j:node") && node.getProperty("j:node")?.getValue()?.getNode()
          : node;

        if (!target || !target.hasPermission("jcr:read")) return null;
        cache(target);

        return {
          title: itemLabel(node),
          href: buildNodeUrl(target)
            // Jahia only rewrites static HTML links in edit mode, fix the menu links
            // to work in edit mode as well
            .replace("/cms/edit/", "/cms/editframe/"),
          current: current === target.getIdentifier(),
          ...itemContent(node),
        };
      } catch {
        // Omit only the inaccessible entry, preserving the remaining menu.
        return null;
      }
    })
    .filter((entry) => entry !== null);

export default function NavBar({
  site,
  root,
  current,
  language,
}: {
  site: JCRSiteNode;
  root: JCRNodeWrapper;
  current: JCRNodeWrapper;
  language: string;
}) {
  const { renderContext } = useServerContext();
  const { t } = useTranslation();
  server.render.addCacheDependency({ path: site.getPath() }, renderContext);
  const configurationNode = site.hasNode("navigation-settings")
    ? site.getNode("navigation-settings")
    : undefined;
  const configuration = configurationNode?.isNodeType("jahiacom:navigationSettings")
    ? configurationNode
    : undefined;
  if (configuration)
    server.render.addCacheDependency({ path: configuration.getPath() }, renderContext);
  const settings = safeSettings(
    configuration?.hasProperty("configuration")
      ? configuration.getPropertyAsString("configuration")
      : undefined,
  );
  const automatic = settings
    ? settings.mode === "automatic"
    : site.hasProperty("navbarMode") && site.getPropertyAsString("navbarMode") === "automatic";
  const locale = getSiteLocales()[language];
  const translated = (node: JCRNodeWrapper) => !locale || node.hasI18N(locale);
  const resolveNavigationNode = (id: string): JCRNodeWrapper | undefined => {
    try {
      const node = root.getSession().getNodeByIdentifier(id);
      return node.getPath().startsWith(`${site.getPath()}/`) ? node : undefined;
    } catch {
      return undefined;
    }
  };
  const referencePage = (reference: JCRNodeWrapper, label?: string): Page | undefined => {
    try {
      if (!reference || !reference.hasPermission("jcr:read")) return;
      server.render.addCacheDependency({ path: reference.getPath() }, renderContext);
      const target = reference.isNodeType("jnt:nodeLink")
        ? reference.hasProperty("j:node") && reference.getProperty("j:node").getValue().getNode()
        : reference;
      if (!target || !target.hasPermission("jcr:read")) return;
      if (automatic && !translated(target)) return;
      server.render.addCacheDependency({ path: target.getPath() }, renderContext);
      const href = navigationUrl(
        reference.isNodeType("jnt:externalLink")
          ? reference.getPropertyAsString("j:url")
          : buildNodeUrl(target).replace("/cms/edit/", "/cms/editframe/"),
      );
      return href
        ? {
            title: label || itemLabel(reference),
            href,
            current: current.getIdentifier() === target.getIdentifier(),
          }
        : undefined;
    } catch {
      // Optional weak references may point to removed content.
      return;
    }
  };
  const panelLink = (
    node: JCRNodeWrapper,
    property: "navFeatureLink" | "navLandingPage",
    label: string | undefined,
  ) => {
    try {
      return node.hasProperty(property)
        ? referencePage(node.getProperty(property).getValue().getNode(), label)
        : undefined;
    } catch {
      return undefined;
    }
  };
  const panel = (node: JCRNodeWrapper): NavigationPanel => {
    const landingDisabled =
      node.hasProperty("navLandingLinkDisabled") &&
      node.getProperty("navLandingLinkDisabled").getBoolean();
    const landing = landingDisabled
      ? undefined
      : panelLink(node, "navLandingPage", node.getDisplayableName());
    const featureLink = panelLink(node, "navFeatureLink", text(node, "navFeatureLabel"));
    const columns = (["One", "Two"] as const).flatMap((column) => {
      const property = `navColumn${column}Links` as const;
      const title = text(node, `navColumn${column}Label`);
      if (!title || !node.hasProperty(property)) return [];
      const children = node
        .getProperty(property)
        .getValues()
        .flatMap((value): Page[] => {
          try {
            const reference = value.getNode();
            const page = referencePage(reference);
            return page ? [{ ...page, ...itemContent(reference) }] : [];
          } catch {
            return [];
          }
        });
      return children.length ? [{ title, children }] : [];
    });
    return {
      landing,
      feature: featureLink
        ? {
            eyebrow: text(node, "navFeatureEyebrow"),
            heading: text(node, "navFeatureHeading") || featureLink.title,
            text: text(node, "navFeatureText"),
            link: featureLink,
          }
        : undefined,
      columns: columns.length ? columns : undefined,
    };
  };
  const utilityRoot = root.isNodeType("jahiacommix:homeUtilityNavigation") ? root : site;
  server.render.addCacheDependency({ path: utilityRoot.getPath() }, renderContext);
  const legacyUtilityEntries = (): Page[] =>
    utilityRoot.hasProperty("utilityNavigationLinks")
      ? utilityRoot
          .getProperty("utilityNavigationLinks")
          .getValues()
          .flatMap((value) => {
            try {
              const node = value.getNode();
              if (!node) return [];
              const page = referencePage(
                node,
                text(node, "navUtilityLabel") || node.getDisplayableName(),
              );
              return page ? [page] : [];
            } catch {
              // A weak reference may outlive a deleted navigation item.
              return [];
            }
          })
      : [];
  const legacyUtilityOrder = (): UtilityEntry[] =>
    (
      [
        { kind: "links", property: "utilityLinksPosition", position: 10 },
        { kind: "rss", property: "utilityRssPosition", position: 20 },
        { kind: "search", property: "utilitySearchPosition", position: 30 },
        { kind: "languages", property: "utilityLanguagesPosition", position: 40 },
      ] as const
    )
      .map((row) => ({
        ...row,
        position: utilityRoot.hasProperty(row.property)
          ? utilityRoot.getProperty(row.property).getLong()
          : row.position,
      }))
      .sort((a, b) => a.position - b.position)
      .flatMap((row): UtilityEntry[] =>
        row.kind === "links" ? legacyUtilityEntries() : [{ kind: row.kind }],
      );
  let utilityEntries: UtilityEntry[];
  try {
    const stored: unknown = root.hasProperty("utilityItemsData")
      ? JSON.parse(root.getPropertyAsString("utilityItemsData"))
      : undefined;
    utilityEntries = Array.isArray(stored)
      ? stored.flatMap((row): UtilityEntry[] => {
          try {
            if (!row || typeof row !== "object") return [];
            if (row.kind === "rss" || row.kind === "search" || row.kind === "languages")
              return [{ kind: row.kind }];
            if (row.kind === "internal" && typeof row.id === "string") {
              const reference = root.getSession().getNodeByIdentifier(row.id);
              if (!reference.hasPermission("jcr:read")) return [];
              const page = referencePage(reference, text(reference, "navUtilityLabel"));
              return page ? [page] : [];
            }
            if (row.kind !== "external" || typeof row.url !== "string") return [];
            const href = /^https?:\/\/[^\s/]+(?:[/?#][^\s]*)?$/i.test(row.url.trim())
              ? navigationUrl(row.url)
              : undefined;
            const title = row.labels?.[language] || row.labels?.en || row.labels?.fr;
            return href && typeof title === "string" && title.trim()
              ? [{ href, title: title.trim(), current: false }]
              : [];
          } catch {
            return [];
          }
        })
      : legacyUtilityOrder();
  } catch {
    utilityEntries = legacyUtilityOrder();
  }

  const buttonSource = root.isNodeType("jahiacommix:homeNavbarButtons") ? root : site;
  const buttons: NavbarButton[] = (["contact", "demo"] as const).flatMap((id) => {
    const prefix = id === "contact" ? "secondaryCTA" : "primaryCTA";
    const link = referenceLink(
      () =>
        buttonSource.hasProperty(`${prefix}Link`) &&
        buttonSource.getProperty(`${prefix}Link`).getValue().getNode(),
      (node) => buildNodeUrl(node),
      text(buttonSource, `${prefix}Label`),
    );
    if (!link) return [];
    return [
      {
        id,
        href: link.href,
        label: link.title,
        style:
          text(root, `${prefix}Style`) === "primary"
            ? "primary"
            : text(root, `${prefix}Style`) === "secondary"
              ? "secondary"
              : id === "contact"
                ? "secondary"
                : "primary",
        placement: text(root, `${prefix}Placement`) === "upper" ? "upper" : "main",
      },
    ];
  });
  if (text(root, "navbarCTAOrder") === "demoContact") buttons.reverse();
  const visible = (name: string) => !root.hasProperty(name) || root.getProperty(name).getBoolean();
  const label = (name: string, fallback: string) =>
    (root.hasProperty(name) && root.getPropertyAsString(name)?.trim()) || fallback;
  const controls: UtilityControls = {
    searchVisible: visible("utilitySearchVisible"),
    searchLabel: label("utilitySearchLabel", language === "fr" ? "Rechercher" : "Search"),
    languagesVisible: visible("utilityLanguagesVisible"),
    languagesLabel: label(
      "utilityLanguagesLabel",
      language === "fr" ? "Choisir la langue" : "Choose language",
    ),
  };
  server.render.addCacheDependency({ path: root.getPath() }, renderContext);
  const utilityTranslation = `j:translation_${language}`;
  if (root.hasNode(utilityTranslation))
    server.render.addCacheDependency(
      { path: root.getNode(utilityTranslation).getPath() },
      renderContext,
    );
  const rssPath = ["footer/iconsLeft/rss", "footer/iconsRight/rss"].find((path) =>
    site.hasNode(path),
  );
  const rssNode = rssPath ? site.getNode(rssPath) : undefined;
  if (rssNode) server.render.addCacheDependency({ path: rssNode.getPath() }, renderContext);
  const rssImage = referenceLink(
    () =>
      root.hasProperty("utilityRssImage") &&
      root.getProperty("utilityRssImage").getValue().getNode(),
    (image) => {
      server.render.addCacheDependency({ path: image.getPath() }, renderContext);
      return buildNodeUrl(image);
    },
  );
  const rssLabel = label("utilityRssLabel", language === "fr" ? "Flux RSS" : "RSS feed");
  const rssAddress = root.hasProperty("utilityRssVisible")
    ? root.hasProperty("utilityRssUrl")
      ? root.getPropertyAsString("utilityRssUrl")
      : ""
    : rssNode?.hasProperty("href")
      ? rssNode.getPropertyAsString("href")
      : undefined;
  const safeRssAddress = navigationUrl(rssAddress);
  const rss =
    visible("utilityRssVisible") && (rssNode || root.hasProperty("utilityRssVisible"))
      ? {
          href:
            safeRssAddress && /^(https?:\/\/|\/(?!\/))/i.test(safeRssAddress)
              ? safeRssAddress
              : undefined,
          label: rssLabel,
          pendingLabel: `${rssLabel} — ${language === "fr" ? "bientôt disponible" : "coming soon"}`,
          image: rssImage?.href,
        }
      : undefined;
  const upper = settings?.upperBar
    ? (projectUpperBar(
        settings.upperBar,
        language,
        (id: string, label?: string) => {
          const node = resolveNavigationNode(id);
          if (
            !node ||
            !translated(node) ||
            !(
              node.isNodeType("jnt:page") ||
              node.isNodeType("jnt:nodeLink") ||
              node.isNodeType("jnt:externalLink")
            )
          )
            return;
          if (
            node.hasProperty("j:invalidLanguages") &&
            node
              .getProperty("j:invalidLanguages")
              .getValues()
              .some((value) => value.getString() === language)
          )
            return;
          return referencePage(node, label || text(node, "navUtilityLabel"));
        },
        (id: string) => {
          const image = resolveNavigationNode(id);
          if (!image || !image.isNodeType("jmix:image") || !image.hasPermission("jcr:read")) return;
          server.render.addCacheDependency({ path: image.getPath() }, renderContext);
          return buildNodeUrl(image);
        },
      ) as {
        utilityEntries: UtilityEntry[];
        controls: UtilityControls;
        buttons: NavbarButton[];
        rss: typeof rss;
      })
    : undefined;
  const logo: NavbarLogo = {
    href: buildNodeUrl(root),
    src: buildModuleFileUrl(jahia),
    current: current.getIdentifier() === root.getIdentifier(),
  };
  if (settings?.logo) {
    // Each optional key is added only when set: the Island serializes undefined keys too.
    const image = settings.logo.image ? resolveNavigationNode(settings.logo.image) : undefined;
    if (image && image.isNodeType("jmix:image") && image.hasPermission("jcr:read")) {
      server.render.addCacheDependency({ path: image.getPath() }, renderContext);
      const src = navigationUrl(buildNodeUrl(image));
      if (src) {
        logo.src = src;
        logo.custom = true;
        const size = (name: "j:width" | "j:height") =>
          image.hasProperty(name) && /^[1-9]\d{0,4}$/.test(image.getPropertyAsString(name))
            ? image.getPropertyAsString(name)
            : undefined;
        const width = size("j:width"),
          height = size("j:height");
        if (width && height) {
          logo.width = width;
          logo.height = height;
        }
      }
    }
    const alt = settings.logo.alt[language]?.trim();
    if (alt) logo.alt = alt;
    const label = settings.logo.label[language]?.trim();
    if (label) logo.label = label;
  }
  const invalidLanguages = new Set(
    current.hasProperty("j:invalidLanguages")
      ? current
          .getProperty("j:invalidLanguages")
          .getValues()
          .map((value) => value.getString())
      : [],
  );

  const cacheLanding = (node: JCRNodeWrapper) =>
    server.render.addCacheDependency({ path: node.getPath() }, renderContext);
  const langs = Object.entries(getSiteLocales())
    .filter(() => !isDirectAccessLanding(current, cacheLanding))
    .filter(([language, locale]) => current.hasI18N(locale) && !invalidLanguages.has(language))
    .map(([language, locale]) => ({
      language,
      name: capitalize(locale.getDisplayLanguage(locale)),
      href: buildNodeUrl(current, { language }),
      flag:
        language === "fr"
          ? buildModuleFileUrl(frenchFlag)
          : language === "en"
            ? buildModuleFileUrl(englishFlag)
            : undefined,
    }));
  const rawSearch = renderContext.getRequest().getParameter("search") || "";
  const requestedSearch = rawSearch.trim().length > 0;
  const parsedSearch = searchTerms(rawSearch);
  const searchNodes: JCRNodeWrapper[] = [];
  if (parsedSearch.valid) {
    const session = renderContext.getMainResource().getNode().getSession();
    const query = `
      SELECT * FROM [jmix:mainResource] AS result
      WHERE ISDESCENDANTNODE(result, '${site.getPath().replaceAll("'", "''")}')
      AND CONTAINS(result.*, '${parsedSearch.terms.join(" ")}')
      ORDER BY SCORE(result) DESC
    `;
    const pageSize = 20;
    // Fetch another page only when a direct-access landing was rejected.
    for (let offset = 0; searchNodes.length < pageSize; offset += pageSize) {
      const batch = getNodesByJCRQuery(session, query, pageSize, offset);
      searchNodes.push(...batch.filter((node) => !isDirectAccessLanding(node, cacheLanding)));
      if (batch.length < pageSize) break;
    }
  }
  const searchResults = searchNodes.slice(0, 20).map((node) => {
    server.render.addCacheDependency({ path: node.getPath() }, renderContext);
    return {
      url: buildNodeUrl(node, { language }),
      title: node.getDisplayableName(),
      snippet: node.hasProperty("jcr:description")
        ? node.getPropertyAsString("jcr:description").slice(0, 190)
        : "",
    };
  });
  const search = {
    query: parsedSearch.normalized.slice(0, 120),
    requested: requestedSearch,
    invalid: requestedSearch && !parsedSearch.valid,
    results: searchResults,
  };
  const searchPayload = encodeURIComponent(JSON.stringify(search));

  return (
    <>
      <Island
        component={NavBarClient}
        props={{
          // Menu CTAs
          buttons: upper ? upper.buttons : buttons,
          // This can quickly get out of hand, if there are too many pages in the menu we need
          // to rethink the implementation
          automatic,
          editorPreviewSite:
            root.getSession().getWorkspace().getName() === "default"
              ? site.getSiteKey()
              : undefined,
          entries: automatic
            ? automaticNavigation(root, {
                language,
                translated,
                children: (node) =>
                  getChildNodes(
                    node,
                    -1,
                    0,
                    (child) =>
                      child.isNodeType("jnt:page") ||
                      child.isNodeType("jnt:navMenuText") ||
                      child.isNodeType("jnt:nodeLink") ||
                      child.isNodeType("jnt:externalLink"),
                  ),
                page: (node, label) => {
                  const page = referencePage(node, label);
                  return page ? { ...page, ...itemContent(node) } : undefined;
                },
                settings,
                icon: (choice) => {
                  if (!choice) return;
                  if (choice.kind === "preset")
                    return buildModuleFileUrl(
                      { cms: cmsIcon, dxp: dxpIcon, ai: aiIcon }[choice.name],
                    );
                  try {
                    const image = root.getSession().getNodeByIdentifier(choice.id);
                    if (!image.hasPermission("jcr:read") || !image.isNodeType("jmix:image")) return;
                    server.render.addCacheDependency({ path: image.getPath() }, renderContext);
                    return navigationUrl(buildNodeUrl(image));
                  } catch {
                    // Missing, unpublished or inaccessible images remove only the optional icon.
                    return;
                  }
                },
                resolve: resolveNavigationNode,
                presentation: (node, section) => {
                  const native = panel(node);
                  if (!section?.feature) return native;
                  const feature = section.feature;
                  let link: Page | undefined;
                  if (feature.visible && feature.target) {
                    try {
                      const target = resolveNavigationNode(feature.target);
                      if (target) link = referencePage(target, feature.label[language]);
                    } catch {
                      /* Optional reference. */
                    }
                  }
                  return {
                    ...native,
                    feature: link
                      ? {
                          eyebrow: feature.eyebrow[language],
                          heading: feature.heading[language] || link.title,
                          text: feature.text[language],
                          link,
                        }
                      : undefined,
                  };
                },
                cache: (node) => {
                  server.render.addCacheDependency({ path: node.getPath() }, renderContext);
                  const translation = `j:translation_${language}`;
                  if (node.hasNode(translation))
                    server.render.addCacheDependency(
                      { path: node.getNode(translation).getPath() },
                      renderContext,
                    );
                },
                discoverLabel: (title) => t("navigation.discover", { title }),
              })
            : getEntries(root, current.getIdentifier(), panel, (node) =>
                server.render.addCacheDependency({ path: node.getPath() }, renderContext),
              ),
          utilityEntries: upper ? upper.utilityEntries : utilityEntries,
          controls: upper ? upper.controls : controls,
          rss: upper ? upper.rss : rss,
          langs,
          language,
          search,
          logo,
        }}
      ></Island>
      <span hidden data-jahia-search-payload={searchPayload} />
      {langs.length > 1 && (
        <div
          style={{
            position: "absolute",
            width: "1px",
            height: "1px",
            padding: 0,
            margin: "-1px",
            overflow: "hidden",
            clip: "rect(0,0,0,0)",
            whiteSpace: "nowrap",
            border: 0,
          }}
        >
          {langs.map(({ name, href }) => (
            <a key={href} href={href} tabIndex={-1}>
              {name}
            </a>
          ))}
        </div>
      )}
    </>
  );
}
