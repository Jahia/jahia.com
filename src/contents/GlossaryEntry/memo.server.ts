import { server, useServerContext } from "@jahia/javascript-modules-library";
import type { JCRNodeWrapper } from "org.jahia.services.content";

interface MemoService {
  apply(key: string): string;
  termCatalogMemo(key: string, generation: number, value: string | null): string | null;
}

/** No cache in EDIT, DEFAULT or authenticated renders; no JCR objects are retained. */
export function glossaryMemo() {
  const { currentResource, renderContext } = useServerContext();
  if (
    currentResource.getWorkspace() !== "live" ||
    renderContext.getUser().getUsername() !== "guest"
  )
    return undefined;
  try {
    const bundle = server.osgi.getBundle("jahiacom");
    const filter = `(&(jahiacom.glossary.memo=v1)(jahiacom.glossary.owner=${bundle.getBundleId()}))`;
    let service = server.osgi.getService(
      "java.util.function.Function",
      filter,
    ) as MemoService | null;
    if (!service) {
      // Resolve Java lazily, only in Jahia; Node-based rendering tests use the normal path.
      // @ts-expect-error Java runtime class, absent from the library's declarations.
      const loader = new (Java.type("groovy.lang.GroovyClassLoader"))();
      try {
        const definition = loader.parseClass(
          server.osgi.loadResource(bundle, "META-INF/glossary-memo.groovy", false),
        );
        // @ts-expect-error Java runtime class, absent from the library's declarations.
        const bundleClass = Java.type("org.osgi.framework.Bundle").class;
        definition.getMethod("install", bundleClass).invoke(null, bundle);
      } finally {
        loader.close();
      }
      service = server.osgi.getService("java.util.function.Function", filter) as MemoService | null;
    }
    if (!service) return undefined;
    const generation = String(service.apply("epoch"));
    return { service, generation, valid: () => generation === String(service.apply("epoch")) };
  } catch (error) {
    console.warn("Glossary metadata cache unavailable; using current JCR values", String(error));
    return undefined;
  }
}
type Memo = ReturnType<typeof glossaryMemo>;

/** Shared guest LIVE vocabulary, not linked article HTML or retained JCR nodes. */
export function memoTermCatalog<T>(
  memo: Memo,
  folder: JCRNodeWrapper,
  language: string,
  compute: (depend: (node: JCRNodeWrapper) => void) => T,
): T {
  const { renderContext } = useServerContext();
  const paths = new Set<string>([folder.getPath()]);
  const depend = (node: JCRNodeWrapper) => paths.add(node.getPath());
  const attach = () => {
    for (const path of paths) server.render.addCacheDependency({ path }, renderContext);
  };
  if (memo) {
    try {
      const key = JSON.stringify([renderContext.getSite().getPath(), language, folder.getPath()]);
      const cached = memo.service.termCatalogMemo(key, Number(memo.generation), null);
      if (cached !== null && memo.valid()) {
        const data = JSON.parse(String(cached)) as { terms: T; paths: string[] };
        for (const path of data.paths) paths.add(path);
        attach();
        return data.terms;
      }
      const terms = compute(depend);
      if (memo.valid())
        memo.service.termCatalogMemo(
          key,
          Number(memo.generation),
          JSON.stringify({ terms, paths: [...paths] }),
        );
      attach();
      return terms;
    } catch {
      // Runtime service failure must keep the existing direct JCR rendering path.
    }
  }
  const terms = compute(depend);
  attach();
  return terms;
}
