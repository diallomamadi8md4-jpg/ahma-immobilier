import { redirect } from "next/navigation";
import { ImagePlus, Images, Trash2, Upload } from "lucide-react";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { CopyButton } from "@/components/admin/copy-button";
import { addMediaPhotosAction, deleteMediaPhotoAction } from "@/actions";
import prisma from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MediathequePage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const photos = await prisma.photoUpload.findMany({
    where: { bienId: null },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader
        title="Médiathèque photos"
        subtitle="Stockez ici les photos de l'agence. Elles peuvent être rattachées à un bien depuis sa fiche."
      />

      <form action={addMediaPhotosAction} className="card mb-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label-base">Ajouter des photos</label>
          <input
            type="file"
            name="photos"
            accept="image/*"
            multiple
            required
            className="input-base file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand-700 dark:file:bg-brand-500/15 dark:file:text-brand-300"
          />
          <p className="mt-1 text-xs text-ink-400">JPG, PNG ou WebP — 8 Mo maximum par image.</p>
        </div>
        <Button type="submit">
          <Upload className="h-4 w-4" /> Téléverser
        </Button>
      </form>

      {photos.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-20 text-center">
          <Images className="h-8 w-8 text-ink-300" />
          <p className="text-sm text-ink-500">
            La médiathèque est vide. Ajoutez vos premières photos ci-dessus.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo) => {
            const url = `/api/photos/${photo.id}`;
            return (
              <div key={photo.id} className="card group overflow-hidden">
                <div className="relative aspect-[4/3] bg-ink-100 dark:bg-ink-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={photo.nom ?? "Photo de la médiathèque"}
                    className="h-full w-full object-cover"
                  />
                  <form action={deleteMediaPhotoAction} className="absolute right-2 top-2">
                    <input type="hidden" name="id" value={photo.id} />
                    <ConfirmSubmit
                      message="Supprimer cette photo de la médiathèque ?"
                      title="Supprimer la photo"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-rose-600 shadow-soft transition hover:bg-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </ConfirmSubmit>
                  </form>
                </div>
                <div className="space-y-2 p-3">
                  <p className="truncate text-xs font-semibold text-ink-700 dark:text-ink-200">
                    {photo.nom ?? `Photo #${photo.id}`}
                  </p>
                  <p className="text-[11px] text-ink-400">{formatDate(photo.createdAt)}</p>
                  <CopyButton value={url} label="Copier l'URL" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-6 flex items-center gap-2 text-xs text-ink-400">
        <ImagePlus className="h-4 w-4" />
        Astuce : copiez l&apos;URL d&apos;une photo pour l&apos;utiliser comme image d&apos;un quartier.
      </p>
    </>
  );
}
