import {
  AbsoluteArea,
  AddResources,
  buildModuleFileUrl,
  useServerContext,
} from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";
import prettyBytes from "pretty-bytes";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import EditorHints from "../components/EditorHints.jsx";
import Breadcrumb from "./Breadcrumb.jsx";
import NavBar from "./NavBar.jsx";
import classes from "./Layout.module.css";

import "@fontsource-variable/plus-jakarta-sans/wght";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "modern-normalize/modern-normalize.css";
import "virtual:uno.css";
import "./global.css";
import "./themes.css";
import { blogMetaTitle } from "../utils/blogMetaTitle.js";
import { glossaryMetadata } from "../contents/GlossaryEntry/metadata.server.js";

import { blogListingSeo } from "../views/ContentFolderReference/blogSeo.server.js";

interface Props {
  "jcr:title": string;
  "jcr:description"?: string;
  "seoKeywords"?: string[];
  "openGraphImage"?: JCRNodeWrapper;
  "htmlTitle"?: string;
  "jsonLd"?: string[];
  "stylesheets"?: Array<JCRNodeWrapper | null>;
  "j:tagList"?: string[];
  "j:defaultCategory"?: Array<JCRNodeWrapper | null>;
  "pageType"?: string;
  "j:lastPublished"?: string;
  "jcr:created"?: string;
  "jcr:lastModified"?: string;
}

/** Places `children` in an html page. */
export const Layout = ({
  props,
  children,
  pageType,
}: {
  props: Props;
  children: ReactNode;
  pageType?: string;
}) => {
  const { currentResource, renderContext, mainNode } = useServerContext();
  const { t } = useTranslation();
  const lang = currentResource.getLocale().getLanguage();

  const {
    "jcr:title": title,
    "htmlTitle": htmlTitle,
    "jcr:description": description,
    "seoKeywords": keywords,
    "openGraphImage": openGraphImage,
    "jsonLd": jsonLd,
    "stylesheets": stylesheets,
  } = props;
  const metadataTitle =
    pageType === "blog_post" ? blogMetaTitle(htmlTitle, title) : htmlTitle || title;
  const blogListing = blogListingSeo();
  const glossary = glossaryMetadata(props, t("breadcrumb.home"));
  const socialImage = glossary?.image || openGraphImage;

  return (
    <html lang={lang}>
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{metadataTitle}</title>
        {blogListing && <link rel="canonical" href={blogListing.canonical} />}
        {blogListing?.filtered && <meta name="robots" content="noindex,follow" />}
        <meta property="og:title" content={metadataTitle} />
        {glossary && (
          <>
            <meta property="og:url" content={glossary.url} />
            <meta property="og:type" content={glossary.type} />
            <meta property="og:locale" content={glossary.locale} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={metadataTitle} />
            {description && <meta name="twitter:description" content={description} />}
            {socialImage && (
              <meta
                name="twitter:image"
                content={socialImage.getAbsoluteUrl(renderContext.getRequest())}
              />
            )}
          </>
        )}
        {description && (
          <>
            <meta name="description" content={description} />
            <meta property="og:description" content={description} />
          </>
        )}
        {keywords && keywords.length > 0 && <meta name="keywords" content={keywords?.join(", ")} />}
        {socialImage && (
          <>
            <meta
              property="og:image"
              content={socialImage.getAbsoluteUrl(renderContext.getRequest())}
            />
            {socialImage.hasProperty("jcr:title") && (
              <meta
                property="og:image:alt"
                content={socialImage.getPropertyAsString("jcr:title")}
              />
            )}
            {socialImage.hasProperty("j:width") && (
              <meta
                property="og:image:width"
                content={socialImage.getPropertyAsString("j:width")}
              />
            )}
            {socialImage.hasProperty("j:height") && (
              <meta
                property="og:image:height"
                content={socialImage.getPropertyAsString("j:height")}
              />
            )}
          </>
        )}
        <AddResources type="css" resources={buildModuleFileUrl("dist/assets/style.css")} />
        {stylesheets
          ?.filter((stylesheet) => stylesheet !== null)
          .map((stylesheet) => (
            <style key={stylesheet.getIdentifier()}>{stylesheet.getPropertyAsString("css")}</style>
          ))}
        {(glossary?.jsonLd || jsonLd)?.map((content) => (
          <script type="application/ld+json" key={content}>
            {content}
          </script>
        ))}
      </head>
      <body>
        <a href="#main-content" className={classes.skipLink}>
          {t("accessibility.skipToContent")}
        </a>
        <script>{
          /* Because WEM does not support registering callbacks before the lib is loaded, we place this here */
          `window.digitalDataOverrides?.push(${JSON.stringify({
            wemInitConfig: { requiredProfileProperties: ["hubspot_visitor_type"] },
          })});window.dataLayer=window.dataLayer||[];window.dataLayer.push(${JSON.stringify(
            /* Page metadata does not depend on WEM, so it is pushed on every page */
            {
              page_type: pageType ?? props.pageType,
              page_tags: props["j:tagList"],
              cluster_name: props["j:defaultCategory"]?.map((category) =>
                category?.getPath().slice("/sites/systemsite/categories/".length),
              ),
              content_language: currentResource.getLocale().toString(),
              publish_date /* [sic] */: props["j:lastPublished"],
              creation_date: props["jcr:created"],
              last_modified_date: props["jcr:lastModified"],
            },
          )});window.wem?._registerCallback(()=>{window.dataLayer.push({user_id:cxs.profileId,visitor_type:cxs.profileProperties?.hubspot_visitor_type,...${JSON.stringify(
            {
              event: "user_data_ready", // Tell GTM we're ready for what's next
            },
          )}})})`
        }</script>
        <EditorHints
          title={"Page SEO checklist:"}
          hints={() => ({
            "Title": htmlTitle || title,
            "Description": description,
            "Keywords": keywords?.join(", "),
            "OpenGraph image":
              socialImage &&
              `${socialImage.getPropertyAsString("jcr:title")} (${socialImage.getPropertyAsString("j:width")}x${socialImage.getPropertyAsString("j:height")}, ${prettyBytes(socialImage.getNode("jcr:content").getProperty("jcr:data").getLength())})`,
            "JSON-LD": (glossary?.jsonLd || jsonLd)?.length,
          })}
        />
        <div className={classes.stickyHeader} data-theme="night" data-jahia-header>
          <NavBar
            site={renderContext.getSite()}
            root={renderContext.getSite().getHome()}
            current={mainNode}
            language={lang}
          />
          <Breadcrumb
            pageType={pageType ?? props.pageType}
            title={title}
            glossaryHub={glossary?.isHub}
          />
        </div>
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <AbsoluteArea
          parent={renderContext.getSite()}
          name="footer"
          nodeType="jahiacom:pageFooter"
        />
      </body>
    </html>
  );
};
