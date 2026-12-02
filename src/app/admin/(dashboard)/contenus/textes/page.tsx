import { redirect } from "next/navigation";
import { Save, Type } from "lucide-react";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { saveSiteTextesAction } from "@/actions";
import { getSiteTextes, SITE_TEXTES } from "@/lib/contenus";

export const dynamic = "force-dynamic";

export default async function TextesPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const textes = await getSiteTextes();

  return (
    <>
      <PageHeader
        title="Textes du site"
        subtitle="Ces contenus sont affichés sur la page d'accueil, la page contact et le pied de page."
      />

      <form action={saveSiteTextesAction} className="card mx-auto max-w-3xl p-6">
        <div className="grid gap-5">
          {SITE_TEXTES.map((texte) => (
            <Field key={texte.cle} label={texte.label}>
              {texte.multiline ? (
                <textarea
                  name={`texte_${texte.cle}`}
                  rows={3}
                  defaultValue={textes[texte.cle]}
                  className="input-base resize-y"
                />
              ) : (
                <input
                  name={`texte_${texte.cle}`}
                  defaultValue={textes[texte.cle]}
                  className="input-base"
                />
              )}
            </Field>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-surface pt-4">
          <p className="flex items-center gap-2 text-xs text-ink-400">
            <Type className="h-4 w-4" /> Les modifications sont publiées immédiatement.
          </p>
          <Button type="submit">
            <Save className="h-4 w-4" /> Enregistrer les textes
          </Button>
        </div>
      </form>
    </>
  );
}
