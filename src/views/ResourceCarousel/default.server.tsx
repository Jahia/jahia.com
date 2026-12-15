import {
  Island,
  jahiaComponent,
  server,
  useServerContext,
} from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Image } from "../../components/Image.jsx";
import { MixinCTA } from "../../mixins/CTA/server.jsx";
import Carousel from "./Carousel.client.jsx";
import { RESOURCE_MODEL } from "./contentModel.js";
import { resourceCandidates, topicalResourceCandidates } from "./candidates.server.js";
import { articleResourceTopics, sanitizeCount, selectResources } from "./selection.server.js";
import type { ResourceCardData, ResourceCarouselProps } from "./types.js";
import classes from "./component.module.css";

const getSiteRoot = (node: JCRNodeWrapper) => {
  const match = node.getPath().match(/^\/sites\/[^/]+/);
  return match?.[0] || "/sites";
};

const nodes = (value?: Array<JCRNodeWrapper | null>) =>
  (value || []).filter((node): node is JCRNodeWrapper => node !== null);

const nodeIds = (value?: Array<JCRNodeWrapper | null>) =>
  nodes(value).map((node) => node.getIdentifier());

export const Card = ({
  item,
  typeLabel,
  locale,
}: {
  item: ResourceCardData;
  typeLabel: string;
  locale: string;
}) => (
  <article className={classes.card} data-carousel-item="">
    <a
      className={classes.cardLink}
      href={item.url}
      data-element-url={item.url}
      data-element-type="link"
      data-element-text={item.title}
      data-element-location="resource_carousel"
      data-element-name={item.id}
    >
      <div className={classes.image}>
        {item.image ? (
          <Image image={item.image} sizes={[360, 720]} />
        ) : (
          <span className={classes.imageFallback}>{typeLabel}</span>
        )}
        <span className={classes.badge}>{typeLabel}</span>
      </div>
      <div className={classes.content}>
        <h3>{item.title}</h3>
        {item.date && (
          <time className={classes.meta} dateTime={item.date}>
            {new Date(item.date).toLocaleDateString(locale)}
          </time>
        )}
        {item.description && <p>{item.description}</p>}
      </div>
    </a>
  </article>
);

interface Presentation {
  className?: string;
  renderHeading?: (title: string, id: string, subtitle?: string) => ReactNode;
  renderItem?: (item: ResourceCardData, fallback: ReactNode) => ReactNode;
}

