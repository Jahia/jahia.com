# Jahia.com Template Set Changelog

## 2.8.1

* Use the last modification date to rank opted-in articles in the main blog listing before pagination.
  Remove obsolete press listing CSS and clarify the historical glossary delivery notes.

## 2.8.0

### New Features

* Simplify jContent forms and manage the navbar from the Site Navigation extension.
  Reduce JCR work for site search and automatic resource carousels.
  Add an Updated checkbox to move a resource up when published and align the resource grid in French and English.
  Keep manual glossary resources and legacy FAQs available, and filter HTML in the Code component.

### Bug Fixes

* Push page metadata to the dataLayer on every page, without waiting for jExperience.

## 2.7.1

* Keep glossary pages available when a term or its URL cannot be resolved during rendering.

## 2.7.0

* Add optional navbar settings: a site logo with its text alternative and the accessible name of its link, a main-bar placement and a name format for the language control, and upper-bar text items with an optional badge image and link. A site without these settings keeps the same markup.

## 2.6.9

* Add optional transparent media logos to press-room cards, with a configurable corner position.

## 2.6.8

* Resolve the author's blog filters when the Authors folder has no directory page configured.

## 2.6.7

* Feature the latest published press-room item regardless of type, using its original card and action.

## 2.6.6

* Use only the selected press card's action in the latest press release section.

## 2.6.5

* Automatically feature the most recent published press release and sort press-room listings by their editorial dates.

## 2.6.4

* Add a rich-text contact section to author profiles, with support for standard HubSpot form embed codes.
  Group author profile fields and put secondary options under Settings in Content Editor.

## 2.6.3

* Restore breadcrumbs on author profiles and omit Resources in the blog and author directory.
  Let editors hide profile link chevrons for each author directory.

## 2.6.2

* Restore author profile links and show expertise topics on directory cards. Shorten the breadcrumb on the blog index and articles.

## 2.6.1

* Honor the explicit author selection and allow the directory and publication counters to use a regular content folder from the current site.

## 2.6.0

* Add author profiles and a directory sourced from Jahia author content, including editable counters, published article topics, profile metadata and a link from the article byline to its author bio. Preserve numeric markers in ordered rich-text lists.

## 2.5.0

* Add an optional automatic navbar and a centralized Navigation du site extension in jContent. Manage page visibility, labels, icons, bold text, branch columns and sibling order, upper-bar links and editorial cards, with an integrated draft preview and publication limited to the navigation configuration. Preserve the previous navbar, existing content hierarchy and the independent Breadcrumb extension.

## 2.4.1

* Show the Breadcrumb extension to users who can access jContent, without requiring write access on the site root to display the menu. Preserve server-side editing and publication permissions. Load the editor integrations through a new script URL to avoid retaining the previous cached bootstrap.

## 2.4.0

* Add an independent Breadcrumb extension with translated labels, a native site page picker and targeted draft/publication. Let editors explicitly choose or remove one parent page per top-level section, without automatic associations. Extend breadcrumbs across the site hierarchy, skip structural groups and keep glossary structured data aligned. Preserve navbar behavior and existing content.

## 2.3.4

* Show only manually selected resources on glossary entries, including legacy published entries with automatic selection enabled. Add an editable switch for navigation category links. Use chevron FAQ cards by default across the site, preserve the classic accordion as an explicit option, and keep FAQ width stable when answers open.

## 2.3.3

* Add selectable chevron and classic FAQ views, and an inset image view for banners such as the G2 badges on the homepage.

## 2.3.2

* Serve the French and English navbar flags through the module stylesheet so Live image rewriting does not send them to Cloudimage.

## 2.3.1

* Hide blog filter parameters from the address bar after results load in published and preview views. Keep the active filters when paging, reloading or returning through browser history, and preserve the page number and article anchor.

## 2.3.0

* Add structured Question/Answer editing and shared FAQ accordions to glossary entries, with manual resource carousels, a blue practical-information callout and index-label DefinedTerm metadata. Provide an opt-in, backed-up migration for legacy FAQ content without publishing drafts or duplicating FAQPage schemas.

  Update Press Room cards with editable PDF downloads, media/source and author fields. Add deliberate mouse-hover opening and optional native landing-page links to the NavBar while preserving keyboard and mobile navigation.

  Keep the first blog listing page URL free of an anchor and use a stable #blog-articles anchor for following pages.

## 2.2.1

* Fix the footer link picker when creating a column by preserving the native editorial link configuration and selection callbacks. Clarify the French and English resource carousel selection labels without changing saved values or content models.

