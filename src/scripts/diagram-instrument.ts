// Dependency illumination for project diagrams.
// Pointing at a node lights the connectors that touch it and the nodes they
// reach; pointing at a connector lights it and both endpoints. Everything is
// cleared when the pointer leaves the figure.

interface InstrumentParts {
  root: HTMLElement;
  nodes: Map<string, Element[]>;
  connectors: Element[];
}

const parts: InstrumentParts[] = [];

const keyOf = (element: Element | null) => {
  if (!element) return null;
  return element.getAttribute('data-node') ?? element.getAttribute('data-connector');
};

const isInside = (element: Element, container: Element) => container.contains(element);

const collect = () => {
  parts.length = 0;
  const roots = document.querySelectorAll<HTMLElement>('.project-visual__root');
  for (const root of roots) {
    const nodes = new Map<string, Element[]>();
    for (const node of root.querySelectorAll('[data-node]')) {
      const key = keyOf(node);
      if (!key) continue;
      const list = nodes.get(key) ?? [];
      list.push(node);
      nodes.set(key, list);
    }
    const connectors = [...root.querySelectorAll('[data-connector]')];
    parts.push({ root, nodes, connectors });
  }
};

const clear = (entry: InstrumentParts) => {
  entry.root.removeAttribute('data-instrument');
  for (const element of entry.root.querySelectorAll('.is-lit')) {
    element.classList.remove('is-lit');
  }
};

const light = (entry: InstrumentParts, keys: Set<string>) => {
  const litConnectors: Element[] = [];
  const litNodes = new Set<string>(keys);

  for (const connector of entry.connectors) {
    const from = connector.getAttribute('data-from');
    const to = connector.getAttribute('data-to');
    if (!from || !to) continue;
    if (!keys.has(from) && !keys.has(to)) continue;
    litNodes.add(from);
    litNodes.add(to);
    litConnectors.push(connector);
  }

  if (litConnectors.length === 0) {
    clear(entry);
    return;
  }

  entry.root.setAttribute('data-instrument', '');
  for (const connector of entry.connectors) connector.classList.remove('is-lit');
  for (const node of entry.root.querySelectorAll('[data-node]')) node.classList.remove('is-lit');

  litConnectors.forEach((connector, index) => {
    connector.classList.add('is-lit');
    (connector as HTMLElement).style.setProperty('--instrument-delay', String(index));
  });
  for (const key of litNodes) {
    for (const node of entry.nodes.get(key) ?? []) node.classList.add('is-lit');
  }
};

const entryFor = (target: Element | null, node: Node | null) => {
  if (!target) return null;
  return parts.find((entry) => isInside(target, entry.root)) ?? null;
};

const handle = (event: Event) => {
  const target = event.target instanceof Element ? event.target : null;
  const entry = entryFor(target, null);
  if (!entry || !target) return;

  if (event.type === 'pointerleave' || event.type === 'pointercancel') {
    clear(entry);
    return;
  }

  const node = target.closest('[data-node]');
  if (node && isInside(node, entry.root)) {
    const key = keyOf(node);
    if (key) light(entry, new Set([key]));
    return;
  }

  const connector = target.closest('[data-connector]');
  if (connector && isInside(connector, entry.root)) {
    const from = connector.getAttribute('data-from');
    const to = connector.getAttribute('data-to');
    light(entry, new Set([from, to].filter((value): value is string => Boolean(value))));
    return;
  }

  clear(entry);
};

export function initDiagramInstrument() {
  collect();
  if (parts.length === 0) return;

  for (const entry of parts) {
    entry.root.addEventListener('pointerover', handle);
    entry.root.addEventListener('pointerleave', handle);
    entry.root.addEventListener('pointercancel', handle);
  }

  window.addEventListener('portfolio-motion-change', () => {
    for (const entry of parts) clear(entry);
  });
}

initDiagramInstrument();
