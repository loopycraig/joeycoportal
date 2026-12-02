"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { photoPath, shrinkImage } from "@/lib/images";
import type { HomeArea, HomePhoto } from "@/lib/host/queries";

const BUCKET = "host-home-photos";

const AREAS: { area: HomeArea; title: string; hint: string }[] = [
  { area: "bedroom", title: "The Joey's bedroom", hint: "The room your Joey would have, and its closet if there is one." },
  { area: "bathroom", title: "Bathrooms", hint: "The bathroom your Joey would use." },
  { area: "common", title: "Common spaces", hint: "The kitchen, living room, and anywhere else you'd share." },
];

/**
 * Photos of the Host's home, in three groups. Optional, and they can be added or removed any time.
 * Photos are shrunk in the browser first (which also drops where they were taken), then uploaded to
 * the Host's own folder in Storage.
 */
export function HomePhotos({ hostId, initial }: { hostId: string; initial: HomePhoto[] }) {
  const [photos, setPhotos] = useState(initial);

  return (
    <section aria-labelledby="home-photos-title" className="mt-12">
      <h3 id="home-photos-title" className="text-xl font-semibold">
        Photos of your home
      </h3>
      <p className="mt-2 text-lg leading-relaxed text-muted-foreground">
        Photos help us find the right Joey for your home. Add as many as you like, whenever you like.
      </p>
      <div className="mt-6 space-y-6">
        {AREAS.map((a) => (
          <AreaPhotos
            key={a.area}
            {...a}
            hostId={hostId}
            photos={photos.filter((p) => p.area === a.area)}
            onAdded={(p) => setPhotos((prev) => [...prev, p])}
            onRemoved={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
          />
        ))}
      </div>
    </section>
  );
}

function AreaPhotos({
  area,
  title,
  hint,
  hostId,
  photos,
  onAdded,
  onRemoved,
}: {
  area: HomeArea;
  title: string;
  hint: string;
  hostId: string;
  photos: HomePhoto[];
  onAdded: (p: HomePhoto) => void;
  onRemoved: (id: string) => void;
}) {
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
        const path = photoPath(hostId, area);
        const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        const row = await supabase.from("host_home_photos").insert({ host_id: hostId, area, path }).select("id").single();
        if (row.error) {
          await supabase.storage.from(BUCKET).remove([path]);
          throw row.error;
        }
        onAdded({ id: row.data.id, area, path, url: URL.createObjectURL(blob) });
      } catch (e) {
        failed++;
        setError(friendlyError(e));
      }
    }
    if (failed > 1) setError(`${failed} photos didn't upload. Please try those again.`);
    setProgress(null);
    if (input.current) input.current.value = "";
  };

  const inputId = `home-photos-${area}`;
  return (
    <div className="rounded-lg border p-5">
      <h4 className="text-lg font-semibold">{title}</h4>
      <p className="text-base text-muted-foreground">{hint}</p>

      {photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <PhotoTile key={p.id} photo={p} label={title} onRemoved={() => onRemoved(p.id)} />
          ))}
        </ul>
      )}

      <input
        ref={input}
        id={inputId}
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
        className="mt-4 inline-flex h-14 items-center justify-center gap-2 rounded-lg border-2 px-6 text-lg font-medium hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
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
  );
}

/** One photo. Removing asks first, since older Hosts may tap it by accident. */
function PhotoTile({ photo, label, onRemoved }: { photo: HomePhoto; label: string; onRemoved: () => void }) {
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
      <img src={photo.url} alt={label} className="aspect-[4/3] w-full rounded-md border object-cover" />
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
