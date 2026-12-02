import prisma from "./prisma";
import { BIEN_TYPE_LABEL } from "./utils";

export type ParametreCategorie = "type_bien" | "equipement";

export type ParametreItem = {
  id: number;
  valeur: string;
  libelle: string | null;
  ordre: number;
  actif: boolean;
};

export type QuartierItem = {
  id: number;
  nom: string;
  description: string | null;
  image: string | null;
  ordre: number;
  actif: boolean;
};

const TYPES_BIEN_DEFAUT: ParametreItem[] = [
  { id: 0, valeur: "villa", libelle: "Villa", ordre: 0, actif: true },
  { id: 0, valeur: "appartement", libelle: "Appartement", ordre: 1, actif: true },
  { id: 0, valeur: "bureau", libelle: "Bureau", ordre: 2, actif: true },
  { id: 0, valeur: "terrain", libelle: "Terrain", ordre: 3, actif: true },
  { id: 0, valeur: "commerce", libelle: "Local commercial", ordre: 4, actif: true },
  { id: 0, valeur: "magasin", libelle: "Magasin", ordre: 5, actif: true },
];

const EQUIPEMENTS_DEFAUT: ParametreItem[] = [
  "Piscine",
  "Climatisation",
  "Garage",
  "Jardin",
  "Terrasse",
  "Balcon",
  "Sécurité 24/7",
  "Groupe électrogène",
  "Ascenseur",
  "Meublé",
].map((valeur, ordre) => ({ id: 0, valeur, libelle: valeur, ordre, actif: true }));

/** Valeurs proposées par défaut, avant toute personnalisation. */
export function getParametresDefaut(categorie: ParametreCategorie): ParametreItem[] {
  return categorie === "type_bien" ? TYPES_BIEN_DEFAUT : EQUIPEMENTS_DEFAUT;
}

export async function getParametres(
  categorie: ParametreCategorie,
  options: { inclureInactifs?: boolean } = {}
): Promise<ParametreItem[]> {
  const rows = await prisma.parametre.findMany({
    where: { categorie, ...(options.inclureInactifs ? {} : { actif: true }) },
    orderBy: [{ ordre: "asc" }, { valeur: "asc" }],
  });
  if (rows.length > 0) return rows;
  return getParametresDefaut(categorie);
}

export function libelleType(valeur: string, parametres?: ParametreItem[]): string {
  return parametres?.find((p) => p.valeur === valeur)?.libelle ?? BIEN_TYPE_LABEL[valeur] ?? valeur;
}

/** Quartiers gérés (référentiel admin). */
export async function getQuartiersGeres(options: { inclureInactifs?: boolean } = {}): Promise<QuartierItem[]> {
  return prisma.quartier.findMany({
    where: options.inclureInactifs ? {} : { actif: true },
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
  });
}

/**
 * Quartiers proposés au public : référentiel actif + quartiers déjà présents
 * sur des biens (pour ne rien casser avec les anciennes saisies libres).
 */
export async function getQuartiersPublics(): Promise<string[]> {
  const [geres, biens] = await Promise.all([
    prisma.quartier.findMany({ where: { actif: true }, select: { nom: true } }),
    prisma.bien.findMany({ select: { quartier: true } }),
  ]);
  const noms = new Set<string>();
  for (const q of geres) noms.add(q.nom);
  for (const b of biens) if (b.quartier.trim()) noms.add(b.quartier.trim());
  return Array.from(noms).sort((a, b) => a.localeCompare(b, "fr"));
}

export const SITE_TEXTES = [
  {
    cle: "accueil_hero_titre",
    label: "Accueil — début du titre",
    defaut: "Votre patrimoine immobilier,",
    multiline: false,
  },
  {
    cle: "accueil_hero_accent",
    label: "Accueil — fin du titre (en doré)",
    defaut: "entre de bonnes mains",
    multiline: false,
  },
  {
    cle: "accueil_hero_texte",
    label: "Accueil — texte sous le titre",
    defaut:
      "Gestion locative, vente et suivi comptable : Ahma Immobilier prend soin de chaque détail, avec la rigueur et la transparence d'une agence haut de gamme.",
    multiline: true,
  },
  {
    cle: "contact_titre",
    label: "Contact — titre",
    defaut: "Parlons de votre projet",
    multiline: false,
  },
  {
    cle: "contact_intro",
    label: "Contact — introduction",
    defaut: "Une question, un projet de location ou de vente ? Écrivez-nous, un conseiller vous répond sous 24 heures.",
    multiline: true,
  },
  {
    cle: "contact_adresse",
    label: "Contact — adresse",
    defaut: "Cocody Riviera 2, Abidjan\nCôte d'Ivoire",
    multiline: true,
  },
  {
    cle: "contact_telephone",
    label: "Contact — téléphone",
    defaut: "+225 07 12 27 57 13",
    multiline: false,
  },
  {
    cle: "contact_email",
    label: "Contact — email public",
    defaut: "diallomamadi8md4@gmail.com",
    multiline: false,
  },
  {
    cle: "contact_horaires",
    label: "Contact — horaires",
    defaut: "Lundi – Vendredi : 8 h – 18 h\nSamedi : 9 h – 13 h",
    multiline: true,
  },
  {
    cle: "footer_texte",
    label: "Pied de page — description",
    defaut:
      "Agence de gestion immobilière premium à Abidjan. Gestion locative, ventes et suivi transparent pour propriétaires et locataires.",
    multiline: true,
  },
] as const;

export type SiteTexteCle = (typeof SITE_TEXTES)[number]["cle"];

export type SiteTextes = Record<SiteTexteCle, string>;

export async function getSiteTextes(): Promise<SiteTextes> {
  const defauts = Object.fromEntries(SITE_TEXTES.map((t) => [t.cle, t.defaut])) as SiteTextes;
  try {
    const rows = await prisma.siteTexte.findMany();
    const map = new Map(rows.map((r) => [r.cle, r.valeur]));
    return Object.fromEntries(
      SITE_TEXTES.map((t) => [t.cle, map.get(t.cle) ?? t.defaut])
    ) as SiteTextes;
  } catch {
    // Pendant le build Docker, la base n'est pas accessible : on retombe sur
    // les textes par défaut sans faire échouer la compilation.
    return defauts;
  }
}
