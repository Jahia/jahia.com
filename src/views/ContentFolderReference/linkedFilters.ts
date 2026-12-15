interface Filter {
  name: string;
  options: Array<{ id: string; path: string; parentId: string }>;
}
/** Translate an incoming topic into the existing visible filter controls. */
export function linkedTopicFilters(
  filters: Filter[],
  topic: { id: string; path: string } | undefined,
  hierarchy: boolean,
) {
  const result: Record<string, string> = {};
  if (!topic) return result;
  if (hierarchy) {
    const first = filters.find((filter) => filter.name === "filter1");
    const parent = first?.options.find(
      (option) => topic.path === option.path || topic.path.startsWith(option.path + "/"),
    );
    if (parent) result.filter1 = parent.id;
    const child = filters
      .find((filter) => filter.name === "filter2")
      ?.options.find((option) => option.id === topic.id && option.parentId === parent?.id);
    if (child) result.filter2 = child.id;
  } else {
    for (const filter of filters)
      if (filter.options.some((option) => option.id === topic.id)) {
        result[filter.name] = topic.id;
        break;
      }
  }
  return result;
}
