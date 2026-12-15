import type { JCRNodeWrapper } from "org.jahia.services.content";

export interface EntryResource {
  id: string;
  title: string;
  url: string;
  kind: string;
  description?: string;
}

export interface Props {
  "resources"?: Array<JCRNodeWrapper | null>;
  "indexLabel"?: string;
  "editorialDate"?: string;
  "autoTermLinks"?: boolean;
  "mergedInto"?: JCRNodeWrapper;
  "indexPage"?: JCRNodeWrapper;
  "jcr:title"?: string;
  "summary": string;
  "aliases"?: string[];
  "body"?: string;
  "definitionTitle"?: string;
  "exampleTitle"?: string;
  "example"?: string;
  "faq"?: string;
  "faqData"?: string;
  "faqView"?: "cards" | "classic";
  "comparisonTitle"?: string;
  "comparison"?: string;
}
