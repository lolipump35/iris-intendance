import { billingTerms, issuerBlanks } from "../config/legal";
import { entities } from "../config/entities";
import { formatCents } from "./money";
import type { DossierInvoice, DossierRecord } from "../server/pilotage-store";

const winAnsi: Record<string, string> = {
  "€": "\\200",
  "é": "\\351",
  "è": "\\350",
  "ê": "\\352",
  "ë": "\\353",
  "à": "\\340",
  "â": "\\342",
  "ù": "\\371",
  "û": "\\373",
  "ç": "\\347",
  "ô": "\\364",
  "î": "\\356",
  "ï": "\\357",
  "É": "\\311",
  "È": "\\310",
  "À": "\\300",
  "’": "\\222",
  "–": "\\226",
  "—": "\\227",
  "·": "\\267",
  "×": "x",
  " ": "\\240",
  "°": "\\260",
};

const iris = "0.102 0.243 0.431";
const brass = "0.690 0.553 0.341";
const linen = "0.980 0.961 0.937";
const ink = "0.118 0.161 0.227";
const mute = "0.361 0.392 0.439";

function pdfText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    .replace(/[^\x20-\x7e]/g, (char) => winAnsi[char] ?? "?");
}

function wrap(value: string, max: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > max && current) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

class Sheet {
  private commands: string[] = [];

  fill(x: number, y: number, w: number, h: number, rgb: string) {
    this.commands.push(`${rgb} rg\n${x} ${y} ${w} ${h} re\nf`);
  }

  rule(x1: number, y: number, x2: number) {
    this.commands.push(`${brass} RG\n0.6 w\n${x1} ${y} m ${x2} ${y} l S`);
  }

  text(x: number, y: number, size: number, value: string, font: "F1" | "F2", rgb: string) {
    this.commands.push(`BT\n${rgb} rg\n/${font} ${size} Tf\n1 0 0 1 ${x} ${y} Tm\n(${pdfText(value)}) Tj\nET`);
  }

  stream(): string {
    return `${this.commands.join("\n")}\n`;
  }
}

function quantityOf(detail?: string) {
  const match = detail?.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return 1;
  const value = Number(match[1].replace(",", "."));
  return value > 0 ? value : 1;
}

/** Facture A4, une page, couleurs de la charte Iris. */
export function invoicePdf(dossier: DossierRecord, invoice: DossierInvoice): Uint8Array {
  const entity = entities[invoice.entityId];
  const blanks = issuerBlanks[invoice.entityId];
  const page = new Sheet();
  page.fill(0, 782, 595, 60, iris);
  page.text(40, 812, 16, entity.tradeName, "F2", "1 1 1");
  page.text(40, 796, 9, "Micro-entreprise", "F1", "1 1 1");
  page.text(400, 812, 14, "FACTURE", "F2", "1 1 1");
  page.text(400, 796, 9, invoice.number, "F1", "1 1 1");

  page.text(40, 754, 8, "Émetteur", "F2", brass);
  let y = 740;
  for (const line of [
    entity.legalName,
    `SIRET ${entity.siret}`,
    blanks.seatAddress,
    blanks.email,
    blanks.phone,
    `Déclaration SAP ${blanks.sapDeclaration}`,
    `RC Pro ${blanks.rcProNumber}`,
  ]) {
    page.text(40, y, 9, line, "F1", ink);
    y -= 12;
  }

  page.text(320, 754, 8, "Client et chantier", "F2", brass);
  let cy = 740;
  for (const line of [dossier.fullName, dossier.email, dossier.phone, dossier.addressLabel]) {
    page.text(320, cy, 9, line, "F1", ink);
    cy -= 12;
  }

  y = Math.min(y, cy) - 8;
  page.rule(40, y, 555);
  y -= 18;
  page.text(40, y, 9, `Émise le ${invoice.issuedOn}`, "F1", ink);
  page.text(220, y, 9, `Exécution : ${billingTerms.serviceDate}`, "F1", ink);
  page.text(430, y, 9, invoice.status === "PAYEE" ? "Payée" : "À régler", "F2", invoice.status === "PAYEE" ? iris : brass);

  y -= 22;
  page.fill(40, y - 6, 515, 18, linen);
  const headers: [string, number][] = [
    ["Désignation", 48],
    ["Mesure", 230],
    ["Qté", 340],
    ["Prix unitaire", 390],
    ["Total", 470],
    ["Régime", 520],
  ];
  for (const [label, x] of headers) page.text(x, y, 8, label, "F2", iris);

  const rows = (dossier.allocation?.lines ?? []).filter((line) => line.entityId === invoice.entityId && line.guard !== "BLOQUE");
  y -= 20;
  for (const line of rows) {
    const qty = quantityOf(line.detail);
    const unit = Math.round(line.amountCents / qty);
    page.text(48, y, 8, line.label.slice(0, 32), "F1", ink);
    page.text(230, y, 8, (line.detail || "—").slice(0, 22), "F1", mute);
    page.text(340, y, 8, qty.toLocaleString("fr-FR"), "F1", ink);
    page.text(390, y, 8, formatCents(unit), "F1", ink);
    page.text(470, y, 8, formatCents(line.amountCents), "F2", ink);
    page.text(520, y, 8, line.nature === "SAP" ? "SAP" : "Hors-SAP", "F2", line.nature === "SAP" ? iris : brass);
    y -= 16;
  }

  y -= 6;
  page.rule(40, y, 555);
  y -= 16;
  page.text(40, y, 9, `Part SAP ${formatCents(invoice.sapCents)}`, "F1", ink);
  page.text(200, y, 9, `Part Hors-SAP ${formatCents(invoice.nonSapCents)}`, "F1", ink);
  page.text(400, y, 11, `Net à payer ${formatCents(invoice.amountCents)}`, "F2", iris);

  y -= 22;
  page.text(40, y, 8, `IBAN ${blanks.iban}   BIC ${blanks.bic}`, "F1", mute);
  const notes = [billingTerms.vatMention, billingTerms.sapCredit, billingTerms.latePenalty];
  for (const note of notes) {
    for (const row of wrap(note, 110)) {
      y -= 11;
      page.text(40, y, 8, row, "F1", mute);
    }
  }

  const stream = page.stream();
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  objects.forEach((object, index) => {
    offsets.push(new TextEncoder().encode(body).length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = new TextEncoder().encode(body).length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (const offset of offsets.slice(1)) body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(body);
}
