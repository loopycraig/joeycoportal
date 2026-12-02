"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { photoPath, shrinkImage } from "@/lib/images";
import type { HomePhoto } from "@/lib/host/queries";

const BUCKET = "host-home-photos";

/**
 * Photos of the Host's home: the room their Joey would have, the bathroom they'd use, and the
 * common spaces they could use, all in one set. Optional, and they can be added or removed any
 * time. Photos are shrunk in the browser first (which also drops where they were taken), then
 * uploaded to the Host's own folder in Storage.
 */
export function HomePhotos({ hostId, initial, className }: { hostId: string; initial: HomePhoto[]; className?: string }) {
  const [photos, setPhotos] = useState(initial);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | null) => {
    const list = Array.from(files ?? []);
    if (list.length === 0) return;
    setError(null);
    const supabase = createClient();
    let failed = 0;
    for (const [i, file] of list.entries()) {
      setProgress({ done: i, total: list.length });
      try {
        const blob = await shrinkImage(file);
        const path = photoPath(hostId, "home");
        const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        const row = await supabase.from("host_home_photos").insert({ host_id: hostId, path }).select("id").single();
        if (row.error) {
          await supabase.storage.from(BUCKET).remove([path]);
          throw row.error;
        }
        const added = { id: row.data.id, path, url: URL.createObjectURL(blob) };
        setPhotos((prev) => [...prev, added]);
      } catch (e) {
        failed++;
        setError(friendlyError(e));
      }
    }
    if (failed > 1) setError(`${failed} photos didn't upload. Please try those again.`);
    setProgress(null);
    if (input.current) input.current.value = "";
  };

  return (
    <section aria-labelledby="home-photos-title" className={className}>
      <h3 id="home-photos-title" className="text-xl font-semibold">
        Photos of your home
      </h3>
      <p className="mt-2 text-lg leading-relaxed text-muted-foreground">
        Please add photos of the spare bedroom where your Joey would stay, the private bathroom they would use, and
        the common spaces that would be available to them. Add as many as you like, whenever you like.
      </p>

      <div className="mt-6 rounded-lg border p-5">
        {photos.length > 0 && (
          <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p) => (
              <PhotoTile
                key={p.id}
                photo={p}
                onRemoved={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
              />
            ))}
          </ul>
        )}

        <input
          ref={input}
          id="home-photos-input"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic"
          className="sr-only"
          onChange={(e) => add(e.target.files)}
        />
        <button
          type="button"
          disabled={progress !== null}
          onClick={() => input.current?.click()}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-lg border-2 px-6 text-lg font-medium hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {progress ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <ImagePlus aria-hidden className="size-5" />}
          {progress
            ? progress.total > 1
              ? `Uploading ${progress.done + 1} of ${progress.total}…`
              : "Uploading…"
            : photos.length
              ? "Add more photos"
              : "Add photos"}
        </button>
        {error && (
          <p role="alert" className="mt-3 text-base text-red-500">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

/** One photo. Removing asks first, since older Hosts may tap it by accident. */
function PhotoTile({ photo, onRemoved }: { photo: HomePhoto; onRemoved: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: rowError } = await supabase.from("host_home_photos").delete().eq("id", photo.id);
    if (rowError) {
      setError(friendlyError(rowError));
      setBusy(false);
      return;
    }
    await supabase.storage.from(BUCKET).remove([photo.path]);
    onRemoved();
  };

  return (
    <li className="grid gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- signed Storage URLs and object URLs */}
      <img src={photo.url} alt="A photo of your home" className="aspect-[4/3] w-full rounded-md border object-cover" />
      {confirming ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
          <span>Remove?</span>
          <button type="button" disabled={busy} onClick={remove} className="font-medium text-red-600 underline underline-offset-4">
            {busy ? "Removing…" : "Yes, remove"}
          </button>
          <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="underline underline-offset-4">
            Keep
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="justify-self-start text-base text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Remove
        </button>
      )}
      {error && <p className="text-base text-red-500">{error}</p>}
    </li>
  );
}
