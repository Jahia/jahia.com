# Jahia glossary

## Current module

The glossary uses the existing Basic page layout, navbar and footer. Compose the
index with the native Hero Without Image using its compact view, followed by
the Glossary component. The compact hero reads the existing theme and background
settings. The previous image and counter cards are no longer part of this layout. The glossary listing itself does not render a
hero or an H1. Keep the page title in the native hero.

Select a content folder using `entriesFolder`. Each `jahiacom:glossaryEntry`
provides a title, summary, aliases, definition, comparison, example and FAQ. The client-side filter searches titles, aliases and
summaries; the alphabet is calculated from the visible entries. Search labels,
placeholder and help text are editable and translated.

## Editorial setup

Create the page under Resources and add its reference to the existing footer
Resources column. Configure the folder with the `jahiacommix:glossaryFolder`
mixin and its `glossaryIndexPage` reference. Entries inherit the nearest configured
ancestor folder; the legacy per-entry `indexPage` remains a compatibility fallback.
Jahia generates term URLs and the breadcrumb. Vanity URLs require separate CMS
configuration and are not created by the module.

The term form keeps the title followed by the system name. Optional section
headings sit beside the rich text they describe. Search settings belong to the
index form. Help and labels are available in French and English; the Content
Editor interface language controls the form labels.

The editor shows saved FAQ fields for the selected translation. An entry with
a rich-text FAQ or referenced questions keeps those controls so contributors
can update the existing FAQ. The structured FAQ editor opens for an empty FAQ
or when structured questions already exist. An existing index reference and a
saved redirect target also remain editable on the entry.

Use three native Cards with `glossaryMetric` set to `entries`, `letters` and
`updated`, pointing at the same `glossaryFolder`. Their titles remain editable
labels. Counts and the latest modification date are calculated from readable,
available translations in the current workspace. Dates use UTC and the page
language. The legacy manual `updatedLabel` is retained but hidden and ignored.
Existing Cards without a glossary metric keep their previous behavior.

Each term uses the site Layout and a common article view with definition,
comparison, example and FAQ. The About this entry
panel is no longer rendered.
References that are missing, inaccessible or unavailable in the current language
are omitted. Publish referenced pages and content along with the entries.

## Local content versus module release

The Docker site currently contains 71 entries in English and French under
`/sites/mySite/contents/glossary`, with its index at
`/sites/mySite/home/resources/glossary`. These JCR contents, media, menu/footer
configuration and editorial enrichments are not embedded in the module package.
They need a separately reviewed content transfer for another environment.
The editorial proposals require marketing review.

`wave1.json` and `wave1.xml` retain the original 30-entry mockup as fixtures, not a
current 71-entry export or a production migration. Do not import them over edited
content. `Preview.tsx`, `navigation-preview.json` and `footer-preview.json` are for
the standalone review only; they are excluded from the published package. The
preview snapshots are not the site's editable navigation configuration.

The ReadingAssistant prototype is not part of this feature or its module package.

## Validation and security review

Run `node --test scripts/test-glossary.mjs scripts/test-glossary-date.mjs`, the
project lint checks and `yarn build` (TypeScript, Vite client/SSR and package).
Validate translated forms, index filtering, links, native metric Cards and term
pages in Jahia after deployment.

An earlier Security Check 0.1.43 report flagged editorial `dangerouslySetInnerHTML`
and dependency alerts against the older 1.5.2 baseline. It is historical evidence,
not a current scan result. Every editorial rich-text field in the current `Entry.tsx`
passes through `sanitizeHtml` at the final render boundary. Regression tests cover
scripts, handlers, unsafe URLs and rich-text preservation. The in-text glossary
catalog is cached for guest LIVE reads with current permission checks and bounded
storage. The audit CLI requires HTTPS outside localhost before sending credentials.
Repeat the dependency/security checks against the release being deployed; no blanket
security certification or exception to an external review is implied.

## Entry resources and links

In Content Editor, open **Links and resources** (**Liens et ressources** in French).
Select published resources in the order their cards should appear. The server
renders the saved selection and skips missing, unreadable or untranslated
references in the current workspace and language. An entry with no eligible
selection has no resource carousel. The separate `autoTermLinks` option controls
automatic glossary links inside editorial text.

### Compatibility with existing entries

The former selection fields, including `autoLinks` and `relatedTerms`, remain in
the JCR model and are hidden in Content Editor. Their stored values are preserved
and do not affect rendering. Entries with a previously saved manual selection
keep that selection and its order. This change requires no content migration.

The legacy `*.suggestions.html` URL returns `{"resources":[],"terms":[]}` with
`noindex` for requests from older HTML still in cache.

### Local verification

Run `yarn test:glossary` for in-text links, manual resource rendering, legacy URL
compatibility and metadata tests. In local Jahia, open FR and EN entries with
and without saved resources. Compare the cards with the order in Content Editor
and verify that the old suggestions URL returns the empty compatibility payload.

To audit multiple entries, set `JAHIA_AUTHORIZATION` or `JAHIA_USER` (in
`username:password` format) for the current process and run the read-only command.

```sh
yarn check:glossary --base-url http://localhost:8081 --site mySite --workspace live
```

The audit flags manual resource blocks without a saved selection, old related-term
lists and references to the retired suggestions URL. It writes its report outside
the repository by default. Its HTTP timing covers the whole response. Measure
cached HTML and authenticated previews separately when comparing timings.

The audit reads shared JCR properties and checks each available FR or EN translation.
For entries included in the audit, the report lists missing and invalid translations
under `skippedTranslations`. It compares FR/EN results for entries available in both
languages.

### In-text glossary cache

The module caches the term catalog for anonymous LIVE requests by site, folder
and language. Entries expire after five minutes, with limits of 2,048 records
and 2,000,000 characters. JCR events in DEFAULT and LIVE invalidate affected
catalogs, including both locations of a moved node. ACL, identity and unknown
global changes clear the cache. Jahia rechecks guest read access before reuse.
The module removes its listeners when it stops or updates. DEFAULT and
authenticated rendering read JCR directly. The cache stores serializable catalog
data and dependency paths.

Disabling automatic in-text links skips building the catalog when the text has
no authored links to resolve. Authored glossary links still use Jahia URLs in
preview.

## Compact layout and preproduction transfer

The index displays dense rows and a search/alphabet toolbar. The shared boolean
`showUnusedLetters` is editable under Alphabetical index in Content Editor.
Missing or false hides empty letters; true shows the complete alphabet with
non-clickable empty letters. Search results update availability in both modes.
Return-to-index links sit beside each letter heading with a 44px target.

Install the official package before transferring the glossary page. The package
does not replace JCR content or apply Docker-only editorial edits. Back up the
preproduction page, inspect the export dependencies, exclude the glossary entry
folder, and reconnect entriesFolder and the folder's glossaryIndexPage to the
existing preproduction nodes. Do not overwrite entries currently being edited.
A page import/publication is separate from module installation. Verify FR/EN
forms, saved resource selections and card order, in-text links and breadcrumbs
afterward.
