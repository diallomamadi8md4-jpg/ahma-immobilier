"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { destroySession, getSession } from "@/lib/session";
import prisma from "@/lib/prisma";
import { parseArray } from "@/lib/utils";
import { notifyNouveauxBiens } from "@/lib/alertes";
import { SITE_TEXTES, getParametresDefaut } from "@/lib/contenus";
import { gmailConfigured, sendViaGmail } from "@/lib/gmail";

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}

// ---------- Helpers ----------
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function num(f: FormData, k: string): number | null {
  const v = f.get(k);
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function dateOrNow(f: FormData, k: string): Date {
  const v = str(f, k);
  const d = v ? new Date(v) : new Date();
  return isNaN(d.getTime()) ? new Date() : d;
}

/** Équipements cochés dans la liste gérée + saisie libre éventuelle. */
function equipementsFromForm(f: FormData): string[] {
  const coches = f.getAll("equipements").map((v) => String(v).trim()).filter(Boolean);
  const libres = str(f, "equipementsAutres")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...coches, ...libres]));
}

// ---------- Biens ----------
const DEFAULT_PHOTOS: Record<string, string[]> = {
  villa: ["/images/properties/villa-moderne.webp"],
  appartement: ["/images/properties/interieur-appartement.webp"],
  bureau: ["/images/properties/bureau-studio.webp"],
  terrain: ["/images/properties/terrain-vert.webp"],
  commerce: ["/images/properties/commerce-vitrine.webp"],
  magasin: ["/images/properties/commerce-vitrine.webp"],
};

export async function createBienAction(formData: FormData) {
  const proprietaireId = num(formData, "proprietaireId");
  if (proprietaireId) {
    const proprietaire = await prisma.proprietaire.findUnique({ where: { id: proprietaireId } });
    if (!proprietaire) throw new Error("Le propriétaire sélectionné n'existe pas.");
  }

  const equipements = equipementsFromForm(formData);

  const bien = await prisma.bien.create({
    data: {
      titre: str(formData, "titre"),
      type: str(formData, "type") || "appartement",
      statut: str(formData, "statut") || "disponible",
      quartier: str(formData, "quartier"),
      adresse: str(formData, "adresse") || null,
      superficie: num(formData, "superficie") ?? 0,
      nbChambres: num(formData, "nbChambres"),
      nbSallesDeBain: num(formData, "nbSallesDeBain"),
      etage: num(formData, "etage"),
      description: str(formData, "description") || null,
      loyer: num(formData, "loyer"),
      prixVente: num(formData, "prixVente"),
      caution: num(formData, "caution"),
      equipements: JSON.stringify(equipements),
      photos: JSON.stringify(DEFAULT_PHOTOS[str(formData, "type")] ?? []),
      accent: str(formData, "accent") || "emerald",
      proprietaireId: proprietaireId ?? undefined,
    },
  });
  await notifyNouveauxBiens(bien);
  revalidatePath("/admin/biens");
  redirect("/admin/biens");
}

export async function updateBienStatutAction(id: number, statut: string) {
  const bien = await prisma.bien.update({ where: { id }, data: { statut } });
  if (statut === "disponible") await notifyNouveauxBiens(bien);
  revalidatePath("/admin/biens");
  revalidatePath(`/admin/biens/${id}`);
}

// ---------- Locataires ----------
export async function createLocataireAction(formData: FormData) {
  await prisma.locataire.create({
    data: {
      nom: str(formData, "nom"),
      prenom: str(formData, "prenom") || null,
      email: str(formData, "email") || null,
      telephone: str(formData, "telephone") || null,
      adresse: str(formData, "adresse") || null,
      profession: str(formData, "profession") || null,
      typePiece: str(formData, "typePiece") || null,
      numeroPiece: str(formData, "numeroPiece") || null,
    },
  });
  revalidatePath("/admin/locataires");
  redirect("/admin/locataires");
}

// ---------- Propriétaires ----------
export async function createProprietaireAction(formData: FormData) {
  await prisma.proprietaire.create({
    data: {
      nom: str(formData, "nom"),
      prenom: str(formData, "prenom") || null,
      email: str(formData, "email") || null,
      telephone: str(formData, "telephone") || null,
      typePersonne: str(formData, "typePersonne") || "physique",
      societe: str(formData, "societe") || null,
      adresse: str(formData, "adresse") || null,
      typePiece: str(formData, "typePiece") || null,
      numeroPiece: str(formData, "numeroPiece") || null,
    },
  });
  revalidatePath("/admin/proprietaires");
  redirect("/admin/proprietaires");
}

