import prisma from "./prisma";
import { appUrl, sendMail } from "./mailer";

const SUJET_LABEL: Record<string, string> = {
  location: "Recherche d'un bien à louer",
  vente: "Projet d'achat",
  gestion: "Gestion locative / propriétaire",
  quittance: "Quittance ou paiement",
  autre: "Autre demande",
};

const echapper = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

/**
 * Destinataires des alertes agence : CONTACT_EMAIL (liste séparée par des
 * virgules) si défini, sinon tous les comptes administrateurs.
 * L'email de connexion admin sert donc automatiquement de boîte de réception.
 */
export async function destinatairesAgence(): Promise<string[]> {
  const depuisEnv = (process.env.CONTACT_EMAIL ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (depuisEnv.length > 0) return depuisEnv;

  const admins = await prisma.admin.findMany({ select: { email: true } });
  return Array.from(new Set(admins.map((a) => a.email).filter(Boolean)));
}

async function envoyerAuxAdmins(params: {
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  const destinataires = await destinatairesAgence();
  for (const to of destinataires) {
    await sendMail({ to, ...params });
  }
}

/** Message envoyé depuis le formulaire de contact public. */
export async function notifierMessageContact(message: {
  id: number;
  nom: string;
  email: string;
  telephone: string | null;
  sujet: string;
  contenu: string;
}): Promise<void> {
  const reference = `M-${String(message.id).padStart(5, "0")}`;
  const sujet = SUJET_LABEL[message.sujet] ?? message.sujet;
  const lien = `${appUrl()}/admin/messages`;

  try {
    await envoyerAuxAdmins({
      subject: `Nouveau message du site — ${sujet} (${message.nom})`,
      replyTo: message.email,
      text: [
        `Référence : ${reference}`,
        `Nom : ${message.nom}`,
        `Email : ${message.email}`,
        `Téléphone : ${message.telephone ?? "—"}`,
        `Sujet : ${sujet}`,
        "",
        message.contenu,
        "",
        `Traiter dans l'administration : ${lien}`,
      ].join("\n"),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#17312b">
          <h2 style="color:#047857;margin-bottom:4px">Nouveau message du site</h2>
          <p style="font-size:13px;color:#64748b;margin-top:0">Référence ${reference}</p>
          <table style="font-size:14px;border-collapse:collapse">
            <tr><td style="padding:3px 12px 3px 0;color:#64748b">Nom</td><td><strong>${echapper(message.nom)}</strong></td></tr>
            <tr><td style="padding:3px 12px 3px 0;color:#64748b">Email</td><td><a href="mailto:${echapper(message.email)}">${echapper(message.email)}</a></td></tr>
            <tr><td style="padding:3px 12px 3px 0;color:#64748b">Téléphone</td><td>${echapper(message.telephone ?? "—")}</td></tr>
            <tr><td style="padding:3px 12px 3px 0;color:#64748b">Sujet</td><td>${echapper(sujet)}</td></tr>
          </table>
          <div style="margin:18px 0;padding:14px 16px;border-left:3px solid #047857;background:#f0fdf9;white-space:pre-wrap">${echapper(message.contenu)}</div>
          <p><a href="${lien}" style="background:#047857;color:#fff;padding:11px 18px;border-radius:9px;text-decoration:none;display:inline-block">Ouvrir dans l'administration</a></p>
        </div>`,
    });
  } catch {
    // Une erreur d'email ne doit jamais bloquer l'enregistrement du message.
  }
}

/** Message envoyé dans la messagerie interne par un locataire ou un propriétaire. */
export async function notifierMessageInterne(message: {
  conversationId: number;
  conversationSujet: string;
  auteurNom: string;
  auteurRole: string;
  contenu: string;
}): Promise<void> {
  if (message.auteurRole === "admin") return;
  const role = message.auteurRole === "locataire" ? "Locataire" : "Propriétaire";
  const lien = `${appUrl()}/admin/messagerie`;

  try {
    await envoyerAuxAdmins({
      subject: `Nouveau message de ${message.auteurNom} — ${message.conversationSujet}`,
      text: [
        `${role} : ${message.auteurNom}`,
        `Conversation : ${message.conversationSujet}`,
        "",
        message.contenu,
        "",
        `Répondre : ${lien}`,
      ].join("\n"),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#17312b">
          <h2 style="color:#047857;margin-bottom:4px">Nouveau message interne</h2>
          <p style="font-size:13px;color:#64748b;margin-top:0">${echapper(role)} · ${echapper(message.auteurNom)} · ${echapper(message.conversationSujet)}</p>
          <div style="margin:18px 0;padding:14px 16px;border-left:3px solid #047857;background:#f0fdf9;white-space:pre-wrap">${echapper(message.contenu)}</div>
          <p><a href="${lien}" style="background:#047857;color:#fff;padding:11px 18px;border-radius:9px;text-decoration:none;display:inline-block">Répondre dans la messagerie</a></p>
        </div>`,
    });
  } catch {
    // Silencieux : la messagerie reste fonctionnelle même sans email.
  }
}
