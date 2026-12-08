import {
  buildNodeUrl,
  getChildNodes,
  Island,
  jahiaComponent,
  Render,
} from "@jahia/javascript-modules-library";
import { glossaryUpdatedLabel, nodeModifiedAt } from "./updatedDate.js";
import Glossary from "./Glossary.client.jsx";
import type { Props } from "./types.js";
import { glossaryEntries, readGlossaryEntry } from "./entries.server.js";

jahiaComponent(
  { componentType: "view", nodeType: "jahiacom:glossary" },
  (
    {
      "jcr:title": title,
      entriesFolder,
      introduction,
      explanation,
      searchLabel,
      searchPlaceholder,
      searchHelp,
      showUnusedLetters,
    }: Props,
    { currentNode, currentResource, renderContext },
  ) => {
    const parent = entriesFolder || currentNode;
    const language = currentResource.getLocale().getLanguage();
    const isEditMode = renderContext.isEditMode();
    const editableNodes = isEditMode
      ? (readGlossaryEntry(parent, language, "read editable entries", () =>
          getChildNodes(parent, -1, 0),
        ) ?? [])
      : [];
    let latestUpdate = 0;
    const entries = glossaryEntries(parent).flatMap((node) => {
      const entry = readGlossaryEntry(node, language, "read directory entry", () => {
        let modifiedAt = nodeModifiedAt(node);
        const translation = "j:translation_" + language;
        if (node.hasNode(translation)) {
          modifiedAt = Math.max(modifiedAt, nodeModifiedAt(node.getNode(translation)));
        }
        const term = {
          id: node.getIdentifier(),
          title:
            node.getPropertyAsString("indexLabel") ||
            node.getPropertyAsString("jcr:title") ||
            node.getName(),
          summary: node.getPropertyAsString("summary") || "",
          aliases: [
            node.getPropertyAsString("jcr:title") || "",
            ...(node.hasProperty("aliases")
              ? Array.from(node.getProperty("aliases").getValues(), (value) => value.getString())
              : []),
          ],
          url:
            readGlossaryEntry(node, language, "build directory link", () => buildNodeUrl(node)) ??
            "",
        };
        latestUpdate = Math.max(latestUpdate, modifiedAt);
        return term;
      });
      return entry ? [entry] : [];
    });
    return (
      <Island
        component={Glossary}
        props={{
          introduction,
          searchLabel,
          searchPlaceholder,
          searchHelp,
          showUnusedLetters: showUnusedLetters === true,
          explanation,
          updatedLabel: glossaryUpdatedLabel(latestUpdate, language),
          id: `glossary-${currentNode.getIdentifier()}`,
          title: title || currentNode.getDisplayableName(),
          entries,
          isEditMode,
        }}
      >
        {editableNodes.map((node) =>
          readGlossaryEntry(node, language, "render editable entry", () =>
            node.isNodeType("jahiacom:glossaryEntry") ? (
              <Render key={node.getIdentifier()} node={node} readOnly />
            ) : null,
          ),
        )}
      </Island>
    );
  },
);
