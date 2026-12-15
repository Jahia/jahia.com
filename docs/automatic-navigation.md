# Automatic navbar and centralized editor

The optional automatic navbar projects the existing site tree into three levels
below Home. Pages, menu labels, internal links and external links retain their
ancestry. New top-level sections appear automatically. References remain leaves,
so links cannot create recursive navigation loops. No page is moved or duplicated.

## Editorial entry point

Open **jContent → Extensions → Navigation du site**. This native `adminRoute` uses
the selected site and language, Moonstone controls and the current Jahia session.
Route visibility requires jContent access and the module enabled on the site.
GraphQL independently enforces read, edit and publication permissions. The route
is registered before Moonstone is available; controls are resolved when rendered.
The existing Breadcrumb extension and editor selectors remain independent.

Three tabs centralize the configuration:

- **Arborescence et colonnes**: automatic, selected, direct-link or hidden sections;
  page visibility; translated labels; preset/image icons; normal/bold text; 1–4
  columns; branch and sibling order using Move up / Move down.
- **Liens et encarts**: optional section overview link and editorial card, with
  native Jahia pickers. A page already associated as the section landing page is
  identified separately instead of duplicating it as a normal menu entry.
- **Bandeau supérieur**: internal/external links, tools, translated labels, visibility
  and order, plus the two existing CTA buttons and their native styles/placements.

Manage the navbar through this extension. Content Editor page, menu-group, Home
and site forms omit the former navbar controls. Before switching an existing
site to the extension, carry over any labels, links, icons and presentation
settings still sourced from the old controls. The saved JCR definitions and
read fallbacks support existing sites during that transition.

Parents start collapsed. Collapse all / Expand all only changes the editor display.
Changing a branch's column keeps its descendants with it. Child pages can only be
reordered within their own parent. No drag-and-drop handle is required. New items
follow manually ordered siblings in source order; stale or foreign IDs are ignored.
There are no extra column headings or automatically invented categories in the menu.

Direct-link branches hide their descendants from the navbar without changing the
content tree. A section with a dropdown uses one title/chevron button; it does not
link to a parent page by default. The optional Discover link is independent.

## Draft preview

**Afficher l’aperçu** renders the actual navbar alongside the settings when space
allows, or below them on narrow screens. Desktop and mobile viewports, fullscreen
preview, reload and unsaved label/weight/column changes are supported. The editor
and preview scroll independently on wide layouts.

The frame uses the existing Home page in the default workspace and the same tree
projection and column helper as the public renderer. Links are inert. This is an
editorial preview: anonymous visibility still depends on publication, translations
and permissions, so an unpublished page may appear in the draft preview only.

The same-origin message channel checks parent, frame, token, site and language.
The receiver is disabled in LIVE and standalone pages. Its projection bundle loads
only for an active editor-preview frame. No extra Jahia view or preview content
node is created.

## Storage, compatibility and publication

Settings are stored as versioned JSON on one optional site-scoped
`jahiacom:navigationSettings` node, `/sites/<site>/navigation-settings`.
Opening the editor does not save or activate anything. Without central settings,
the existing navbar and native settings remain in use unless automatic mode was
already explicitly enabled. Existing CND declarations and their constraints remain
unchanged; the new model and optional fields are additive.

**Enregistrer** writes the navigation draft. **Publier la navigation** publishes
only that node, with `publishSubNodes:false` and `includeSubTree:false`. Pages and
other site settings are not republished. Native locks, work-in-progress and
publication permissions are checked for FR/EN; workflows are not bypassed.
Success is reported only after LIVE matches the saved configuration.

Saving rereads the current configuration and rejects a stale draft, offering Reload.
This is optimistic conflict detection, not a server-side atomic lock against two
simultaneous saves. Missing, inaccessible or untranslated destinations are omitted
without removing valid siblings. Optional broken images or references remain safe.

Existing home/site values seed the upper-bar editor without activating an override.
Its first edit stores an optional `upperBar` object in the navigation configuration;
it does not modify existing home/site properties. Without it, native rendering stays
active. The previous navbar renderer remains available through the stored mode.

## Site logo and language placement

