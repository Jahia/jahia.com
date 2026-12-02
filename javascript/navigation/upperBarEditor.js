import { loadIconImage, loadPreviewReferences } from "./api.js?editor=tabs-2";
const h = (type, props = {}, key = null) => ({
  $$typeof: Symbol.for("react.element"),
  type,
  key: key === null ? null : String(key),
  ref: null,
  props,
  _owner: null,
  _store: {},
});
const PickerContext = ({ value, children }) =>
  h(window.jahia.jcontent.ContentEditorConfigContext.Provider, {
    value,
    children: h(window.jahia.jcontent.ContentEditorContext.Provider, { value, children }),
  });
export async function setupUpperPicker(manager) {
  try {
    const versions = Object.values(window.jahia.webpackShareScopes.default.formik);
    const factory = await (versions.find((entry) => entry.loaded) || versions[0]).get();
    if (manager.alive) manager.setState({ upperFormik: factory().Formik });
  } catch {
    if (manager.alive) manager.setState({ upperPickerError: true });
  }
}
export function changeUpperBar(manager, change) {
  if (manager.state.busy || manager.state.contextChanged) return;
  const settings = structuredClone(manager.state.settings);
  settings.upperBar ||= structuredClone(manager.state.snapshot.upperBar);
  change(settings.upperBar);
  manager.setState({ settings, dirty: true, status: manager.text().dirty, error: "" });
}
/** The logo is a site setting: editing it never activates the upper-bar override. */
export function changeLogo(manager, change) {
  if (manager.state.busy || manager.state.contextChanged) return;
  const settings = structuredClone(manager.state.settings);
  settings.logo ||= { alt: {}, label: {} };
  change(settings.logo);
  if (!settings.logo.image && ![settings.logo.alt, settings.logo.label].some(hasText))
    delete settings.logo;
  manager.setState({ settings, dirty: true, status: manager.text().dirty, error: "" });
}
const hasText = (map) => Object.values(map || {}).some((value) => value.trim());
function chooseLogoImage(manager) {
  chooseImage(manager, manager.state.settings.logo?.image, (uuid) =>
    changeLogo(manager, (logo) => {
      logo.image = uuid;
    }),
  );
}
/** Opens the native image picker; `apply` receives the UUID of a readable jmix:image. */
function chooseImage(manager, current, apply) {
  const t = manager.text(),
    site = manager.state.snapshot.site;
  if (manager.state.busy || manager.state.contextChanged) return;
  if (typeof window.CE_API?.openPicker !== "function") {
    manager.setState({ error: t.pickerUnavailable });
    return;
  }
  const trigger = document.activeElement;
  window.CE_API.openPicker({
    type: "image",
    site,
    lang: manager.state.contentLanguage,
    uilang: String(window.jahia.reduxStore.getState().uilang || "fr").startsWith("fr")
      ? "fr"
      : "en",
    isMultiple: false,
    value: current,
    setValue: async (items) => {
      if (!manager.alive || manager.state.snapshot.site !== site) return;
      try {
        if (!items?.[0]?.uuid) throw Error("IMAGE_UNAVAILABLE");
        const image = await loadIconImage(items[0].uuid, manager.state.contentLanguage);
        if (manager.state.snapshot.site !== site) return;
        manager.setState({
          imagePreviews: { ...manager.state.imagePreviews, [image.uuid]: image },
        });
        apply(image.uuid);
        requestAnimationFrame(() => {
          if (trigger?.isConnected) trigger.focus();
        });
      } catch {
        manager.setState({ error: t.imageUnavailable });
      }
    },
  });
}
/** Returns the loaded preview of an image, and loads it once when it is missing. */
function imagePreview(manager, id) {
  if (!id) return null;
  const image = manager.state.imagePreviews[id];
  manager.requestedImages ||= new Set();
  if (!image && !manager.requestedImages.has(id)) {
    manager.requestedImages.add(id);
    loadIconImage(id, manager.state.contentLanguage)
      .then((preview) => ({ [id]: preview }))
      .catch(() => ({ [id]: { unavailable: true } }))
      .then((result) => {
        if (manager.alive)
          manager.setState({ imagePreviews: { ...manager.state.imagePreviews, ...result } });
      });
  }
  return image || null;
}
function renderLogo(manager) {
  const ui = window.jahia.moonstone,
    t = manager.text(),
    s = manager.state,
    lang = s.contentLanguage,
    logo = s.settings.logo || { alt: {}, label: {} };
  const image = imagePreview(manager, logo.image);
  return [
    h(ui.Typography, { component: "h2", variant: "heading", children: t.logoTitle }, "logo"),
    h(ui.Typography, { component: "p", variant: "body", children: t.logoHelp }, "logo-help"),
    h(
      "div",
      {
        className: "navigationIconPreview",
        children: [
          image?.url ? h("img", { src: image.url, alt: "", height: 32 }, "image") : null,
          h(
            ui.Typography,
            {
              component: "p",
              variant: "body",
              children: image?.unavailable
                ? t.imageUnavailable
                : image?.name || (logo.image ? t.logoLoading : t.logoDefault),
            },
            "name",
          ),
        ],
      },
      "logo-preview",
    ),
    h(
      "div",
      {
        className: "navigationIconActions",
        children: [
          h(
            ui.Button,
            {
              label: t.chooseImage,
              variant: "outlined",
              isDisabled: s.busy || s.contextChanged,
              onClick: () => chooseLogoImage(manager),
            },
            "choose",
          ),
          h(
            ui.Button,
            {
              label: t.logoReset,
              variant: "ghost",
              isDisabled: s.busy || s.contextChanged || !logo.image,
              onClick: () =>
                changeLogo(manager, (next) => {
                  delete next.image;
                }),
            },
            "reset",
          ),
        ],
      },
      "logo-actions",
    ),
    manager.field(
      t.logoAlt,
      logo.alt[lang] || "",
      (value) =>
        changeLogo(manager, (next) => {
          next.alt[lang] = value;
        }),
      { key: "logo-alt" },
    ),
    manager.field(
      t.logoLabel,
      logo.label[lang] || "",
      (value) =>
        changeLogo(manager, (next) => {
          next.label[lang] = value;
        }),
      { key: "logo-label" },
    ),
  ];
}
function pagePicker(manager, key, value, onChange) {
  const ui = window.jahia.moonstone,
    t = manager.text(),
    s = manager.state;
  if (!s.upperFormik)
    return s.upperPickerError
      ? h("p", { role: "alert", children: t.pickerUnavailable })
      : h(ui.Loader, { size: "small" });
  const disabled = s.busy || s.contextChanged;
  const field = {
    name: "upperPage-" + key,
    displayName: t.destination,
    multiple: false,
    mandatory: false,
    readOnly: disabled,
    selectorOptions: [{ name: "type", value: "page" }],
    valueConstraints: [{ displayValue: "jnt:page", value: { string: "jnt:page" } }],
  };
  const resolved = window.jahia.uiExtender.registry
    .get("selectorType", "Picker")
    .resolver(field.selectorOptions, field);
  const selector = {
    ...resolved,
    pickerConfig: {
      ...resolved.pickerConfig,
      pickerDialog: {
        ...resolved.pickerConfig.pickerDialog,
        displayTree: true,
        displaySiteSwitcher: false,
      },
      selectionTable: {
        ...resolved.pickerConfig.selectionTable,
        columns: ["publicationStatus", "name"],
      },
    },
  };
  const editorContext = { site: s.snapshot.site, lang: s.contentLanguage };
  const change = async (uuid) => {
    if (disabled) return;
    if (!uuid) {
      onChange(undefined);
      return;
    }
    const site = manager.state.snapshot.site,
      lang = manager.state.contentLanguage,
      requestId = manager.requestId;
    try {
      const [node] = await loadPreviewReferences(site, [uuid]);
      if (
        !manager.alive ||
        manager.requestId !== requestId ||
        manager.state.snapshot.site !== site ||
        manager.state.contentLanguage !== lang ||
        manager.state.busy ||
        manager.state.contextChanged
      )
        return;
      if (node?.kind !== "jnt:page") throw Error("Invalid page");
      manager.setState({ previewReferences: { ...manager.state.previewReferences, [uuid]: node } });
      onChange(uuid);
    } catch {
      manager.setState({ error: t.upperInvalidPage });
    }
  };
  return h(
    ui.Field,
    {
      label: t.destination,
      children: h(PickerContext, {
        value: editorContext,
        children: h(
          s.upperFormik,
          {
            initialValues: { [field.name]: value || "" },
            enableReinitialize: true,
            onSubmit: () => {},
            children: h(selector.cmp, {
              field,
              value: value || undefined,
              editorContext,
              inputContext: { selectorType: selector, displayActions: false },
              readOnly: disabled,
              onBlur: () => {},
              onChange: change,
            }),
          },
          key + "-" + s.contentLanguage,
        ),
      }),
    },
    "page-" + key,
  );
}
function renderTextBadge(manager, item, update) {
  const ui = window.jahia.moonstone,
    t = manager.text(),
    s = manager.state,
    image = imagePreview(manager, item.image);
  return h(
    "div",
    {
      className: "navigationIconPreview",
      children: [
        image?.url ? h("img", { src: image.url, alt: "", height: 20 }, "image") : null,
        h(
          ui.Typography,
          {
            component: "span",
            variant: "body",
            children: image?.unavailable
              ? t.imageUnavailable
              : image?.name || (item.image ? t.logoLoading : t.upperTextNoImage),
          },
          "name",
        ),
        h(
          ui.Button,
          {
            label: t.chooseImage,
            variant: "outlined",
            isDisabled: s.busy || s.contextChanged,
            onClick: () =>
              chooseImage(manager, item.image, (uuid) =>
                update((row) => {
                  row.image = uuid;
                }),
              ),
          },
          "choose",
        ),
        h(
          ui.Button,
          {
            label: t.upperTextRemoveImage,
            variant: "ghost",
            isDisabled: s.busy || s.contextChanged || !item.image,
            onClick: () =>
              update((row) => {
                delete row.image;
              }),
          },
          "remove",
        ),
      ],
    },
    "badge-" + item.key,
  );
}
export function renderUpperBar(manager) {
  const ui = window.jahia.moonstone,
    t = manager.text(),
    s = manager.state,
    lang = s.contentLanguage;
  const config = s.settings.upperBar || s.snapshot.upperBar;
  const change = (fn) => changeUpperBar(manager, fn);
  const title = (kind) =>
    ({
      internal: t.upperInternal,
      external: t.upperExternal,
      rss: t.upperRss,
      search: t.upperSearch,
      languages: t.upperLanguages,
      text: t.upperText,
    })[kind];
  const action = (label, handler, disabled = false, key = label, accessibleName = label) =>
    h(
      ui.Button,
      {
        label,
        "aria-label": accessibleName,
        "variant": "ghost",
        "isDisabled": disabled || s.busy || s.contextChanged,
        "onClick": handler,
      },
      key,
    );
  const move = (list, index, direction) =>
    change((next) => {
      [next[list][index], next[list][index + direction]] = [
        next[list][index + direction],
        next[list][index],
      ];
    });
  const order = (list, index, name) =>
    h(
      "div",
      {
        "className": "navigationOrderActions",
        "role": "group",
        "aria-label": t.upperOrder + " : " + name,
        "children": [
          action(t.moveUp, () => move(list, index, -1), index === 0, "up", t.moveUp + " : " + name),
          action(
            t.moveDown,
            () => move(list, index, 1),
            index === config[list].length - 1,
            "down",
            t.moveDown + " : " + name,
          ),
        ],
      },
      "order",
    );
  const translatedField = (name, map, update) =>
    manager.field(name, map?.[lang] || "", (value) => change((next) => update(next, value)));
  const known = [
    ...s.snapshot.sections.flatMap(function walk(node) {
      return [node, ...node.children.flatMap(walk)];
    }),
    ...Object.values(s.previewReferences),
  ];
  const nameOf = (item) =>
    item.labels[lang]?.trim() ||
    (item.kind === "internal" && known.find((n) => n.id === item.id)?.[lang]?.["jcr:title"]) ||
    title(item.kind);
  return h("section", {
    className: "navigationPresentation",
    children: [
      ...renderLogo(manager),
      h(ui.Typography, { component: "h2", variant: "heading", children: t.upperLinks }, "links"),
      h(
        "ul",
        {
          className: "navigationBranchList",
          children: config.items.map((item, index) => {
            const name = nameOf(item),
              editing = s.upperEditing === item.key;
            const update = (fn) =>
              change((next) => fn(next.items.find((row) => row.key === item.key)));
            return h(
              "li",
              {
                className: "navigationUpperItem",
                children: [
                  h("div", {
                    className: "navigationPageHeading",
                    children: [
                      manager.check(t.visible + " : " + name, item.visible, (value) =>
                        update((row) => {
                          row.visible = value;
                        }),
                      ),
                      h(ui.Typography, { component: "span", children: name, variant: "body" }),
                      h(ui.Button, {
                        "label": t.customize,
                        "aria-label": t.customize + " : " + name,
                        "aria-expanded": editing,
                        "variant": "ghost",
                        "isDisabled": s.busy || s.contextChanged,
                        "onClick": () =>
                          manager.setState({ upperEditing: editing ? undefined : item.key }),
                      }),
                    ],
                  }),
                  order("items", index, name),
                  editing
                    ? h("div", {
                        className: "navigationInlineEditor",
                        children: [
                          translatedField(t.label, item.labels, (_next, value) => {
                            _next.items.find((row) => row.key === item.key).labels[lang] = value;
                          }),
                          item.kind === "internal"
                            ? pagePicker(manager, item.key, item.id, (uuid) =>
                                update((row) => {
                                  if (uuid) row.id = uuid;
                                  else delete row.id;
                                }),
                              )
                            : null,
                          item.kind === "external"
                            ? manager.field(t.upperAddress, item.url || "", (value) =>
                                update((row) => {
                                  row.url = value.trim();
                                }),
                              )
                            : null,
                          item.kind === "languages"
                            ? translatedField(
                                t.upperLanguagesName,
                                item.nameFormats,
                                (next, value) => {
                                  const row = next.items.find((entry) => entry.key === item.key);
                                  row.nameFormats ||= {};
                                  row.nameFormats[lang] = value;
                                  if (!Object.values(row.nameFormats).some((text) => text.trim()))
                                    delete row.nameFormats;
                                },
                              )
                            : null,
                          item.kind === "languages"
                            ? h(
                                ui.Typography,
                                {
                                  component: "p",
                                  variant: "caption",
                                  children: t.upperLanguagesNameHelp,
                                },
                                "languages-name-help",
                              )
                            : null,
                          item.kind === "text" ? renderTextBadge(manager, item, update) : null,
                          item.kind === "text"
                            ? manager.field(t.upperTextAddress, item.url || "", (value) =>
                                update((row) => {
                                  if (value.trim()) row.url = value.trim();
                                  else delete row.url;
                                }),
                              )
                            : null,
                          item.kind === "languages"
                            ? manager.select(
                                t.upperPlacement,
                                item.placement || "upper",
                                [
                                  ["upper", t.upperTitle],
                                  ["main", t.upperMain],
                                ],
                                (value) =>
                                  update((row) => {
                                    // The default placement is stored as an absent key.
                                    if (value === "main") row.placement = "main";
                                    else delete row.placement;
                                  }),
                              )
                            : null,
                          item.kind === "rss"
                            ? manager.field(t.upperAddress, config.rss.url, (value) =>
                                change((next) => {
                                  next.rss.url = value.trim();
                                }),
                              )
                            : null,
                          action(t.upperRemove + " : " + name, () =>
                            change((next) => {
                              next.items = next.items.filter((row) => row.key !== item.key);
                            }),
                          ),
                        ],
                      })
                    : null,
                ],
              },
              item.key,
            );
          }),
        },
        "items",
      ),
      h(
        "div",
        {
          className: "navigationOrderActions",
          children: [
            ...["internal", "external", "text"].map((kind) =>
              action(
                { internal: t.upperAddPage, external: t.upperAddExternal, text: t.upperAddText }[
                  kind
                ],
                () =>
                  change((next) => {
                    next.items.push({
                      key: crypto.randomUUID(),
                      kind,
                      visible: true,
                      labels: {},
                      ...(kind === "external" ? { url: "" } : {}),
                    });
                    manager.setState({ upperEditing: next.items.at(-1).key });
                  }),
                config.items.length >= 40,
                kind,
              ),
            ),
            ...["search", "languages", "rss"]
              .filter((kind) => !config.items.some((item) => item.kind === kind))
              .map((kind) =>
                action(
                  t.upperAdd + " " + title(kind),
                  () =>
                    change((next) => {
                      next.items.push({
                        key: crypto.randomUUID(),
                        kind,
                        visible: true,
                        labels: {},
                      });
                    }),
                  config.items.length >= 40,
                  kind,
                ),
              ),
          ],
        },
        "add",
      ),
      h(
        ui.Typography,
        { component: "h2", variant: "heading", children: t.upperButtons },
        "buttons",
      ),
      ...config.buttons.map((button, index) => {
        const name =
            button.labels[lang]?.trim() ||
            (button.key === "contact" ? t.upperContact : t.upperDemo),
          editing = s.upperEditing === "button-" + button.key;
        const update = (fn) =>
          change((next) => fn(next.buttons.find((row) => row.key === button.key)));
        return h(
          "div",
          {
            className: "navigationUpperItem",
            children: [
              h("div", {
                className: "navigationPageHeading",
                children: [
                  manager.check(t.visible + " : " + name, button.visible, (value) =>
                    update((row) => {
                      row.visible = value;
                    }),
                  ),
                  h(ui.Typography, { component: "span", variant: "body", children: name }),
                  h(ui.Button, {
                    "label": t.customize,
                    "aria-label": t.customize + " : " + name,
                    "aria-expanded": editing,
                    "variant": "ghost",
                    "isDisabled": s.busy || s.contextChanged,
                    "onClick": () =>
                      manager.setState({
                        upperEditing: editing ? undefined : "button-" + button.key,
                      }),
                  }),
                ],
              }),
              order("buttons", index, name),
              editing
                ? h("div", {
                    className: "navigationInlineEditor",
                    children: [
                      translatedField(t.buttonLabel, button.labels, (next, value) => {
                        next.buttons.find((row) => row.key === button.key).labels[lang] = value;
                      }),
                      pagePicker(
                        manager,
                        "button-" + button.key,
                        button.targets?.[lang] || button.target,
                        (uuid) =>
                          update((row) => {
                            row.targets ||= {};
                            row.targets[lang] = uuid || "";
                            delete row.target;
                          }),
                      ),
                      manager.select(
                        t.upperPlacement,
                        button.placement,
                        [
                          ["upper", t.upperTitle],
                          ["main", t.upperMain],
                        ],
                        (value) =>
                          update((row) => {
                            row.placement = value;
                          }),
                      ),
                      manager.select(
                        t.upperStyle,
                        button.style,
                        [
                          ["primary", t.upperPrimary],
                          ["secondary", t.upperSecondary],
                        ],
                        (value) =>
                          update((row) => {
                            row.style = value;
                          }),
                      ),
                    ],
                  })
                : null,
            ],
          },
          button.key,
        );
      }),
    ],
  });
}
