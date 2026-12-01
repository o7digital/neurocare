export function fieldZone(field) {
  return (
    field?.zone ||
    (field?.kind === "image" || field?.kind === "alt" ? "media" : "text")
  );
}

export function changesSeo(page, edit, previous = page.draft || {}) {
  if (
    edit.seo &&
    Object.entries(edit.seo).some(
      ([key, value]) => value !== previous.seo?.[key],
    )
  )
    return true;
  return Object.entries(edit.values || {}).some(([id, value]) => {
    const field = page.catalog.find((item) => item.id === id);
    return (
      fieldZone(field) === "seo" &&
      value !== (previous.values?.[id] ?? field.source)
    );
  });
}
