import nodemailer, { type Transporter } from "nodemailer";

/**
 * Envoi des réponses aux messages depuis la boîte Gmail de l'agence.
 *
 * Nécessite deux variables d'environnement :
 *  - GMAIL_USER          : l'adresse Gmail expéditrice
 *  - GMAIL_APP_PASSWORD  : un « mot de passe d'application » Google (16 caractères)
 *
 * Sans ces variables, la page Messages propose uniquement l'ouverture de Gmail
 * dans le navigateur (lien pré-rempli).
 */
export function gmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim());
}

export function gmailAddress(): string {
  return (process.env.GMAIL_USER ?? "").trim();
}

let transport: Transporter | null = null;

function getTransport(): Transporter | null {
  if (!gmailConfigured()) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: gmailAddress(),
        // Google affiche le mot de passe avec des espaces : on les retire.
        pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s+/g, ""),
      },
    });
  }
  return transport;
}

export async function sendViaGmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const t = getTransport();
  if (!t) return false;
  await t.sendMail({
    from: `"Ahma Immobilier" <${gmailAddress()}>`,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
  return true;
}
