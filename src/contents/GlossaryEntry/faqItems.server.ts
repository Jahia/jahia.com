import type { JCRNodeWrapper } from "org.jahia.services.content";
import { parseFaqData, richTextPlainText, type FaqItem } from "./faqItems.js";
import { sanitizeHtml } from "./sanitizeHtml.js";

/** Resolve the same translated FAQ for the visible article and its structured data. */
export function selectedFaqItems(
  entry: JCRNodeWrapper,
  locale: Parameters<JCRNodeWrapper["hasI18N"]>[0],
  depend: (node: JCRNodeWrapper) => void,
): FaqItem[] {
  const inline = parseFaqData(
    entry.hasProperty("faqData") ? entry.getPropertyAsString("faqData") : undefined,
  );
  if (inline.length || !entry.hasProperty("faqItems")) return inline;

  const language = locale.getLanguage();
  const translationName = `j:translation_${language}`;
  const items: FaqItem[] = [];
  const seen = new Set<string>();
  for (const value of entry.getProperty("faqItems").getValues()) {
    try {
      const questionNode = value.getNode();
      if (!questionNode) continue;
      depend(questionNode);
      if (
        !questionNode.isNodeType("jahiacom:glossaryQuestion") ||
        !questionNode.hasPermission("jcr:read") ||
        !questionNode.hasI18N(locale)
      )
        continue;
      if (questionNode.hasNode(translationName)) {
        const translation = questionNode.getNode(translationName);
        depend(translation);
        if (!translation.hasPermission("jcr:read")) continue;
      }
      if (
        questionNode.hasProperty("j:invalidLanguages") &&
        Array.from(questionNode.getProperty("j:invalidLanguages").getValues()).some(
          (invalid) => invalid.getString() === language,
        )
      )
        continue;

      const key = questionNode.getIdentifier();
      if (seen.has(key)) continue;
      const question = (questionNode.getPropertyAsString("jcr:title") || "").trim();
      const html = sanitizeHtml(questionNode.getPropertyAsString("answer") || "");
      if (!question || !richTextPlainText(html)) continue;
      seen.add(key);
      items.push({ key, question, html });
    } catch {
      // Weak references can point to deleted or inaccessible questions.
    }
  }
  return items;
}