The **Bandeau supérieur** tab also contains a **Logo** section. A site that leaves this section empty
shows the Jahia logo, with the alternative text "Jahia" and no link name, as before.

The **Logo** section has three optional settings:

- **Choisir une image**: an image of the site media library. **Revenir au logo Jahia** removes the
  choice.
- **Texte alternatif du logo**: the text alternative of the image, per language. The default value
  is "Jahia".
- **Nom du lien du logo**: the accessible name of the link to Home, per language. Screen readers read
  this name instead of the image, for example "CMS Security by Jahia, accueil".

The configuration stores these settings in an optional `logo` object, next to `sections` and
`upperBar`. A change to the logo does not create the `upperBar` override, so the native upper-bar
values of the home page stay active. The renderer uses an image only when it is a `jmix:image` of the
same site that the visitor can read. Otherwise the Jahia logo stays. When the image node has
`j:width` and `j:height`, the `img` element receives these dimensions, and CSS shows the image at a
height of 2rem.

The **Langues** item of the upper bar has an **Emplacement** setting, with the same two values as
the buttons. **Menu principal** moves the language control from the upper bar to the main bar on
desktop screens, before the buttons. The mobile menu keeps the language links in the same place.
The setting is stored as `placement: "main"` on the `languages` item. The default placement,
**Bandeau supérieur**, is stored as an absent key. The upper bar is hidden when it has no other
visible item.

The **Langues** item also has a **Nom accessible du bouton** field, per language. The renderer
replaces `{code}` with the language code, so "{code}, choisir la langue" gives the name "FR, choisir
la langue". The value is stored in `nameFormats` on the `languages` item. Without a value for the
current language, the button name is the language code, " · " and the label, as before.

## Text items of the upper bar

**Ajouter un texte** adds a reassurance item that is not a link by default, for example "G2 4,4/5 ·
ISO/IEC 27001:2022". A text item has a translated label, an optional badge image of the site media
library and an optional link address. The configuration stores it as an item of kind `text` in
`upperBar.items`, with `labels`, `image` and `url`. A text item follows the order rules of the other
items, and a site can have more than one.

The renderer shows a text item only when it has a label in the current language or in English or
French. The badge image is decorative, so its alternative text is empty, and CSS shows it at a
height of 1.25rem. With a link address, the item is a link with the tracking attributes of the other
upper-bar links. The native `utilityItemsData` property of the home page does not accept a text
item.

## Markup of a site without these settings

The renderer adds a new key to the serialized navbar properties only when a setting is present.
A site can have no `logo` object, no `placement`, no `nameFormats` and no text item. For such a
site, the server sends the same island properties as version 2.6.9, and the markup does not change.

## Code delivery versus site content

The package contains the feature, not the local site's saved selections, columns
or content. Installing it does not import the local 2/3 Solutions configuration,
publish a site or change existing editorial content. Configure another site through
Extensions, or plan a separate Jahia content transfer with valid destination IDs.
Do not copy a configuration containing source-site UUIDs blindly across sites.

The local AI Summary module, llms.txt module, page-hub experiments and unrelated
glossary/footer/press/partner changes are outside this feature.

## Validation

Run `yarn test:navigation`, `yarn test:breadcrumb`, formatting checks, lint, TypeScript,
the full SSR/Vite build and package generation. The versioned application entry
preserves all selectors and Breadcrumb registration from main and adds only the
navigation registration under a new URL to avoid the old bootstrap cache.

For browser checks, compare Extensions' draft preview with the site's LIVE navbar:
branch ancestry, exclusions, column/sibling order, keyboard focus, Escape, mobile
menu and long translated labels. A preview or passing unit suite alone does not
constitute a complete accessibility or visual certification.

Official integration references:

- [Adding settings pages](https://academy.jahia.com/documentation/jahia-cms/jahia-8.2/developer/extending-and-customizing-jahia-ui/adding-settings-pages)
- [Jahia UI stack and Moonstone](https://academy.jahia.com/documentation/jahia-cms/jahia-8.2/developer/extending-and-customizing-jahia-ui/jahia-ui-under-the-hood)
