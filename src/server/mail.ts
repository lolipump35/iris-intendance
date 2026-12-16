import { Resend } from "resend";
import { entities } from "../config/entities";
import { invoicePdf } from "../lib/invoice-pdf";
import { formatCents } from "../lib/money";
import type { DossierInvoice, DossierRecord } from "./pilotage-store";
import { serverEnv } from "./server-env";

function envValue(name: string): string {
  return serverEnv(name);
}

function client() {
  const key = envValue("RESEND_API_KEY");
  if (!key) throw new Error("RESEND_API_KEY manquant");
  return new Resend(key);
}

/** Expéditeur de tous les messages envoyés aux clients. Le domaine doit être vérifié chez Resend. */
export const clientFromAddress = "Iris Intendance <contact@iris-intendance.fr>";

function fromAddress() {
  return envValue("RESEND_FROM") || clientFromAddress;
}

const testInbox = "music.theory35@gmail.com";

/** Pendant les essais locaux, les messages clients arrivent sur la boîte de test. */
export function invoiceRecipient(clientEmail: string): string {
  return import.meta.env?.DEV ? testInbox : clientEmail;
}

function quoteReference(dossier: DossierRecord): string {
  const year = new Date(dossier.createdAt).getFullYear();
  const slug = dossier.id.replace(/^dos-/, "").replace(/[^a-z0-9]/gi, "").slice(0, 10).toUpperCase();
  return `DV${year}-${slug}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export async function sendInvoiceEmail(dossier: DossierRecord, invoice: DossierInvoice): Promise<void> {
  const entity = entities[invoice.entityId];
  const pdf = invoicePdf(dossier, invoice);
  const name = escapeHtml(dossier.fullName);
  const amount = formatCents(invoice.amountCents);
  const to = invoiceRecipient(dossier.email);
  const trial = to !== dossier.email ? `Essai : le client du dossier est ${dossier.email}.` : "";
  const subject = `Facture ${entity.tradeName} ${invoice.number}`;
  const text = `Bonjour ${dossier.fullName},\n\nVotre facture ${invoice.number} (${entity.tradeName}, ${amount}) est jointe à ce message.\n${trial ? `\n${trial}\n` : ""}\nIris Intendance`;
  const html = `<div style="margin:0;padding:24px;background:#faf5ef;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;">
      <tr><td style="padding:28px 28px 0;">
        <p style="margin:0;font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#b08d57;">${escapeHtml(entity.tradeName)}</p>
        <p style="margin:8px 0 0;font-size:22px;color:#1a3e6e;">Facture ${escapeHtml(invoice.number)}</p>
      </td></tr>
      <tr><td style="padding:16px 28px 28px;font-size:16px;line-height:1.5;">
        <p style="margin:0 0 12px;">Bonjour ${name},</p>
        <p style="margin:0 0 12px;">La facture de ${escapeHtml(entity.tradeName)}, d'un montant de ${escapeHtml(amount)}, est jointe à ce message.</p>
        ${trial ? `<p style="margin:0 0 12px;font-size:13px;color:#5c6470;">${escapeHtml(trial)}</p>` : ""}
        <p style="margin:0;font-size:13px;color:#5c6470;">Iris Intendance</p>
      </td></tr>
    </table>
  </div>`;
  const { error } = await client().emails.send({
    from: fromAddress(),
    replyTo: "contact@iris-intendance.fr",
    to,
    subject,
    text,
    html,
    attachments: [{ filename: `${invoice.number}.pdf`, content: bytesToBase64(pdf) }],
  });
  if (error) throw new Error(error.message);
}

/** Le devis reste émis même si l'e-mail n'est pas parti. */
export async function sendQuoteEmail(dossier: DossierRecord): Promise<{ error?: string }> {
  const lines = (dossier.allocation?.lines ?? []).filter((line) => line.guard !== "BLOQUE" && line.amountCents > 0 && line.entityId);
  const total = formatCents(lines.reduce((sum, line) => sum + line.amountCents, 0) || dossier.indicativeCents);
  const reference = quoteReference(dossier);
  const to = invoiceRecipient(dossier.email);
  const trial = to !== dossier.email ? `Essai : le client du dossier est ${dossier.email}.` : "";
  const textLines = lines
    .map((line) => `- ${line.label}${line.detail ? ` (${line.detail})` : ""} · ${entities[line.entityId!].tradeName} · ${formatCents(line.amountCents)}`)
    .join("\n");
  const htmlLines = lines
    .map(
      (line) =>
        `<li style="margin:0 0 8px;">${escapeHtml(line.label)}${line.detail ? ` (${escapeHtml(line.detail)})` : ""} · ${escapeHtml(entities[line.entityId!].tradeName)} · ${escapeHtml(formatCents(line.amountCents))}</li>`,
    )
    .join("");
  const subject = `Devis ${reference}`;
  const text = `Bonjour ${dossier.fullName},\n\nVotre devis ${reference} pour ${dossier.addressLabel} est prêt.\n\n${textLines}\n\nTotal ${total}.\n${trial ? `\n${trial}\n` : ""}\nIl est aussi dans votre espace client.\n\nIris Intendance`;
  const html = `<div style="margin:0;padding:24px;background:#faf5ef;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;">
      <tr><td style="padding:28px 28px 0;">
        <p style="margin:0;font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#b08d57;">Iris Intendance</p>
        <p style="margin:8px 0 0;font-size:22px;color:#1a3e6e;">Devis ${escapeHtml(reference)}</p>
      </td></tr>
      <tr><td style="padding:16px 28px 28px;font-size:16px;line-height:1.5;">
        <p style="margin:0 0 12px;">Bonjour ${escapeHtml(dossier.fullName)},</p>
        <p style="margin:0 0 12px;">Votre devis pour ${escapeHtml(dossier.addressLabel)} est prêt.</p>
        <ul style="margin:0 0 12px;padding-left:18px;">${htmlLines}</ul>
        <p style="margin:0 0 12px;">Total ${escapeHtml(total)}.</p>
        ${trial ? `<p style="margin:0 0 12px;font-size:13px;color:#5c6470;">${escapeHtml(trial)}</p>` : ""}
        <p style="margin:0 0 12px;">Il est aussi dans votre espace client.</p>
        <p style="margin:0;font-size:13px;color:#5c6470;">Iris Intendance</p>
      </td></tr>
    </table>
  </div>`;
  try {
    const { error } = await client().emails.send({
      from: fromAddress(),
      replyTo: "contact@iris-intendance.fr",
      to,
      subject,
      text,
      html,
    });
    if (error) return { error: error.message };
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Envoi impossible" };
  }
}

export async function sendPaymentLinkEmail(dossier: DossierRecord, url: string, amount: string): Promise<{ error?: string }> {
  try {
    const to = invoiceRecipient(dossier.email);
    const subject = `Lien de paiement — ${dossier.fullName}`;
    const text = `Bonjour ${dossier.fullName},\n\nPour régler votre prestation (${amount}), ouvrez ce lien :\n${url}\n\nIris Intendance`;
    const html = `<div style="margin:0;padding:24px;background:#faf5ef;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;">
        <tr><td style="padding:28px;font-size:16px;line-height:1.5;">
          <p style="margin:0 0 12px;">Bonjour ${escapeHtml(dossier.fullName)},</p>
          <p style="margin:0 0 16px;">Pour régler votre prestation (${escapeHtml(amount)}), utilisez le lien sécurisé Stripe.</p>
          <p style="margin:0 0 16px;"><a href="${escapeHtml(url)}" style="color:#1a3e6e;">Payer ${escapeHtml(amount)}</a></p>
          <p style="margin:0;font-size:13px;color:#5c6470;">Iris Intendance</p>
        </td></tr>
      </table>
    </div>`;
    const { error } = await client().emails.send({
      from: fromAddress(),
      replyTo: "contact@iris-intendance.fr",
      to,
      subject,
      text,
      html,
    });
    if (error) return { error: error.message };
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Envoi impossible" };
  }
}

/** Un e-mail par facture. L'émission reste enregistrée même si l'envoi échoue. */
export async function sendDossierInvoices(dossier: DossierRecord): Promise<{ sent: string[]; error?: string }> {
  const sent: string[] = [];
  try {
    for (const invoice of dossier.invoices) {
      await sendInvoiceEmail(dossier, invoice);
      sent.push(invoice.number);
    }
    return { sent };
  } catch (error) {
    return { sent, error: error instanceof Error ? error.message : "Envoi impossible" };
  }
}
