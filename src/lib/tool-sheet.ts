export interface ToolBullet {
  text: string;
  children: ToolBullet[];
}

export interface ToolPiece {
  kind: "list" | "paragraph" | "image";
  bullets?: ToolBullet[];
  text?: string;
  alt?: string;
  src?: string;
}

export interface ToolBlock {
  title: string;
  pieces: ToolPiece[];
}

export interface ToolRow {
  label: string;
  value: string;
}

export interface ToolSheet {
  slug: string;
  title: string;
  heading: string;
  lede: string;
  summary: string;
  overviewTitle: string;
  overview: ToolPiece[];
  adviceTitle: string;
  advice: ToolBlock[];
  forbiddenTitle: string;
  forbidden: ToolPiece[];
  tableTitle: string;
  tableHeaders: [string, string];
  rows: ToolRow[];
  extras: ToolBlock[];
}

function plain(value: string): string {
  return value.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

export function renderInline(source: string): string {
  const escaped = source
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

export function renderBullets(items: ToolBullet[], className = "tool-list"): string {
  if (items.length === 0) return "";
  const rows = items
    .map((item) => `<li>${renderInline(item.text)}${renderBullets(item.children, className)}</li>`)
    .join("");
  return `<ul class="${className}">${rows}</ul>`;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function safeImageSrc(src: string): string | null {
  const value = src.trim();
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (/^https:\/\//i.test(value)) return value;
  if (/^(?:\.\/)?[\w./-]+$/.test(value) && !value.includes("..")) return value;
  return null;
}

export function renderPieces(pieces: ToolPiece[], listClass = "tool-list"): string {
  return pieces
    .map((piece) => {
      if (piece.kind === "list") return renderBullets(piece.bullets ?? [], listClass);
      if (piece.kind === "image" && piece.src) {
        const caption = piece.alt ? `<figcaption>${renderInline(piece.alt)}</figcaption>` : "";
        return `<figure class="tool-figure"><img src="${escapeAttr(piece.src)}" alt="${escapeAttr(piece.alt ?? "")}" />${caption}</figure>`;
      }
      return `<p class="tool-paragraph">${renderInline(piece.text ?? "")}</p>`;
    })
    .join("");
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

function sectionKind(title: string): "overview" | "advice" | "forbidden" | "table" | "extra" {
  const name = fold(title);
  if (name.includes("ensemble")) return "overview";
  if (name.includes("conseil")) return "advice";
  if (name.includes("interdit") || name.includes("ne pas faire")) return "forbidden";
  if (name.includes("resume") || name.includes("tableau")) return "table";
  return "extra";
}

function parseBullets(source: string): ToolBullet[] {
  const root: ToolBullet[] = [];
  const stack: { indent: number; items: ToolBullet[] }[] = [{ indent: -1, items: root }];
  for (const line of source.split(/\r?\n/)) {
    const match = /^(\s*)[-*]\s+(.*)$/.exec(line);
    if (!match) continue;
    const indent = match[1].replace(/\t/g, "  ").length;
    const item: ToolBullet = { text: match[2].trim(), children: [] };
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    stack[stack.length - 1].items.push(item);
    stack.push({ indent, items: item.children });
  }
  return root;
}

function parsePieces(source: string): ToolPiece[] {
  const pieces: ToolPiece[] = [];
  const bulletBuffer: string[] = [];
  const flush = () => {
    if (bulletBuffer.length === 0) return;
    const bullets = parseBullets(bulletBuffer.join("\n"));
    bulletBuffer.length = 0;
    if (bullets.length > 0) pieces.push({ kind: "list", bullets });
  };
  for (const line of source.split(/\r?\n/)) {
    const image = /^!\[([^\]]*)\]\(([^)]+)\)\s*$/.exec(line.trim());
    if (image) {
      flush();
      const src = safeImageSrc(image[2]);
      if (src) pieces.push({ kind: "image", alt: image[1].trim(), src });
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      bulletBuffer.push(line);
      continue;
    }
    const text = line.trim();
    if (!text || text === "---" || text.startsWith("|")) {
      flush();
      continue;
    }
    flush();
    pieces.push({ kind: "paragraph", text });
  }
  flush();
  return pieces;
}

function parseBlocks(source: string): ToolBlock[] {
  const parts = source.split(/^###\s+/m);
  const blocks: ToolBlock[] = [];
  const lead = parsePieces(parts[0] ?? "");
  if (lead.length > 0) blocks.push({ title: "", pieces: lead });
  for (const part of parts.slice(1)) {
    const [first, ...rest] = part.split(/\r?\n/);
    blocks.push({ title: (first ?? "").trim(), pieces: parsePieces(rest.join("\n")) });
  }
  return blocks;
}

function listBullets(pieces: ToolPiece[]): ToolBullet[] {
  return pieces.find((piece) => piece.kind === "list")?.bullets ?? [];
}

function parseTable(source: string): { headers: [string, string]; rows: ToolRow[] } {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|"));
  const cells = lines.map((line) =>
    line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim()),
  );
  const headerIndex = cells.findIndex((row, index) => {
    const next = cells[index + 1];
    return next?.every((cell) => /^:?-+:?$/.test(cell));
  });
  const header = headerIndex >= 0 ? cells[headerIndex] : ["Critère", "À retenir"];
  const body = cells.filter((row, index) => {
    if (index === headerIndex || index === headerIndex + 1) return false;
    return !row.every((cell) => /^:?-+:?$/.test(cell));
  });
  return {
    headers: [header[0] || "Critère", header[1] || "À retenir"],
    rows: body
      .filter((row) => row[0] && row[1])
      .map((row) => ({ label: row[0], value: row.slice(1).join(" ") })),
  };
}

function summaryFrom(overview: ToolPiece[], rows: ToolRow[]): string {
  const usage = rows.find((row) => fold(plain(row.label)).includes("usage"));
  if (usage) return plain(usage.value);
  const first = listBullets(overview)[0];
  return first ? plain(first.text) : "";
}

export function parseToolSheet(slug: string, markdown: string): ToolSheet {
  const headingMatch = /^#\s+(.+)$/m.exec(markdown);
  const heading = headingMatch?.[1]?.trim() || slug;
  const pieces = heading.split(/\s+[—–-]\s+/);
  const title = pieces[0]?.trim() || heading;
  const lede = pieces.slice(1).join(" — ").trim();
  const body = markdown.replace(/^#\s+.+$/m, "");
  const chunks = body.split(/^##\s+/m).slice(1);

  const sheet: ToolSheet = {
    slug,
    title,
    heading,
    lede,
    summary: "",
    overviewTitle: "Vue d'ensemble",
    overview: [],
    adviceTitle: "Conseils d'utilisation",
    advice: [],
    forbiddenTitle: "Interdits de sécurité",
    forbidden: [],
    tableTitle: "Résumé rapide",
    tableHeaders: ["Critère", "À retenir"],
    rows: [],
    extras: [],
  };

  for (const chunk of chunks) {
    const [rawTitle, ...rest] = chunk.split(/\r?\n/);
    const titleLine = (rawTitle ?? "").trim();
    const section = rest.join("\n");
    const kind = sectionKind(titleLine);
    if (kind === "overview") {
      sheet.overviewTitle = titleLine;
      sheet.overview = parsePieces(section);
    } else if (kind === "advice") {
      sheet.adviceTitle = titleLine || sheet.adviceTitle;
      sheet.advice = parseBlocks(section);
    } else if (kind === "forbidden") {
      sheet.forbiddenTitle = titleLine;
      sheet.forbidden = parsePieces(section);
    } else if (kind === "table") {
      sheet.tableTitle = titleLine || sheet.tableTitle;
      const table = parseTable(section);
      sheet.tableHeaders = table.headers;
      sheet.rows = table.rows;
    } else if (titleLine) {
      sheet.extras.push({ title: titleLine, pieces: parsePieces(section) });
    }
  }

  sheet.summary = summaryFrom(sheet.overview, sheet.rows);
  return sheet;
}