// ---------- Contrats ----------
export async function createContratAction(formData: FormData) {
  const bienId = num(formData, "bienId");
  const locataireId = num(formData, "locataireId");
  const statut = str(formData, "statut") || "actif";

  if (!bienId || !locataireId) throw new Error("Sélectionnez un bien et un locataire.");
  const [bien, locataire] = await Promise.all([
    prisma.bien.findUnique({ where: { id: bienId } }),
    prisma.locataire.findUnique({ where: { id: locataireId } }),
  ]);
  if (!bien || !locataire) throw new Error("Le bien ou le locataire sélectionné n'existe pas.");

  const contrat = await prisma.contrat.create({
    data: {
      bienId,
      locataireId,
      dateDebut: dateOrNow(formData, "dateDebut"),
      dateFin: dateOrNow(formData, "dateFin"),
      loyerMensuel: num(formData, "loyerMensuel") ?? 0,
      caution: num(formData, "caution"),
      depot: num(formData, "depot"),
      frequence: str(formData, "frequence") || "mensuel",
      statut,
      notes: str(formData, "notes") || null,
    },
  });

  // Synchroniser le statut du bien
  if (contrat.bienId) {
    const newStatut = statut === "actif" ? "loue" : statut === "a_venir" ? "reserve" : undefined;
    if (newStatut) await prisma.bien.update({ where: { id: contrat.bienId }, data: { statut: newStatut } });
  }

  revalidatePath("/admin/contrats");
  revalidatePath("/admin/biens");
  redirect("/admin/contrats");
}

// ---------- Paiements ----------
export async function createPaiementAction(formData: FormData) {
  const contratId = num(formData, "contratId");
  const contrat = contratId ? await prisma.contrat.findUnique({ where: { id: contratId } }) : null;
  if (!contrat) {
    revalidatePath("/admin/paiements");
    redirect("/admin/paiements");
  }

  await prisma.paiement.create({
    data: {
      contratId: contrat.id,
      locataireId: contrat.locataireId,
      bienId: contrat.bienId,
      montant: num(formData, "montant") ?? contrat.loyerMensuel,
      datePaiement: dateOrNow(formData, "datePaiement"),
      moisConcerne: str(formData, "moisConcerne") || new Date().toISOString().slice(0, 7),
      methode: str(formData, "methode") || "especes",
      statut: str(formData, "statut") || "paye",
      reference: str(formData, "reference") || null,
    },
  });
  revalidatePath("/admin/paiements");
  revalidatePath("/admin");
  redirect("/admin/paiements");
}

export async function updatePaiementStatutAction(id: number, statut: string) {
  await prisma.paiement.update({ where: { id }, data: { statut } });
  revalidatePath("/admin/paiements");
  revalidatePath("/admin");
}

// ---------- Photos des biens ----------
function revalidateBien(bienId: number) {
  revalidatePath(`/admin/biens/${bienId}`);
  revalidatePath("/admin/biens");
  revalidatePath("/biens");
  revalidatePath(`/biens/${bienId}`);
  revalidatePath("/");
}

export async function addBienPhotosAction(bienId: number, formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");
  const files = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) {
    revalidateBien(bienId);
    return;
  }
  const bien = await prisma.bien.findUnique({ where: { id: bienId } });
  const existing = parseArray(bien?.photos);
  const saved: string[] = [];
  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
    const upload = await prisma.photoUpload.create({
      data: {
        bienId,
        contentType: file.type,
        data: Buffer.from(await file.arrayBuffer()),
      },
    });
    saved.push(`/api/photos/${upload.id}`);
  }
  if (saved.length) {
    await prisma.bien.update({
      where: { id: bienId },
      data: { photos: JSON.stringify([...existing, ...saved]) },
    });
  }
  revalidateBien(bienId);
}

