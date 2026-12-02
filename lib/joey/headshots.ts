// Joey headshots (optional, in the private joey-headshots bucket). Server only.

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Headshot } from "@/components/application/headshot-picker";

const BUCKET = "joey-headshots";
/** Long enough to read a page and open a profile; pages make fresh ones on every visit. */
const TTL_SECONDS = 60 * 60;

/** The signed-in Joey's own headshot, read with their session (Storage lets them read their folder). */
export async function myHeadshot(supabase: SupabaseClient, path: string | null): Promise<Headshot> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, TTL_SECONDS);
  if (error) {
    console.error("[headshot] couldn't sign own headshot", error.message);
    return null;
  }
  return { path, url: data.signedUrl };
}

/**
 * Headshots for Clarify Joeys (c_joey ids), keyed by that id. Only Joeys who applied in the portal
 * can have one. Uses the service role: call it only with Joeys the signed-in Host may see (the
 * Joeys on their own Matches). A failure here leaves the initials showing, never breaks the page.
 */
export async function headshotsByClarifyId(clarifyIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (clarifyIds.length === 0) return out;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("joey_applications")
      .select("clarify_joey_id, headshot_path")
      .in("clarify_joey_id", clarifyIds)
      .not("headshot_path", "is", null);
    if (error) throw error;
    if (!data.length) return out;

    const paths = data.map((r) => r.headshot_path as string);
    const signed = await admin.storage.from(BUCKET).createSignedUrls(paths, TTL_SECONDS);
    if (signed.error) throw signed.error;
    const urlByPath = new Map(signed.data.filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));
    for (const r of data) {
      const url = urlByPath.get(r.headshot_path as string);
      if (url) out.set(r.clarify_joey_id as string, url);
    }
  } catch (e) {
    console.error("[headshot] lookup for Hosts failed", e);
  }
  return out;
}