## 2.2.0

* Include the reusable card carousel in the single jahiacom package, preserving the existing site carousel, reusable carousel content types and native Page Builder editing. Simplify the card and resource carousel forms without adding a preview-before-save panel. Offer partner sorting by certification level, region, or strategic/integration partnership, with alphabetical ordering within each group. Keep existing saved sort choices and use strategic partners first for technology directories without an explicit choice. Add French and combined UK/US language icons to the navbar. Preserve existing content and publication behavior; no content migration or additional module installation is required.

## 2.1.0

* Simplify glossary-entry authoring and load resource/related-term suggestions after the article. Keep authored content and legacy properties, validate same-origin suggestion links, isolate guest LIVE memoization with current read-permission checks and publication/cache invalidation, and fall back to direct JCR reads when memoization is unavailable.

* Add an embedded publication integrity runtime that repairs existing publication bookkeeping on jahiacom sites and automatically reconciles the same anomalies after future imports. Preserve drafts, explicit unpublished languages and editorial values. Bound the event queue and progressive audit batches; rotate private metadata-only snapshots with size, count and retention limits. Embed compatible runtime classes and OSGi descriptors in the existing template package, preserving the identity and content-model metadata generated by Jahia. Build and release a single package requiring no additional module installation. Attach the package only to newly created releases whose remote tag matches the built commit, without overwriting existing assets. Hide explicitly unpublished partners from directory previews in the affected language while retaining edit-mode access, with source-folder and translation cache dependencies. Include Java and Node regression tests, a local event-listener integration test and a strictly read-only diagnostic requiring HTTPS outside localhost.

* Add an editable card carousel with 1–8 desktop cards, tablet sizing, spacing, arrows and pagination. Allow image Heroes to retain their second action, add optional Glass surfaces to cards and press resources, and expose press filter visibility/type options without reserving space when all filters are hidden. Preserve existing content definitions and defaults.

## 2.0.1

* Restore backward-compatible CND definitions so the form improvements can be installed over an existing schema with normal Jahia checks. Keep obsolete fields out of simplified forms and read existing legacy values when their replacements have not been edited. Opening or cancelling a form must not save projected values.

  No local content, exports, database dumps or migration tools are included or required for the upgrade. Preserve the target instance's own data; installation is a module update, not a transfer from the development environment.

## 2.0.0

* Add an editable FR/EN Press Room using native Jahia heroes, sections and cards. Add optional localized footer labels and reusable internal/external links, preserving the footer links property and its existing constraints; the footer options require no content migration.

  Simplify Content Editor forms, navigation, partner classification, resource selection and glossary editing. Retire unused properties and readers; these schema removals require the qualified content migration and a backup before upgrading an existing site. Keep the migration tools and restoration archives outside the module.

  Batch guest LIVE glossary resource metadata and reuse bilingual term profiles through a bounded, module-owned cache. Preserve selection rules and current summaries, reread publication/access eligibility, invalidate on repository changes, and fall back to normal JCR reads when caching is unavailable. DEFAULT and authenticated renders bypass these caches.

  Bound recursive braces parsing in build tooling through a maintained Yarn patch for GHSA-vfj7-8cjw-p6xm, with regression tests. No upstream fixed release is available; retain version-scanner and migration caveats in the delivery notes.

## 1.10.2

* Generate localized glossary structured data from the displayed entries and FAQ, using Jahia's default vanity URLs and translation modification dates. Add glossary social metadata, inherit the hub's editable Open Graph image when an entry has none, and show the hub breadcrumb. Automatic related-term and resource selection remains unchanged.

* Resolve the `org.jahia.utils.i18n.Messages` Java class on first use instead of at module load, so a failed lookup no longer leaves a JavaScript engine context without the module's views (intermittent "Une erreur s'est produite lors du rendu du contenu" in jContent). Partner level labels fall back to their English default if the lookup fails.

## 1.10.1

* Display configured icons beside navbar submenu labels on desktop and mobile.

## 1.10.0

* Simplify the two-level navbar and make its upper controls editable from Home. Preserve native footer areas, guard unavailable references, and improve glossary navigation and related-resource carousels.

## 1.9.2

* Move resource card dates below their titles and keep the content-type badge only on the image.

## 1.9.1

* Keep resource listing pagination and filters in tab-scoped session storage. Restore valid selections after reload or returning from an article, clean legacy listing parameters from the URL, and use clean article and breadcrumb links. Preserve filtering when browser storage is unavailable.