export async function removeBienPhotoAction(bienId: number, index: number) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");
  const bien = await prisma.bien.findUnique({ where: { id: bienId } });
  const photos = parseArray(bien?.photos);
  if (index < 0 || index >= photos.length) return;
  const [removed] = photos.splice(index, 1);
  await prisma.bien.update({ where: { id: bienId }, data: { photos: JSON.stringify(photos) } });
  if (removed?.startsWith("/api/photos/")) {
    const photoId = Number(removed.split("/").pop());
    if (Number.isInteger(photoId)) {
      await prisma.photoUpload.deleteMany({ where: { id: photoId, bienId } });
    }
  }
  revalidateBien(bienId);
}

export async function setBienCoverAction(bienId: number, index: number) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");
  const bien = await prisma.bien.findUnique({ where: { id: bienId } });
  const photos = parseArray(bien?.photos);
  if (index <= 0 || index >= photos.length) return;
  const [moved] = photos.splice(index, 1);
  photos.unshift(moved);
  await prisma.bien.update({ where: { id: bienId }, data: { photos: JSON.stringify(photos) } });
  revalidateBien(bienId);
}

// ---------- Demandes de visite ----------
export async function setVisiteStatutAction(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");

  const id = num(formData, "visiteId");
  const statut = str(formData, "statut");
  if (!id || !["nouvelle", "contactee", "planifiee", "annulee"].includes(statut)) return;

  await prisma.visite.update({ where: { id }, data: { statut } });
  revalidatePath("/admin/visites");
  revalidatePath("/admin");
}

// ---------- Signalements & messages ----------
export async function setSignalementStatutAction(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");

  const id = num(formData, "signalementId");
  const statut = str(formData, "statut");
  if (!id || !["ouvert", "en_cours", "resolu"].includes(statut)) return;

  await prisma.signalement.update({ where: { id }, data: { statut } });
  revalidatePath("/admin/signalements");
  revalidatePath("/admin");
}

export async function setMessageStatutAction(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");

  const id = num(formData, "messageId");
  const statut = str(formData, "statut");
  if (!id || !["nouveau", "traite", "archive"].includes(statut)) return;

  await prisma.message.update({ where: { id }, data: { statut } });
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
}

const SUJETS_MESSAGE: Record<string, string> = {
  location: "Recherche d'un bien à louer",
  vente: "Projet d'achat",
  gestion: "Gestion locative / propriétaire",
  quittance: "Quittance ou paiement",
  autre: "Votre demande",
};

const echapperMessage = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

/** Répond à un message du formulaire de contact depuis la boîte Gmail de l'agence. */
export async function repondreMessageAction(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");

  const id = num(formData, "messageId");
  const reponse = str(formData, "reponse");
  if (!id) redirect("/admin/messages?envoi=erreur");
  if (reponse.length < 2) redirect(`/admin/messages?envoi=vide#m-${id}`);

  const message = await prisma.message.findUnique({ where: { id } });
  if (!message) redirect("/admin/messages?envoi=erreur");

  if (!gmailConfigured()) redirect(`/admin/messages?envoi=non-configure#m-${id}`);

  const sujet = SUJETS_MESSAGE[message.sujet] ?? message.sujet;
  const objet = `Re: ${sujet} — Ahma Immobilier`;
  const texte = [
    `Bonjour ${message.nom},`,
    "",
    reponse,
    "",
    "Bien cordialement,",
    "Ahma Immobilier",
    "",
    "--- Votre message d'origine ---",
    `Sujet : ${sujet}`,
    message.contenu,
  ].join("\n");
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#17312b">
      <p>Bonjour ${echapperMessage(message.nom)},</p>
      <div style="margin:16px 0;padding:14px 16px;border-left:3px solid #047857;background:#f0fdf9;white-space:pre-wrap">${echapperMessage(reponse)}</div>
      <p>Bien cordialement,<br><strong>Ahma Immobilier</strong></p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0">
      <p style="font-size:12px;color:#64748b">Votre message d'origine :</p>
      <div style="font-size:13px;color:#475569;white-space:pre-wrap">${echapperMessage(message.contenu)}</div>
    </div>`;

  let envoye = false;
  try {
    envoye = await sendViaGmail({ to: message.email, subject: objet, text: texte, html });
  } catch {
    envoye = false;
  }
  if (!envoye) redirect(`/admin/messages?envoi=echec#m-${id}`);

  await prisma.message.update({
    where: { id },
    data: { reponse, repondueLe: new Date(), statut: "traite" },
  });
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  redirect(`/admin/messages?envoi=ok#m-${id}`);
}

