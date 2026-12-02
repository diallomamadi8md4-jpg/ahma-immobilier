import { redirect } from "next/navigation";
import { ListChecks, Plus, Power, Trash2 } from "lucide-react";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import {
  createParametreAction,
  deleteParametreAction,
  toggleParametreAction,
} from "@/actions";
import { getParametres, type ParametreCategorie } from "@/lib/contenus";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const SECTIONS: {
  categorie: ParametreCategorie;
  title: string;
  description: string;
  placeholder: string;
}[] = [
  {
    categorie: "type_bien",
    title: "Types de biens",
    description: "Utilisés pour classer les biens et alimenter les filtres du catalogue.",
    placeholder: "Duplex",
  },
  {
    categorie: "equipement",
    title: "Équipements",
    description: "Proposés sous forme de cases à cocher sur la fiche d'un bien.",
    placeholder: "Piscine chauffée",
  },
];

export default async function ListesPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const [types, equipements] = await Promise.all([
    getParametres("type_bien", { inclureInactifs: true }),
    getParametres("equipement", { inclureInactifs: true }),
  ]);

  const parCategorie: Record<ParametreCategorie, typeof types> = {
    type_bien: types,
    equipement: equipements,
  };

  return (
    <>
      <PageHeader
        title="Types & équipements"
        subtitle="Personnalisez les listes déroulantes et les équipements proposés lors de la création d'un bien."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {SECTIONS.map((section) => {
          const items = parCategorie[section.categorie];
          return (
            <section key={section.categorie} className="space-y-4">
              <div className="card p-5">
                <h2 className="font-display text-lg font-bold text-ink-900 dark:text-white">
                  {section.title}
                </h2>
                <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
                  {section.description}
                </p>

                <ul className="mt-4 divide-y divide-surface">
                  {items.map((item) => (
                    <li key={`${section.categorie}-${item.id}-${item.valeur}`} className="flex items-center gap-2 py-2.5">
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          item.actif ? "bg-brand-500" : "bg-ink-300"
                        )}
                        aria-hidden="true"
                      />
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-sm",
                          item.actif
                            ? "font-semibold text-ink-800 dark:text-ink-100"
                            : "text-ink-400 line-through"
                        )}
                      >
                        {item.libelle ?? item.valeur}
                      </span>
                      <span className="hidden text-[11px] text-ink-400 sm:block">{item.valeur}</span>
                      {item.id > 0 && (
                        <>
                          <form action={toggleParametreAction}>
                            <input type="hidden" name="id" value={item.id} />
                            <button
                              type="submit"
                              title={item.actif ? "Désactiver" : "Réactiver"}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 transition hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-500/10"
                            >
                              <Power className="h-4 w-4" />
                            </button>
                          </form>
                          <form action={deleteParametreAction}>
                            <input type="hidden" name="id" value={item.id} />
                            <ConfirmSubmit
                              message={`Supprimer « ${item.libelle ?? item.valeur} » ?`}
                              title="Supprimer"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </ConfirmSubmit>
                          </form>
                        </>
                      )}
                    </li>
                  ))}
                  {items.length === 0 && (
                    <li className="flex flex-col items-center gap-2 py-8 text-center text-sm text-ink-400">
                      <ListChecks className="h-6 w-6" />
                      Aucune valeur personnalisée.
                    </li>
                  )}
                </ul>
              </div>

              <form action={createParametreAction} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
                <input type="hidden" name="categorie" value={section.categorie} />
                <div className="flex-1">
                  <label className="label-base">Ajouter une valeur</label>
                  <input
                    name="valeur"
                    required
                    minLength={2}
                    placeholder={section.placeholder}
                    className="input-base"
                  />
                </div>
                <Button type="submit">
                  <Plus className="h-4 w-4" /> Ajouter
                </Button>
              </form>
            </section>
          );
        })}
      </div>
    </>
  );
}