## 1.9.0

* Add an editable two-level navigation with utility links, descriptive dropdown panels, mobile navigation and search beside the demo CTA. Keep the header opaque at the top of the page, apply a translucent blurred background after scrolling, and harmonize the breadcrumb and anchor offsets.

  Simplify the blog listing to one featured article followed by filters and the article grid. Preserve manual and legacy selections, and display the editorial update date only when the existing update option is enabled. Remove unused carousel code and dependencies, and reject unsafe navigation URL schemes.

## 1.8.3

* Remove region query parameters from all partner profile links, including directory cards and similar partners, and clean legacy region parameters from the browser address bar. Show every configured location directly on the profile instead of generating region-specific navigation URLs.

## 1.8.2

* Keep partner region selection in the directory without adding partnerRegion to the URL. Preserve regional cards, counts and filtering, and apply existing regional links before removing their parameter while retaining other filters and URL fragments.

## 1.8.1

* Limit automatic glossary links to six complete expressions per page, using only the first eligible occurrence of each target and excluding introductory paragraphs, headings and isolated words. Simplify glossary buttons to native Primary CTAs and hide their obsolete customization fields without changing existing content definitions. Editorial CSV updates remain a separate content migration.

## 1.8.0

* Add glossary editorial author/date fields, index labels, automatic links between terms and support for merged-entry redirects. Improve bilingual resource matching and expose 3/6/9 resource counts plus native Primary/Secondary CTA styles in Content Editor. Simplify entry layouts, correct index-link contrast and sanitize rendered rich text. Existing content is preserved; editorial imports and entry consolidation remain a separate migration.

## 1.7.2

* Ensure French and English blog HTML and OpenGraph titles end with ` - Jahia`. Normalize existing brand separators and duplicate suffixes while preserving editorial wording. Apply the same rule in Content Editor, including manual title edits, without truncating titles or requiring a content migration.

## 1.7.1

* Fix automatic classification and SEO initialization in blog and glossary forms. Ignore field cleanup notifications without cancelling pending analysis and prevent repeated section refreshes from restarting the same calculation. Preserve existing editorial values and manual changes; Meta Keywords remain untouched. No content import or content-model migration is required.

## 1.7.0

* Simplify the glossary index and term pages with a compact configurable hero, a dense searchable list, editable visibility of unused letters, responsive comparison tables and full-width term-specific resources. Automatically select related resources and bilingual related terms while preserving stored legacy fields. Add conservative glossary classification and blog classification/SEO prefilling, generate complete-sentence meta descriptions without filling Meta Keywords, and hide technical taxonomy badges on blog cards. Site content transfers remain separate from module installation.

## 1.6.0

* Add an editable bilingual glossary with alphabetic navigation, client-side filtering, dedicated term pages, related resources and automatic glossary statistics.

## 1.5.2

* Display partner logos and compact rank badges side by side in equal-width columns in the Solution and Technology partner directories.

* Restore saving Partner forms by migrating legacy Partner SEO assignments to the existing native SEO fieldsets, preserving stored SEO values and backing up affected content before migration.

## 1.5.1

* Restore the Partner testimonial and location editors after a module upgrade by loading their registration script from a new asset URL. This prevents an older cached script from leaving the testimonial field displayed as raw JSON. The editor fields and stored content remain unchanged.

## 1.5.0

* Add editable Partner testimonials with a comment, combined attribution and company logo. Keep similar partners in a relevance-ranked carousel with up to three testimonials, and show three fixed partner cards when testimonials require pagination. Harmonize Partner forms and badges, improve logo legibility and carousel accessibility, and add a skip link and main landmark. Preserve legacy content while migrating quotations and filling existing SEO fields in the edit workspace, with meta descriptions limited to 159 characters.

## 1.4.8

* Correct Partner card styling, preserve complete logos, apply amber strategic badges to Solution and Technology partners, and restore translated regional counts. Unify legacy expertise and partner details in the editable What they do field while preserving source content and published data.

## 1.4.7

* Align Partner cards and profiles with the Jahia design system, reorganize the Partner editing form, and safely migrate legacy expertise and summary content in the `jahiacom` edit workspace without overwriting existing editorial copy.

* Restore detailed bilingual content from legacy integration pages into canonical Technology Partner profiles without overwriting existing editorial fields, and keep the strategic status limited to directory cards and filters rather than individual profile metadata.

## 1.4.6

