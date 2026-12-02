import { ArrowLeft, Save } from "lucide-react";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { updateBienAction } from "@/actions";
import { PageHeader } from "@/components/admin/page-header";
import { Field } from "@/components/ui/field";
import { LinkButton } from "@/components/ui/link-button";
import { Button } from "@/components/ui/button";
import { parseArray } from "@/lib/utils";
import { getParametres, libelleType } from "@/lib/contenus";

export const dynamic = "force-dynamic";

const STATUTS = [
  ["disponible", "Disponible"], ["loue", "Loué"], ["reserve", "Réservé"], ["maintenance", "En maintenance"],
];
const ACCENTS = [
  ["emerald", "Émeraude"], ["gold", "Or"], ["teal", "Sarcelle"], ["sky", "Bleu ciel"],
  ["rose", "Rose"], ["violet", "Violet"], ["amber", "Ambre"], ["cyan", "Cyan"],
];

export default async function ModifierBienPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [bien, proprietaires, quartiers, types, equipements] = await Promise.all([
    prisma.bien.findUnique({ where: { id } }),
    prisma.proprietaire.findMany({ orderBy: { nom: "asc" } }),
    prisma.quartier.findMany({ orderBy: [{ ordre: "asc" }, { nom: "asc" }], select: { nom: true } }),
    getParametres("type_bien"),
    getParametres("equipement"),
  ]);
  if (!bien) notFound();

  const nomsQuartiers = quartiers.map((q) => q.nom);
  if (bien.quartier && !nomsQuartiers.includes(bien.quartier)) nomsQuartiers.unshift(bien.quartier);

  const equipementsBien = parseArray(bien.equipements);
  const valeursGerees = new Set(equipements.map((e) => e.valeur));
  const equipementsAutres = equipementsBien.filter((e) => !valeursGerees.has(e));

  return (
    <>
      <PageHeader title={`Modifier : ${bien.titre}`} subtitle="Mettez à jour les informations et le statut du bien">
        <LinkButton href={`/admin/biens/${id}`} variant="outline" size="sm"><ArrowLeft className="h-4 w-4" /> Retour à la fiche</LinkButton>
      </PageHeader>

      <form action={updateBienAction} className="card mx-auto max-w-3xl p-6">
        <input type="hidden" name="id" value={bien.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Titre du bien *" className="sm:col-span-2">
            <input name="titre" required defaultValue={bien.titre} className="input-base" />
          </Field>
          <Field label="Type *">
            <select name="type" defaultValue={bien.type} className="input-base">
              {types.map((t) => (
                <option key={t.valeur} value={t.valeur}>{libelleType(t.valeur, types)}</option>
              ))}
              {!types.some((t) => t.valeur === bien.type) && (
                <option value={bien.type}>{bien.type}</option>
              )}
            </select>
          </Field>
          <Field label="Statut">
            <select name="statut" defaultValue={bien.statut} className="input-base">{STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </Field>
          <Field label="Quartier *">
            {nomsQuartiers.length > 0 ? (
              <select name="quartier" required defaultValue={bien.quartier} className="input-base">
                {nomsQuartiers.map((q) => <option key={q} value={q}>{q}</option>)}
              </select>
            ) : (
              <input name="quartier" required defaultValue={bien.quartier} className="input-base" />
            )}
          </Field>
          <Field label="Adresse">
            <input name="adresse" defaultValue={bien.adresse ?? ""} className="input-base" />
          </Field>
          <Field label="Superficie (m²) *">
            <input name="superficie" type="number" min="0" required defaultValue={bien.superficie} className="input-base" />
          </Field>
          <Field label="Chambres">
            <input name="nbChambres" type="number" min="0" defaultValue={bien.nbChambres ?? ""} className="input-base" />
          </Field>
          <Field label="Salles de bain">
            <input name="nbSallesDeBain" type="number" min="0" defaultValue={bien.nbSallesDeBain ?? ""} className="input-base" />
          </Field>
          <Field label="Étage">
            <input name="etage" type="number" min="0" defaultValue={bien.etage ?? ""} className="input-base" />
          </Field>
          <Field label="Loyer mensuel (FCFA)">
            <input name="loyer" type="number" min="0" defaultValue={bien.loyer ?? ""} className="input-base" />
          </Field>
          <Field label="Prix de vente (FCFA)">
            <input name="prixVente" type="number" min="0" defaultValue={bien.prixVente ?? ""} className="input-base" />
          </Field>
          <Field label="Caution (FCFA)">
            <input name="caution" type="number" min="0" defaultValue={bien.caution ?? ""} className="input-base" />
          </Field>
          <Field label="Propriétaire">
            <select name="proprietaireId" defaultValue={bien.proprietaireId ?? ""} className="input-base">
              <option value="">— Aucun —</option>
              {proprietaires.map((p) => (
                <option key={p.id} value={p.id}>{p.nom}{p.prenom ? " " + p.prenom : ""}</option>
              ))}
            </select>
          </Field>
          <Field label="Couleur d&apos;accent">
            <select name="accent" defaultValue={bien.accent} className="input-base">{ACCENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </Field>
          <Field label="Équipements" hint="Cochez les équipements présents ; complétez si besoin." className="sm:col-span-2">
            <div className="grid gap-2 rounded-xl border border-surface p-3 sm:grid-cols-2">
              {equipements.map((e) => (
                <label key={e.valeur} className="flex items-center gap-2 text-sm text-ink-700 dark:text-ink-200">
                  <input
                    type="checkbox"
                    name="equipements"
                    value={e.valeur}
                    defaultChecked={equipementsBien.includes(e.valeur)}
                    className="h-4 w-4 rounded border-surface"
                  />
                  {e.libelle ?? e.valeur}
                </label>
              ))}
            </div>
            <input
              name="equipementsAutres"
              defaultValue={equipementsAutres.join(", ")}
              placeholder="Autre équipement, séparé par des virgules"
              className="input-base mt-2"
            />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <textarea name="description" rows={4} defaultValue={bien.description ?? ""} className="input-base resize-none" />
          </Field>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <LinkButton href="/admin/biens" variant="ghost" size="md">Annuler</LinkButton>
          <Button type="submit"><Save className="h-4 w-4" /> Enregistrer les modifications</Button>
        </div>
      </form>
    </>
  );
}
