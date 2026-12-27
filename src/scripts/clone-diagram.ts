const idRefAttributes = new Set([
  'aria-activedescendant',
  'aria-controls',
  'aria-describedby',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
  'aria-labelledby',
  'aria-owns',
  'for',
  'headers',
]);

export function cloneDiagram(source: SVGSVGElement, suffix: string): SVGSVGElement | null {
  const clone = source.cloneNode(true);
  if (!(clone instanceof SVGSVGElement)) return null;
  const ids = new Map<string, string>();
  for (const element of [clone, ...clone.querySelectorAll<Element>('[id]')]) {
    const oldId = element.id;
    if (!oldId) continue;
    const newId = `${oldId}-${suffix}`;
    ids.set(oldId, newId);
    element.id = newId;
  }
  for (const element of [clone, ...clone.querySelectorAll<Element>('*')]) {
    for (const attribute of Array.from(element.attributes)) {
      let value = attribute.value
        .replace(/url\(#([^)]+)\)/g, (_match, id: string) => `url(#${ids.get(id) ?? id})`)
        .replace(/^#(.+)$/, (_match, id: string) => `#${ids.get(id) ?? id}`);
      if (idRefAttributes.has(attribute.name)) {
        value = value
          .split(/\s+/)
          .map((id) => ids.get(id) ?? id)
          .join(' ');
      }
      if (value !== attribute.value) element.setAttribute(attribute.name, value);
    }
  }
  return clone;
}