export function ResourceCarousel({
  presentation,
  ...props
}: ResourceCarouselProps & { presentation?: Presentation }) {
  const { currentNode, mainNode, currentResource, renderContext } = useServerContext();
  const { t } = useTranslation();
  const title = props["jcr:title"] || t("resourceCarousel.defaultTitle");

  if (props.hidden) {
    return renderContext.isEditMode() ? (
      <p className={classes.editorNotice}>{t("resourceCarousel.hiddenInEdit")}</p>
    ) : null;
  }

  const count = sanitizeCount(props.itemCount);
  const mode = props.selectionMode || "automatic";
  const article = mainNode || currentNode;
  const completeFallback = props.completeFallback !== false;
  const automaticTopics = mode === "automatic" ? articleResourceTopics(article) : [];
  let candidates: JCRNodeWrapper[] = [];
  let loadUnfilteredCandidates: (() => JCRNodeWrapper[]) | undefined;
  if (mode !== "manual" || completeFallback) {
    const rootPath = props.sourceRoot?.getPath() || getSiteRoot(article);
    // New and edited candidates both invalidate the same source subtree.
    server.render.addCacheDependency(
      { flushOnPathMatchingRegexp: "\\Q" + rootPath + "\\E(?:/.*)?" },
      renderContext,
    );
    const session = renderContext.getMainResource().getNode().getSession();
    const loadAll = () => resourceCandidates(session, rootPath);
    let topicalCandidates: JCRNodeWrapper[] | undefined;
    try {
      topicalCandidates = topicalResourceCandidates(session, rootPath, automaticTopics);
    } catch {
      // Some repositories may not support reference predicates on both selectors.
    }
    candidates = topicalCandidates ?? loadAll();
    if (topicalCandidates) loadUnfilteredCandidates = loadAll;
  }
  const thematicNodes =
    mode === "filtered"
      ? nodes(props.filteredThemes)
      : mode === "manual"
        ? nodes(props.manualThemes)
        : [];
  const contentTypeNodes =
    mode === "filtered"
      ? nodes(props.filteredContentTypes)
      : mode === "manual"
        ? nodes(props.manualContentTypes)
        : [];
  const legacyNodes =
    mode === "filtered" &&
    props.filteredThemes === undefined &&
    props.filteredContentTypes === undefined
      ? nodes(props.filteredBlogTypes ?? props.clusters)
      : mode === "manual" &&
          props.manualThemes === undefined &&
          props.manualContentTypes === undefined
        ? nodes(props.manualBlogTypes ?? props.clusters)
        : [];
  const manualNodes =
    mode === "manual"
      ? nodes(
          props.selectedContent ??
            props.selectedItems ??
            props.selectedResources ??
            props.manualItems,
        )
      : [];
  const isBlogCarousel = article.isNodeType(RESOURCE_MODEL.blogNodeType);
  const items = selectResources({
    candidates,
    manualNodes,
    currentNode: article,
    count,
    mode,
    automaticTopics,
    loadUnfilteredCandidates,
    thematicIds: nodeIds(thematicNodes),
    contentTypeIds: nodeIds(contentTypeNodes),
    legacyIds: nodeIds(legacyNodes),
    completeFallback,
    minimumItems: props.minimumItems ?? (isBlogCarousel ? 1 : 6),
  });

  const dependencies = [
    article,
    ...automaticTopics,
    ...manualNodes,
    ...thematicNodes,
    ...contentTypeNodes,
    ...legacyNodes,
  ];
  for (const path of new Set(dependencies.map((node) => node.getPath()))) {
    server.render.addCacheDependency({ path }, renderContext);
  }
  for (const topic of automaticTopics) {
    server.render.addCacheDependency(
      { flushOnPathMatchingRegexp: "\\Q" + topic.getPath() + "\\E/.*" },
      renderContext,
    );
  }

  if (items.length === 0) {
    return renderContext.isEditMode() ? (
      <p className={classes.editorNotice}>{t("resourceCarousel.emptyInEdit")}</p>
    ) : null;
  }

  const id = `resource-carousel-${currentNode.getIdentifier()}`;
  const locale = currentResource.getLocale().getLanguage();

  return (
    <section
      className={presentation?.className || classes.section}
      aria-labelledby={id}
      data-theme={props.theme}
      data-bg={props.background}
    >
      <div className={classes.inner}>
        {presentation?.renderHeading ? (
          presentation.renderHeading(title, id, props.subtitle)
        ) : (
          <header className={classes.header}>
            <p className={classes.eyebrow}>{t("resourceCarousel.eyebrow")}</p>
            <h2 id={id}>{title}</h2>
            {props.subtitle && <p className={classes.subtitle}>{props.subtitle}</p>}
          </header>
        )}
        <Island component={Carousel} props={{ itemCount: items.length, labelledBy: id }}>
          {items.map((item) => {
            const fallback = (
              <Card
                key={item.id}
                item={item}
                typeLabel={item.typeLabel || t(`resourceCarousel.types.${item.kind}`)}
                locale={locale}
              />
            );
            return presentation?.renderItem ? presentation.renderItem(item, fallback) : fallback;
          })}
        </Island>
        {props.ctaType && props.ctaType !== "none" && (
          <div className={classes.ctaRow}>
            <MixinCTA cta={props} location="resource_carousel" name={currentNode.getName()} />
          </div>
        )}
      </div>
    </section>
  );
}

jahiaComponent(
  {
    componentType: "view",
    nodeType: "jahiacom:resourceCarousel",
  },
  (props: ResourceCarouselProps) => <ResourceCarousel {...props} />,
);