// ---------- Modification d'un bien ----------
export async function updateBienAction(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");

  const id = num(formData, "id");
  if (!id) throw new Error("Bien introuvable.");

  const proprietaireId = num(formData, "proprietaireId");
  if (proprietaireId) {
    const proprietaire = await prisma.proprietaire.findUnique({ where: { id: proprietaireId } });
    if (!proprietaire) throw new Error("Le propriétaire sélectionné n'existe pas.");
  }

  const equipements = equipementsFromForm(formData);

  await prisma.bien.update({
    where: { id },
    data: {
      titre: str(formData, "titre"),
      type: str(formData, "type") || "appartement",
      statut: str(formData, "statut") || "disponible",
      quartier: str(formData, "quartier"),
      adresse: str(formData, "adresse") || null,
      superficie: num(formData, "superficie") ?? 0,
      nbChambres: num(formData, "nbChambres"),
      nbSallesDeBain: num(formData, "nbSallesDeBain"),
      etage: num(formData, "etage"),
      description: str(formData, "description") || null,
      loyer: num(formData, "loyer"),
      prixVente: num(formData, "prixVente"),
      caution: num(formData, "caution"),
      equipements: JSON.stringify(equipements),
      accent: str(formData, "accent") || "emerald",
      proprietaireId: proprietaireId ?? null,
    },
  });

  revalidateBien(id);
  revalidatePath("/admin/biens");
  redirect("/admin/biens");
}

// ---------- Contenus : quartiers, listes, textes, médiathèque ----------

async function requireAdmin() {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");
  return session;
}

const slugify = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

function revalidateContenus() {
  revalidatePath("/");
  revalidatePath("/biens");
  revalidatePath("/carte");
  revalidatePath("/estimer");
  revalidatePath("/contact");
  revalidatePath("/admin/contenus/quartiers");
  revalidatePath("/admin/contenus/listes");
  revalidatePath("/admin/contenus/textes");
  revalidatePath("/admin/contenus/photos");
}

export async function createQuartierAction(formData: FormData) {
  await requireAdmin();
  const nom = str(formData, "nom");
  if (nom.length < 2 || nom.length > 80) throw new Error("Le nom du quartier doit contenir 2 à 80 caractères.");

  const count = await prisma.quartier.count();
  await prisma.quartier.upsert({
    where: { nom },
    update: { actif: true },
    create: {
      nom: nom.slice(0, 80),
      description: str(formData, "description") || null,
      image: str(formData, "image") || null,
      ordre: count,
    },
  });
  revalidateContenus();
}

export async function updateQuartierAction(formData: FormData) {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) throw new Error("Quartier introuvable.");
  const nom = str(formData, "nom");
  if (nom.length < 2 || nom.length > 80) throw new Error("Le nom du quartier doit contenir 2 à 80 caractères.");

  await prisma.quartier.update({
    where: { id },
    data: {
      nom: nom.slice(0, 80),
      description: str(formData, "description") || null,
      image: str(formData, "image") || null,
      ordre: num(formData, "ordre") ?? 0,
      actif: formData.get("actif") === "on",
    },
  });
  revalidateContenus();
}

export async function deleteQuartierAction(formData: FormData) {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  await prisma.quartier.delete({ where: { id } });
  revalidateContenus();
}

/** Importe les quartiers déjà saisis librement sur des biens. */
export async function importQuartiersFromBiensAction() {
  await requireAdmin();
  const [biens, geres] = await Promise.all([
    prisma.bien.findMany({ select: { quartier: true } }),
    prisma.quartier.findMany({ select: { nom: true } }),
  ]);
  const connus = new Set(geres.map((q) => q.nom.toLowerCase()));
  const noms = Array.from(
    new Set(biens.map((b) => b.quartier.trim()).filter((n) => n.length >= 2))
  );
  let ordre = geres.length;
  for (const nom of noms) {
    if (connus.has(nom.toLowerCase())) continue;
    await prisma.quartier.create({ data: { nom: nom.slice(0, 80), ordre: ordre++ } });
    connus.add(nom.toLowerCase());
  }
  revalidateContenus();
}

