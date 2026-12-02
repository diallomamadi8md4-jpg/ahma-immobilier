import { Mail, Phone, Inbox, Send, ExternalLink, AlertTriangle, CheckCircle2, Settings } from "lucide-react";
import prisma from "@/lib/prisma";
import { PageHeader } from "@/components/admin/page-header";
import { repondreMessageAction, setMessageStatutAction } from "@/actions";
import { gmailAddress, gmailConfigured } from "@/lib/gmail";
import { cn, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUTS: Record<string, { label: string; cls: string }> = {
  nouveau: { label: "Nouveau", cls: "bg-gold-50 text-gold-700 dark:bg-gold-500/15 dark:text-gold-300" },
  traite: { label: "Traité", cls: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  archive: { label: "Archivé", cls: "bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300" },
};

const SUJETS: Record<string, string> = {
  location: "Recherche de location", vente: "Achat", gestion: "Gestion locative",
  quittance: "Quittance / paiement", autre: "Autre",
};

const SUJETS_EMAIL: Record<string, string> = {
  location: "Recherche d'un bien à louer", vente: "Projet d'achat",
  gestion: "Gestion locative / propriétaire", quittance: "Quittance ou paiement",
  autre: "Votre demande",
};

const AVIS: Record<string, { ton: "ok" | "erreur" | "info"; texte: string }> = {
  ok: { ton: "ok", texte: "Votre réponse a bien été envoyée au client." },
  vide: { ton: "erreur", texte: "Écrivez votre réponse avant d'envoyer." },
  echec: { ton: "erreur", texte: "L'envoi a échoué. Vérifiez l'adresse Gmail et le mot de passe d'application." },
  "non-configure": { ton: "info", texte: "L'envoi direct n'est pas encore configuré (variables GMAIL_USER et GMAIL_APP_PASSWORD absentes)." },
  erreur: { ton: "erreur", texte: "Message introuvable. Rechargez la page et réessayez." },
};

function gmailComposeUrl(message: { email: string; nom: string; sujet: string; contenu: string }): string {
  const sujet = SUJETS_EMAIL[message.sujet] ?? message.sujet;
  const body = [
    `Bonjour ${message.nom},`,
    "",
    "",
    "Bien cordialement,",
    "Ahma Immobilier",
    "",
    "--- Votre message d'origine ---",
    message.contenu,
  ].join("\n");
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: message.email,
    su: `Re: ${sujet} — Ahma Immobilier`,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export default async function MessagesPage({
  searchParams,
}: {
  searchParams?: { envoi?: string };
}) {
  const messages = await prisma.message.findMany({ orderBy: { createdAt: "desc" } });
  const avis = searchParams?.envoi ? AVIS[searchParams.envoi] : undefined;

  return (
    <>
      <PageHeader title="Messages" subtitle={`${messages.length} message${messages.length > 1 ? "s" : ""} reçu${messages.length > 1 ? "s" : ""}`} />

      {avis && (
        <div
          className={cn(
            "mb-4 flex items-start gap-3 rounded-xl border p-4 text-sm",
            avis.ton === "ok" && "border-brand-200 bg-brand-50 text-brand-800",
            avis.ton === "erreur" && "border-red-200 bg-red-50 text-red-800",
            avis.ton === "info" && "border-gold-200 bg-gold-50 text-gold-800"
          )}
        >
          {avis.ton === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : avis.ton === "info" ? <Settings className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{avis.texte}</span>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-20 text-center">
          <Inbox className="h-10 w-10 text-ink-300" />
          <p className="font-semibold text-ink-800 dark:text-ink-100">Aucun message pour le moment</p>
          <p className="max-w-md text-sm text-ink-400">Les messages du formulaire de contact apparaîtront ici.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((m) => {
            const meta = STATUTS[m.statut] ?? STATUTS.nouveau;
            return (
              <div key={m.id} id={`m-${m.id}`} className="card scroll-mt-24 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", meta.cls)}>{meta.label}</span>
                      <span className="text-xs text-ink-400">M-{String(m.id).padStart(5, "0")} · {formatDate(m.createdAt)}</span>
                    </div>
                    <h2 className="mt-2 font-display text-lg font-bold text-ink-900 dark:text-white">
                      {SUJETS[m.sujet] ?? m.sujet} — {m.nom}
                    </h2>
                    <div className="mt-1 flex flex-wrap gap-4 text-xs text-ink-500 dark:text-ink-400">
                      <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {m.email}</span>
                      {m.telephone && <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {m.telephone}</span>}
                    </div>
                  </div>
                  <form action={setMessageStatutAction} className="flex items-center gap-2">
                    <input type="hidden" name="messageId" value={m.id} />
                    <select name="statut" defaultValue={m.statut} className="input-base w-auto py-1.5 text-xs" aria-label="Statut du message">
                      {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                    <button type="submit" className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">Enregistrer</button>
                  </form>
                </div>

                <p className="mt-4 whitespace-pre-line rounded-xl bg-surface-2 p-4 text-sm text-ink-600 dark:text-ink-300">{m.contenu}</p>

                {m.reponse && (
                  <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Réponse envoyée le {formatDate(m.repondueLe)}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm text-brand-900">{m.reponse}</p>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <a
                    href={gmailComposeUrl(m)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Répondre avec Gmail
                  </a>
                  <a
                    href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${SUJETS_EMAIL[m.sujet] ?? m.sujet} — Ahma Immobilier`)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" /> Ouvrir mon application mail
                  </a>
                </div>

                <details className="mt-4 rounded-xl border border-ink-100 bg-surface-2/60 p-4">
                  <summary className="cursor-pointer select-none text-xs font-semibold text-brand-700">
                    Répondre directement depuis l&apos;administration
                  </summary>
                  <form action={repondreMessageAction} className="mt-3 space-y-2">
                    <input type="hidden" name="messageId" value={m.id} />
                    <textarea
                      name="reponse"
                      required
                      minLength={2}
                      rows={5}
                      className="input-base w-full"
                      placeholder={`Bonjour ${m.nom},\n\n…`}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {gmailConfigured() ? `Envoyer depuis ${gmailAddress()}` : "Envoyer la réponse"}
                      </button>
                      <span className="text-xs text-ink-400">
                        {gmailConfigured()
                          ? "L'email part de votre Gmail et arrive directement chez le client."
                          : "Envoi direct indisponible : configurez GMAIL_USER et GMAIL_APP_PASSWORD."}
                      </span>
                    </div>
                  </form>
                </details>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
