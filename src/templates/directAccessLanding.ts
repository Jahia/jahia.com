import type { JCRNodeWrapper } from "org.jahia.services.content";

/** Section landing pages remain available by URL, without internal discovery links. */
export function isDirectAccessLanding(
  node: JCRNodeWrapper,
  dependency?: (node: JCRNodeWrapper) => void,
): boolean {
  try {
    if (!node.isNodeType("jnt:page")) return false;
    const parent = node.getParent() as JCRNodeWrapper;
    if (!parent.isNodeType("jnt:navMenuText") || !parent.hasProperty("navLandingPage"))
      return false;
    dependency?.(parent);
    const landing = parent.getProperty("navLandingPage").getValue().getNode();
    return landing?.getIdentifier() === node.getIdentifier();
  } catch {
    // Preserve ordinary destinations if an optional reference cannot be resolved.
    return false;
  }
}