export async function createParametreAction(formData: FormData) {
  await requireAdmin();
  const categorie = str(formData, "categorie");
  if (categorie !== "type_bien" && categorie !== "equipement") throw new Error("Catégorie invalide.");

  const saisie = str(formData, "valeur");
  if (saisie.length < 2) throw new Error("La valeur doit contenir au moins 2 caractères.");

  const valeur = categorie === "type_bien" ? slugify(saisie) : saisie.slice(0, 60);
  if (!valeur) throw new Error("Valeur invalide.");

  // À la première personnalisation, on matérialise les valeurs par défaut
  // pour que l'administrateur puisse aussi les modifier ou les désactiver.
  const existants = await prisma.parametre.count({ where: { categorie } });
  if (existants === 0) {
    for (const defaut of getParametresDefaut(categorie)) {
      await prisma.parametre.upsert({
        where: { categorie_valeur: { categorie, valeur: defaut.valeur } },
        update: {},
        create: {
          categorie,
          valeur: defaut.valeur,
          libelle: defaut.libelle,
          ordre: defaut.ordre,
          actif: true,
        },
      });
    }
  }

  const count = await prisma.parametre.count({ where: { categorie } });
  await prisma.parametre.upsert({
    where: { categorie_valeur: { categorie, valeur } },
    update: { actif: true, libelle: categorie === "type_bien" ? saisie.slice(0, 60) : valeur },
    create: {
      categorie,
      valeur,
      libelle: categorie === "type_bien" ? saisie.slice(0, 60) : valeur,
      ordre: count,
    },
  });
  revalidateContenus();
}

export async function toggleParametreAction(formData: FormData) {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  const current = await prisma.parametre.findUnique({ where: { id } });
  if (!current) return;
  await prisma.parametre.update({ where: { id }, data: { actif: !current.actif } });
  revalidateContenus();
}

export async function deleteParametreAction(formData: FormData) {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  await prisma.parametre.delete({ where: { id } });
  revalidateContenus();
}

export async function saveSiteTextesAction(formData: FormData) {
  await requireAdmin();
  for (const texte of SITE_TEXTES) {
    const valeur = str(formData, `texte_${texte.cle}`);
    await prisma.siteTexte.upsert({
      where: { cle: texte.cle },
      update: { valeur },
      create: { cle: texte.cle, valeur },
    });
  }
  revalidateContenus();
}

export async function addMediaPhotosAction(formData: FormData) {
  await requireAdmin();
  const files = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);
  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
    if (file.size > 8 * 1024 * 1024) continue; // 8 Mo maximum
    await prisma.photoUpload.create({
      data: {
        bienId: null,
        nom: file.name.slice(0, 120),
        contentType: file.type,
        data: Buffer.from(await file.arrayBuffer()),
      },
    });
  }
  revalidateContenus();
}

export async function deleteMediaPhotoAction(formData: FormData) {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  const photo = await prisma.photoUpload.findUnique({ where: { id } });
  if (!photo || photo.bienId !== null) return;
  await prisma.photoUpload.delete({ where: { id } });
  revalidateContenus();
}

export async function addBienPhotosFromLibraryAction(formData: FormData) {
  await requireAdmin();
  const bienId = num(formData, "bienId");
  const ids = formData
    .getAll("photoIds")
    .map((v) => Number(v))
    .filter((v) => Number.isInteger(v) && v > 0);
  if (!bienId || ids.length === 0) return;

  const bien = await prisma.bien.findUnique({ where: { id: bienId } });
  if (!bien) throw new Error("Bien introuvable.");

  const existing = parseArray(bien.photos);
  const ajouts: string[] = [];
  for (const photoId of ids) {
    const source = await prisma.photoUpload.findUnique({ where: { id: photoId } });
    if (!source) continue;
    const copie = await prisma.photoUpload.create({
      data: {
        bienId,
        nom: source.nom,
        contentType: source.contentType,
        data: source.data,
      },
    });
    ajouts.push(`/api/photos/${copie.id}`);
  }

  if (ajouts.length > 0) {
    await prisma.bien.update({
      where: { id: bienId },
      data: { photos: JSON.stringify([...existing, ...ajouts]) },
    });
  }
  revalidateBien(bienId);
  revalidateContenus();
}

