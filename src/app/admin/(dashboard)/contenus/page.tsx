import { MapPin, Images, ListChecks, Type, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

const MODULES = [
  {
    href: "/admin/contenus/quartiers",
    title: "Quartiers",
    description: "Gérez la liste des quartiers proposés dans les biens et les filtres du site.",
    icon: MapPin,
  },
  {
    href: "/admin/contenus/photos",
    title: "Médiathèque photos",
    description: "Centralisez les photos de l'agence et réutilisez-les sur vos annonces.",
    icon: Images,
  },
  {
    href: "/admin/contenus/listes",
    title: "Types & équipements",
    description: "Personnalisez les types de biens et la liste des équipements.",
    icon: ListChecks,
  },
  {
    href: "/admin/contenus/textes",
    title: "Textes du site",
    description: "Modifiez les titres, descriptions et coordonnées affichés au public.",
    icon: Type,
  },
];

export default async function ContenusPage() {
  const [quartiers, photos, types, equipements, textes] = await Promise.all([
    prisma.quartier.count(),
    prisma.photoUpload.count({ where: { bienId: null } }),
    prisma.parametre.count({ where: { categorie: "type_bien" } }),
    prisma.parametre.count({ where: { categorie: "equipement" } }),
    prisma.siteTexte.count(),
  ]);

  const stats: Record<string, string> = {
    "/admin/contenus/quartiers": `${quartiers} quartier(s)`,
    "/admin/contenus/photos": `${photos} photo(s)`,
    "/admin/contenus/listes": `${types} type(s) · ${equipements} équipement(s)`,
    "/admin/contenus/textes": `${textes} texte(s) personnalisé(s)`,
  };

  return (
    <>
      <PageHeader
        title="Contenus du site"
        subtitle="Tout ce qui s'affiche sur le site public se gère ici, sans intervention technique."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {MODULES.map((module) => {
          const Icon = module.icon;
          return (
            <Link
              key={module.href}
              href={module.href}
              className="card group flex items-start gap-4 p-5 transition hover:border-brand-400 hover:shadow-soft"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-bold text-ink-900 dark:text-white">
                    {module.title}
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-300 transition group-hover:text-brand-600" />
                </span>
                <span className="mt-1 block text-sm text-ink-500 dark:text-ink-400">
                  {module.description}
                </span>
                <span className="mt-1 block text-xs font-semibold text-brand-700 dark:text-brand-300">
                  {stats[module.href]}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
