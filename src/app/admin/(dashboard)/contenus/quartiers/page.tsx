import { redirect } from "next/navigation";
import { MapPin, Plus, Save, Trash2 } from "lucide-react";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { createQuartierAction, deleteQuartierAction, updateQuartierAction, importQuartiersFromBiensAction } from "@/actions";
import { getQuartiersGeres } from "@/lib/contenus";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function QuartiersPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const quartiers = await getQuartiersGeres({ inclureInactifs: true });

  return (
    <>
      <PageHeader
        title="Quartiers"
        subtitle="Les quartiers actifs sont proposés lors de la création d'un bien et dans les filtres du site."
      >
        <form action={importQuartiersFromBiensAction}>
          <Button type="submit" variant="outline" size="sm">
            <Plus className="h-4 w-4" /> Importer depuis les biens
          </Button>
        </form>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          {quartiers.length === 0 && (
            <div className="card flex flex-col items-center gap-3 py-16 text-center">
              <MapPin className="h-8 w-8 text-ink-300" />
              <p className="text-sm text-ink-500">Aucun quartier enregistré pour le moment.</p>
            </div>
          )}

          {quartiers.map((q) => (
            <div key={q.id} className="card p-4">
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "mt-1 h-2.5 w-2.5 shrink-0 rounded-full",
                    q.actif ? "bg-brand-500" : "bg-ink-300"
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-ink-900 dark:text-white">
                      {q.nom}
                    </h3>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                        q.actif
                          ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                          : "bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-400"
                      )}
                    >
                      {q.actif ? "Actif" : "Masqué"}
                    </span>
                    <span className="text-xs text-ink-400">Ordre {q.ordre}</span>
                  </div>
                  {q.description && (
                    <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{q.description}</p>
                  )}

                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-brand-700 dark:text-brand-300">
                      Modifier
                    </summary>
                    <form action={updateQuartierAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                      <input type="hidden" name="id" value={q.id} />
                      <Field label="Nom *">
                        <input name="nom" required defaultValue={q.nom} className="input-base" />
                      </Field>
                      <Field label="Ordre d'affichage">
                        <input
                          name="ordre"
                          type="number"
                          min="0"
                          defaultValue={q.ordre}
                          className="input-base"
                        />
                      </Field>
                      <Field label="Description" className="sm:col-span-2">
                        <textarea
                          name="description"
                          rows={2}
                          defaultValue={q.description ?? ""}
                          className="input-base resize-none"
                        />
                      </Field>
                      <Field label="Image (URL)" className="sm:col-span-2">
                        <input
                          name="image"
                          defaultValue={q.image ?? ""}
                          placeholder="/api/photos/12 ou https://…"
                          className="input-base"
                        />
                      </Field>
                      <label className="flex items-center gap-2 text-sm text-ink-600 dark:text-ink-300 sm:col-span-2">
                        <input
                          type="checkbox"
                          name="actif"
                          defaultChecked={q.actif}
                          className="h-4 w-4 rounded border-surface"
                        />
                        Afficher ce quartier sur le site
                      </label>
                      <div className="flex gap-2 sm:col-span-2">
                        <Button type="submit" variant="primary" size="sm">
                          <Save className="h-4 w-4" /> Enregistrer
                        </Button>
                      </div>
                    </form>
                  </details>
                </div>

                <form action={deleteQuartierAction}>
                  <input type="hidden" name="id" value={q.id} />
                  <ConfirmSubmit
                    message={`Supprimer le quartier « ${q.nom} » ? Les biens concernés garderont leur valeur actuelle.`}
                    title="Supprimer ce quartier"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </ConfirmSubmit>
                </form>
              </div>
            </div>
          ))}
        </div>

        <aside>
          <form action={createQuartierAction} className="card space-y-3 p-5">
            <h3 className="font-display text-base font-bold text-ink-900 dark:text-white">
              Ajouter un quartier
            </h3>
            <Field label="Nom *">
              <input name="nom" required placeholder="Cocody Riviera 3" className="input-base" />
            </Field>
            <Field label="Description">
              <textarea
                name="description"
                rows={3}
                placeholder="Quartier résidentiel calme…"
                className="input-base resize-none"
              />
            </Field>
            <Field label="Image (URL)" hint="Facultatif — visible sur la page d'accueil.">
              <input name="image" placeholder="/api/photos/12" className="input-base" />
            </Field>
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" /> Ajouter
            </Button>
          </form>
        </aside>
      </div>
    </>
  );
}