* Migrate Technology Partner classification and SEO metadata and route every directory card to its Partner profile.

## 1.4.5

* Shorten the Technology Partner integration field label in English and French.

## 1.4.4

* Add dedicated Hero subtitle and single-value expertise fields to Partner editing.

## 1.4.3

* Align Partner cards and profiles with the Jahia design system.

## 1.4.2

* Preserve existing Partner profile content when installing the directory refinements.

## 1.4.1

* Refine the Solution and Technology Partner pages with strategic-partner handling, dead-end-free filters, editable bilingual landing blocks, compact branded CTAs, and complete Partner card/profile behavior.

## 1.4.0

* Add complete Solution and Technology Partner directories, responsive filtering, detailed Partner profiles, logos, and the reviewed French and English Partner content migration.

## 1.3.7

* Render and filter mapped Blog, Customer story, and Resource categories even when LIVE editorial assignments have not been migrated yet.

## 1.3.6

* Restore every available mapped category in LIVE even when unpublished taxonomy branches are absent from that workspace.

## 1.3.5

* Complete the LIVE content category migration without allowing unrelated legacy nodes to roll back all mapped category assignments.

## 1.3.4

* Complete the content category migration for preproduction-specific Blog aliases and rerun the transactional restoration with a fresh patch identifier.

## 1.3.3

* Restore reproducible category assignments for Blog, Customer stories, and Resources content, and configure their ListChildren filters from the validated Docker taxonomy.

## 1.3.2

* Optimize Blog category filtering by resolving each article's category references once instead of repeating JCR reads for every filter option.

## 1.3.1

* Fix the 1.3.0 server rendering failure in Advanced filtered list and ListChildren, preserve Blog filter state, and restore stable card layout and cache behavior.

## 1.3.0

* Add reusable category-driven filtering for Jahia content lists, improve Blog discovery and pagination, and align resource cards with the updated interaction design.

## 1.2.1

* Restore the Silver, Gold, and Diamond Partner level selector alongside the shared Integration partner option in Content Editor.

## 1.2.0

* Add the redesigned Blog listing and featured carousel, editable cluster and topic filters, optional updated dates, synchronized navigation and breadcrumbs, secure site search, responsive behavior, shared Partner integration status, and Resource carousel refinements.

## 1.1.10

* Use the combined Partner location field consistently, remove obsolete location child nodes, and include the latest Partner directory, filtering, level, and carousel fixes.

## 1.1.9

* Add the editable Partner directory and profile experience while preserving legacy Partner content and contact areas.

## 1.1.8

* Add optional image credits to Hero, Panel, Testimony, and full-page blog images.

## 1.1.7

* Keep resource carousel pagination available while its server-rendered cards hydrate in the browser.

## 1.1.6

* Restore upgrade compatibility for manual resource carousel selections and migrate them to a page-compatible field.

## 1.1.5

* Include resource pages in carousel queries and manual selection, and calculate pagination from the number of visible cards.

## 1.1.4

* Filter the resource carousel by thematic and content-type categories, and allow editors to manually combine blog entries with resource pages.

## 1.1.3

* Restore the resource carousel on existing blog pages and automatically create an editable carousel for every blog entry.

## 1.1.2

* Flush the blog feed fragment when a new blog entry is published. (#123)

* Make the blog resource carousel editable and adapt its filters to the selected mode.

## 1.1.1

* Stop the blog table of contents before the resource carousel

## 1.1.0

* Add resource carousel to blog posts (#118)

## 1.0.8

* Improved mobile render of full page blog entries. (#115)

## 1.0.7

* Removed GTM script and iframe from Layout, use AddStuff instead.

* Guard against `null` categories in listChildren (#107)

## 1.0.6

* Small render fix in partners view

* Remove url rewrite rules

* Workaround for resource agregator bug

* Add loading="lazy" to all images to prevent automatic <link> insertion

## 1.0.5

* Enable style cache busting on live using `AddResources`

## 1.0.4

* Work around Cloudimage bug (one path being a substring of the other in srcset)

* Display page cover in listing. (#101)

* Fallback to meta description in case blog post summary is not set.

* Remove `contain: paint` on `:root` to allow `position: fixed`

## 1.0.3

* Add hidden language links in NavBar for SEO crawlability

## 1.0.2

* Expose Lottie at `<jahia>/modules/jahiacom/dist/assets/lottie.js`

## 1.0.1

* Add support for script\[nonce] for GTM-injected script

## 1.0.0

Initial release (🎉)
