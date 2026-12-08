import { parseToolSheet, type ToolSheet } from "./tool-sheet";

const files = import.meta.glob("../content/outils/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

export function listToolSheets(): ToolSheet[] {
  return Object.entries(files)
    .map(([path, markdown]) => {
      const slug = path.split(/[/\\]/).pop()?.replace(/\.md$/, "") ?? path;
      return parseToolSheet(slug, markdown);
    })
    .sort((left, right) => left.title.localeCompare(right.title, "fr"));
}

export function getToolSheet(slug: string): ToolSheet | undefined {
  return listToolSheets().find((sheet) => sheet.slug === slug);
}
