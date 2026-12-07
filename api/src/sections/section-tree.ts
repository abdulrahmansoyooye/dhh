import type { Section } from '../entities/index.js';

// Small pure helpers for working with nested sections held in memory.
// A teacher has at most a few hundred sections, so loading them all is cheap and keeps this simple.

export const MAX_SECTION_LEVELS = 8;

export type SectionIndex = {
  byId: Map<string, Section>;
  childrenOf: Map<string | null, Section[]>;
};

export function indexSections(sections: Section[]): SectionIndex {
  const byId = new Map<string, Section>();
  const childrenOf = new Map<string | null, Section[]>();
  for (const section of sections) {
    byId.set(section.id, section);
    const siblings = childrenOf.get(section.parentId) ?? [];
    siblings.push(section);
    childrenOf.set(section.parentId, siblings);
  }
  return { byId, childrenOf };
}

// Every section below the given one, at any depth.
export function descendantIds(rootId: string, index: SectionIndex): Set<string> {
  const found = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.pop() as string;
    for (const child of index.childrenOf.get(current) ?? []) {
      if (!found.has(child.id)) {
        found.add(child.id);
        queue.push(child.id);
      }
    }
  }
  return found;
}

// 1 for a top-level section, 2 for its child, and so on.
export function levelOf(sectionId: string, index: SectionIndex): number {
  let level = 1;
  let current = index.byId.get(sectionId);
  // The cap protects against a loop in bad data
  while (current?.parentId && level <= MAX_SECTION_LEVELS + 1) {
    level += 1;
    current = index.byId.get(current.parentId);
  }
  return level;
}

// 1 for a section with no children, 2 if it has children but no grandchildren, and so on.
export function heightOf(sectionId: string, index: SectionIndex): number {
  const children = index.childrenOf.get(sectionId) ?? [];
  if (children.length === 0) return 1;
  return 1 + Math.max(...children.map((child) => heightOf(child.id, index)));
}

export function sortSections(sections: Section[]): Section[] {
  return [...sections].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title),
  );
}