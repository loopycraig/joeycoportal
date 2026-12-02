"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { photoPath, shrinkImage } from "@/lib/images";
import { Button } from "@/components/ui/button";

const BUCKET = "joey-headshots";

export type Headshot = { path: string; url: string } | null;

/**
 * An optional photo for the Joey's profile, shown to Hosts with their bio. Saves straight away (not
 * with the form's autosave) and can be changed after the application is submitted.
 */
export function HeadshotPicker({ joeyId, initial }: { joeyId: string; initial: Headshot }) {
  const [current, setCurrent] = useState(initial);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setBusy("upload");
    setError(null);
    try {
      const blob = await shrinkImage(file, 1200);
      const path = photoPath(joeyId, "headshot");
      const supabase = createClient();
      const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const set = await supabase.rpc("set_my_headshot", { p_path: path });
      if (set.error) {
        await supabase.storage.from(BUCKET).remove([path]);
        throw set.error;
      }
      if (current) await supabase.storage.from(BUCKET).remove([current.path]);
      setCurrent({ path, url: URL.createObjectURL(blob) });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async () => {
    if (!current) return;
    setBusy("remove");
    setError(null);
    const supabase = createClient();
    const res = await supabase.rpc("set_my_headshot", { p_path: null });
    if (res.error) {
      setError(friendlyError(res.error));
    } else {
      await supabase.storage.from(BUCKET).remove([current.path]);
      setCurrent(null);
    }
    setBusy(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border bg-muted">
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed Storage URLs and object URLs
          <img src={current.url} alt="Your photo" className="size-full object-cover" />
        ) : (
          <Camera aria-hidden className="size-8 text-muted-foreground" />
        )}
      </div>
      <div className="grid gap-2">
        <p className="text-sm font-medium">
          Your photo <span className="font-normal text-muted-foreground">(optional)</span>
        </p>
        <p className="max-w-sm text-xs text-muted-foreground">
          A friendly photo of your face, like a headshot. Hosts see it with your profile when we introduce you.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            className="sr-only"
            id="headshot-file"
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={() => input.current?.click()}>
            {busy === "upload" && <Loader2 className="animate-spin" />}
            {busy === "upload" ? "Uploading…" : current ? "Change photo" : "Add a photo"}
          </Button>
          {current && (
            <Button type="button" size="sm" variant="ghost" disabled={busy !== null} onClick={remove}>
              {busy === "remove" ? "Removing…" : "Remove"}
            </Button>
          )}
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>
    </div>
  );
}
